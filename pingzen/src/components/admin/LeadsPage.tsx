import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getAuth } from 'firebase/auth';
import { Download, Eye, FileSpreadsheet, Plus, Upload, UserPlus } from 'lucide-react';
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  NativeSelect,
  Textarea,
} from '@/components/ui';
import {
  DataTable,
  DynamicLeadFields,
  FilterBar,
  FormActions,
  FormField,
  FormSection,
  PageContainer,
  PageHeader,
  SearchInput,
  StatusBadge,
  type ActiveFilterChip,
  type ColumnDef,
  type SortState,
} from '@/components/shared';
import { useAgent } from '@/hooks/useAgent';
import { useToast } from '@/hooks/useToast';
import { useBrand } from '@/hooks/useBrand';
import { useBrandIndustryConfig } from '@/hooks/useBrandIndustryConfig';
import {
  buildLeadIndustryStoragePayload,
  getLeadPrimaryOfferingDisplay,
  getLeadPrimaryValueNumber,
  LEAD_SOURCE_OPTIONS,
  validateDynamicLeadFields,
} from '@/lib/industryConfig';
import {
  assignLeadsToAgentAsync,
  exportLeadsToCSV,
  getLeadOriginMeta,
  saveLeadAsync,
  subscribeToLeads,
  updateLeadAsync,
  type AgentAssignmentTarget,
} from '@/lib/leads';
import { getDatabaseInstance } from '@/lib/firebase';
import type { Lead, LeadCategory } from '@/lib/storage';
import { get, ref } from 'firebase/database';
import { LeadDetailsDialog } from './LeadDetailsDialog';

type Props = {
  category: LeadCategory | 'all' | 'manual' | 'website_and_contacts';
  title?: string;
};

export interface AssignableAgentOption extends AgentAssignmentTarget {
  role: string;
  status: string;
}

export function LeadsPage({ category, title = 'Leads' }: Props) {
  const toast = useToast();
  const { currentAgent, isManager, isSuperAdmin, accessibleModules } = useAgent();
  const { activeBrandId, activeBrand } = useBrand();
  const { config, hasBrandCategory, categoryLabel, primaryTypeField, primaryValueField } =
    useBrandIndustryConfig();
  const canImportLeads = !isSuperAdmin && accessibleModules.includes('leads_import');
  const navigate = useNavigate();
  const { search, pathname } = useLocation();
  const [searchParams, setSearchParams] = useState(() => new URLSearchParams(search));
  useEffect(() => {
    setSearchParams(new URLSearchParams(search));
  }, [search]);
  const qLeadId = searchParams.get('leadId');
  const qTab = searchParams.get('tab');

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [channelFilter, setChannelFilter] = useState<'all' | 'website' | 'contact'>('all');
  const [loanTypeFilter, setLoanTypeFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('All');
  const [agentNameFilter, setAgentNameFilter] = useState<string>('All');
  const [agentRoleFilter, setAgentRoleFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortConfig, setSortConfig] = useState<SortState>({ key: 'timestamp', direction: 'desc' });

  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [bulkAssignAgentId, setBulkAssignAgentId] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [isSavingLead, setIsSavingLead] = useState(false);

  const [agentsMap, setAgentsMap] = useState<Record<string, { name: string; role: string }>>({});
  const [agentsList, setAgentsList] = useState<AssignableAgentOption[]>([]);

  // Add lead form state (Common Fields + Category-Based Dynamic Fields)
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    country: 'India',
    city: '',
    state: '',
    reason: '',
    source: 'Manual Entry',
    category: 'contact' as LeadCategory,
    assignedAgentId: '',
  });
  const [addSubcategory, setAddSubcategory] = useState('');
  const [addCustomValues, setAddCustomValues] = useState<Record<string, string | string[]>>({});
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchAgents = async () => {
      const db = getDatabaseInstance();
      if (!db) return;
      try {
        const snap = await get(ref(db, 'agents'));
        const map: Record<string, { name: string; role: string }> = {};
        const list: AssignableAgentOption[] = [];
        if (snap.exists()) {
          snap.forEach((childSnap) => {
            const d = childSnap.val() as {
              agentId?: string;
              brandId?: string;
              email?: string;
              name?: string;
              role?: string;
              status?: string;
            };
            if (d.email) map[d.email] = { name: d.name || d.email, role: d.role || 'agent' };
            if (activeBrandId && activeBrandId !== 'all' && d.brandId !== activeBrandId) {
              return;
            }
            list.push({
              id: childSnap.key!,
              agentId: d.agentId || '',
              name: d.name || d.email || 'Unnamed',
              email: d.email || '',
              role: d.role || 'agent',
              status: d.status || 'active',
            });
          });
        }
        list.sort((a, b) => a.name.localeCompare(b.name));
        setAgentsMap(map);
        setAgentsList(list);
      } catch (e) {
        console.error('Failed to fetch agents map', e);
      }
    };
    void fetchAgents();
  }, [activeBrandId]);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const qStatus = params.get('status');
    const qLoan = params.get('loanType');
    const qSource = params.get('source');
    const qChannel = params.get('channel');
    if (qStatus) setStatusFilter(qStatus);
    if (qLoan) setLoanTypeFilter(qLoan);
    if (qSource) setSourceFilter(qSource);
    if (qChannel === 'contact' || qChannel === 'website' || qChannel === 'all') {
      setChannelFilter(qChannel);
    }
  }, [search]);

  const params2 = new URLSearchParams(search);
  const qCategory = params2.get('category') as (LeadCategory | 'all' | 'manual' | 'website_and_contacts') | null;
  const effectiveCategory = qCategory || category;

  useEffect(() => {
    setLoading(true);
    const subCategory =
      effectiveCategory === 'all' ||
      effectiveCategory === 'manual' ||
      effectiveCategory === 'website_and_contacts'
        ? undefined
        : (effectiveCategory as LeadCategory);

    const unsub = subscribeToLeads((next) => {
      setLeads(next);
      setLoading(false);
    }, subCategory);

    return () => unsub();
  }, [effectiveCategory]);

  // Keep open drawer synced with live updates & support ?leadId= deep links
  useEffect(() => {
    if (qLeadId && qLeadId !== selectedLead?.id && leads.length > 0) {
      const target = leads.find((l) => l.id === qLeadId);
      if (target) {
        setSelectedLead(target);
        return;
      }
    }
    if (selectedLead) {
      const fresh = leads.find((l) => l.id === selectedLead.id);
      if (fresh && JSON.stringify(fresh.data) !== JSON.stringify(selectedLead.data)) {
        setSelectedLead(fresh);
      }
    }
  }, [leads, qLeadId, selectedLead]);

  const manualPredicate = (l: Lead) => String(l.data?.source || '').toLowerCase().includes('manual');

  const displayedLeads = useMemo(() => {
    const brandFiltered =
      activeBrandId && activeBrandId !== 'all'
        ? leads.filter((l) => !l.brandId || l.brandId === activeBrandId)
        : leads;

    if (effectiveCategory === 'website_and_contacts') {
      return brandFiltered.filter((l) => !manualPredicate(l) && l.category !== 'careers');
    }
    if (effectiveCategory === 'all') return brandFiltered.filter((l) => !manualPredicate(l));
    if (effectiveCategory === 'manual') return brandFiltered.filter(manualPredicate);
    return brandFiltered.filter((l) => l.category === effectiveCategory);
  }, [leads, effectiveCategory, activeBrandId]);

  const channelFilteredLeads = useMemo(() => {
    if (effectiveCategory !== 'website_and_contacts' || channelFilter === 'all') {
      return displayedLeads;
    }
    if (channelFilter === 'contact') {
      return displayedLeads.filter((l) => l.category === 'contact');
    }
    return displayedLeads.filter((l) => l.category !== 'contact');
  }, [displayedLeads, effectiveCategory, channelFilter]);

  const offeringFilterTabs = useMemo(() => {
    const items: Array<{ value: string; label: string }> = [];
    const seen = new Set<string>();
    if (hasBrandCategory && primaryTypeField?.options) {
      primaryTypeField.options
        .filter((o) => o.isActive !== false)
        .forEach((opt) => {
          seen.add(opt.value.toLowerCase());
          seen.add(opt.label.toLowerCase());
          items.push({ value: opt.value, label: opt.label });
        });
    }
    channelFilteredLeads.forEach((l) => {
      if (l.category === 'contact') return;
      const disp = getLeadPrimaryOfferingDisplay(l, config);
      if (!disp.raw || disp.raw === '-') return;
      const keyLower = disp.raw.toLowerCase();
      const labelLower = disp.label.toLowerCase();
      if (!seen.has(keyLower) && !seen.has(labelLower)) {
        seen.add(keyLower);
        seen.add(labelLower);
        items.push({ value: disp.raw, label: disp.label });
      }
    });
    return items;
  }, [channelFilteredLeads, config, hasBrandCategory, primaryTypeField]);

  const processedLeads = useMemo(() => {
    const filtered = channelFilteredLeads.filter((l) => {
      const status = l.data?.status || 'New';
      const offering = getLeadPrimaryOfferingDisplay(l, config);
      const source = l.data?.source || 'Website Leads';
      const updatedBy = l.data?.updatedBy || '';

      if (statusFilter !== 'All' && status !== statusFilter) return false;
      if (loanTypeFilter !== 'All' && loanTypeFilter !== 'Website Leads') {
        const needle = loanTypeFilter.toLowerCase();
        if (offering.raw.toLowerCase() !== needle && offering.label.toLowerCase() !== needle) {
          return false;
        }
      }
      if (sourceFilter !== 'All' && source !== sourceFilter) return false;

      if (assigneeFilter !== 'All') {
        const assignedOwnerId = l.assignedTo || l.data?.assignedTo || '';
        if (assigneeFilter === '__unassigned__' && assignedOwnerId) return false;
        if (assigneeFilter !== '__unassigned__' && assignedOwnerId !== assigneeFilter) return false;
      }

      if (agentNameFilter !== 'All' || agentRoleFilter !== 'All') {
        const agentInfo = agentsMap[updatedBy] || { name: 'Unknown', role: 'unknown' };
        if (agentNameFilter !== 'All' && agentInfo.name !== agentNameFilter) return false;
        if (agentRoleFilter !== 'All' && agentInfo.role !== agentRoleFilter) return false;
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const name = String(l.data?.fullName || l.data?.name || '').toLowerCase();
        const email = String(l.data?.email || '').toLowerCase();
        const mobile = String(l.data?.mobile || '');
        if (!name.includes(q) && !email.includes(q) && !mobile.includes(q)) return false;
      }

      return true;
    });

    const dir = sortConfig.direction === 'asc' ? 1 : -1;
    return filtered.slice().sort((a, b) => {
      if (sortConfig.key === 'timestamp') {
        return (new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()) * dir;
      }
      if (sortConfig.key === 'lastUpdated') {
        const tA = a.data?.lastUpdated ? new Date(a.data.lastUpdated).getTime() : 0;
        const tB = b.data?.lastUpdated ? new Date(b.data.lastUpdated).getTime() : 0;
        return (tA - tB) * dir;
      }
      if (sortConfig.key === 'amount') {
        const vA = getLeadPrimaryValueNumber(a, config) ?? 0;
        const vB = getLeadPrimaryValueNumber(b, config) ?? 0;
        return (vA - vB) * dir;
      }
      if (sortConfig.key === 'loanType') {
        return (
          getLeadPrimaryOfferingDisplay(a, config).label.localeCompare(
            getLeadPrimaryOfferingDisplay(b, config).label
          ) * dir
        );
      }
      if (sortConfig.key === 'status') {
        return String(a.data?.status || 'New').localeCompare(String(b.data?.status || 'New')) * dir;
      }
      return 0;
    });
  }, [
    channelFilteredLeads,
    config,
    statusFilter,
    loanTypeFilter,
    sourceFilter,
    assigneeFilter,
    agentNameFilter,
    agentRoleFilter,
    agentsMap,
    searchQuery,
    sortConfig,
  ]);

  const handleBulkAssignSubmit = async () => {
    if (selectedIds.length === 0) return;
    setIsAssigning(true);
    try {
      const targetAgent = bulkAssignAgentId
        ? agentsList.find((a) => a.id === bulkAssignAgentId) || null
        : null;
      const count = await assignLeadsToAgentAsync(selectedIds, targetAgent, {
        role: isManager ? 'manager' : isSuperAdmin ? 'superadmin' : 'admin',
        name: currentAgent?.name,
        email: getAuth().currentUser?.email || currentAgent?.email,
      });
      toast.success(
        targetAgent
          ? `Assigned ${count} lead(s) to ${targetAgent.name}`
          : `Unassigned ${count} lead(s)`
      );
      setShowAssignDialog(false);
      setBulkAssignAgentId('');
      setSelectedIds([]);
    } catch (err) {
      console.error('Bulk assign failed:', err);
      toast.error('Failed to assign leads');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!addForm.name.trim()) errs.name = 'Name is required';
    if (!addForm.email.trim()) errs.email = 'Email is required';
    if (!addForm.phone.trim()) errs.phone = 'Mobile number is required';
    if (!addForm.address.trim()) errs.address = 'Address is required';
    if (!addForm.country.trim()) errs.country = 'Country is required';
    if (!addForm.state.trim()) errs.state = 'State is required';
    if (hasBrandCategory && config) {
      Object.assign(
        errs,
        validateDynamicLeadFields({
          config,
          subcategory: addSubcategory,
          values: addCustomValues,
        })
      );
    }
    setAddErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSavingLead(true);
    const currentUser = getAuth().currentUser?.email || 'Unknown User';
    const assignedAgent = addForm.assignedAgentId
      ? agentsList.find((a) => a.id === addForm.assignedAgentId)
      : undefined;
    const now = new Date().toISOString();

    const actorRole = isManager ? 'manager' : isSuperAdmin ? 'superadmin' : 'admin';
    const actorName = currentAgent?.name || currentUser;

    const dynamicPayload = buildLeadIndustryStoragePayload({
      config: hasBrandCategory ? config : null,
      subcategory: addSubcategory,
      customValues: addCustomValues,
    });
    const resolvedCategory =
      (dynamicPayload.primaryOffering as LeadCategory) ||
      (config?.categoryId as LeadCategory) ||
      addForm.category;

    try {
      await saveLeadAsync(
        resolvedCategory,
        {
          fullName: addForm.name.trim(),
          name: addForm.name.trim(),
          email: addForm.email.trim(),
          mobile: addForm.phone.trim(),
          address: addForm.address.trim(),
          country: addForm.country.trim(),
          city: addForm.city.trim(),
          state: addForm.state.trim(),
          reason: addForm.reason.trim(),
          source: addForm.source || 'Manual Entry',
          status: 'New',
          leadOrigin: assignedAgent ? 'assigned' : undefined,
          createdByRole: actorRole,
          createdByName: actorName,
          updatedBy: currentUser,
          lastUpdated: now,
          ...dynamicPayload,
          ...(assignedAgent
            ? {
                assignedTo: assignedAgent.id,
                assignedToAgentId: assignedAgent.agentId,
                assignedToName: assignedAgent.name,
                assignedToEmail: assignedAgent.email,
                assignedAt: now,
                assignedBy: currentUser,
                assignedByRole: actorRole,
                assignedByName: actorName,
              }
            : {}),
          pipeline: [
            {
              status: 'New',
              date: now,
              comment: assignedAgent
                ? `Lead created manually and assigned to ${assignedAgent.name}`
                : 'Lead created manually',
              updatedBy: currentUser,
            },
          ],
        },
        assignedAgent || activeBrand
          ? {
              ...(assignedAgent ? { assignedTo: assignedAgent.id, assignedToAgentId: assignedAgent.agentId } : {}),
              ...(activeBrand ? { brandId: activeBrand.id, brandName: activeBrand.name } : {}),
            }
          : undefined
      );
      toast.success('Lead added successfully');
      setShowAddDialog(false);
      setAddForm({
        name: '',
        email: '',
        phone: '',
        address: '',
        country: 'India',
        city: '',
        state: '',
        reason: '',
        source: 'Manual Entry',
        category: 'contact',
        assignedAgentId: '',
      });
      setAddSubcategory('');
      setAddCustomValues({});
    } catch (err: unknown) {
      toast.error('Failed to save lead', err instanceof Error ? err.message : undefined);
    } finally {
      setIsSavingLead(false);
    }
  };

  const handleUpdateLead = async (updated: Lead) => {
    try {
      await updateLeadAsync(updated);
      toast.success('Lead updated');
      setSelectedLead(null);
    } catch (e) {
      toast.error('Failed to update lead', (e as Error).message);
    }
  };

  const downloadCSV = (rows: Lead[], fileName: string) => {
    const csv = exportLeadsToCSV(rows);
    if (!csv) {
      toast.warning('No leads to export');
      return;
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const handleExportChoice = (scope: 'all' | 'page') => {
    const start = (page - 1) * pageSize;
    const paged = processedLeads.slice(start, start + pageSize);
    const dataToExport = scope === 'all' ? processedLeads : paged;
    downloadCSV(dataToExport, `leads_${scope}_${new Date().toISOString().split('T')[0]}.csv`);
    setShowExportDialog(false);
  };

  const leadName = (l: Lead) => String(l.data?.fullName || l.data?.name || 'N/A');
  const leadSource = (l: Lead) => String(l.data?.source || 'Website Leads');
  const leadAmount = (l: Lead) => {
    const val = getLeadPrimaryValueNumber(l, config);
    if (val !== null) return `₹${val.toLocaleString('en-IN')}`;
    return '-';
  };

  const agentsById = useMemo(
    () => new Map(agentsList.map((a) => [a.id, a])),
    [agentsList]
  );

  const activeFilters: ActiveFilterChip[] = [
    ...(searchQuery ? [{ key: 'search', label: 'Search', value: searchQuery, onRemove: () => setSearchQuery('') }] : []),
    ...(effectiveCategory === 'website_and_contacts' && channelFilter !== 'all'
      ? [
          {
            key: 'channel',
            label: 'Channel',
            value: channelFilter === 'contact' ? 'Contact Inquiries' : 'Website Loan Leads',
            onRemove: () => setChannelFilter('all'),
          },
        ]
      : []),
    ...(statusFilter !== 'All' ? [{ key: 'status', label: 'Status', value: statusFilter, onRemove: () => setStatusFilter('All') }] : []),
    ...(loanTypeFilter !== 'All'
      ? [
          {
            key: 'loanType',
            label: primaryTypeField?.label || 'Category Option',
            value:
              offeringFilterTabs.find((t) => t.value === loanTypeFilter)?.label || loanTypeFilter,
            onRemove: () => setLoanTypeFilter('All'),
          },
        ]
      : []),
    ...(sourceFilter !== 'All' ? [{ key: 'source', label: 'Source', value: sourceFilter, onRemove: () => setSourceFilter('All') }] : []),
    ...(assigneeFilter !== 'All'
      ? [
          {
            key: 'assignee',
            label: 'Assignee',
            value:
              assigneeFilter === '__unassigned__'
                ? 'Unassigned'
                : agentsById.get(assigneeFilter)?.name || assigneeFilter,
            onRemove: () => setAssigneeFilter('All'),
          },
        ]
      : []),
    ...(agentRoleFilter !== 'All' ? [{ key: 'role', label: 'Role', value: agentRoleFilter, onRemove: () => setAgentRoleFilter('All') }] : []),
    ...(agentNameFilter !== 'All' ? [{ key: 'agent', label: 'Agent', value: agentNameFilter, onRemove: () => setAgentNameFilter('All') }] : []),
  ];

  const clearAllFilters = () => {
    setSearchQuery('');
    setChannelFilter('all');
    setStatusFilter('All');
    setLoanTypeFilter('All');
    setSourceFilter('All');
    setAssigneeFilter('All');
    setAgentRoleFilter('All');
    setAgentNameFilter('All');
    setPage(1);
  };

  const columns: ColumnDef<Lead>[] = [
    {
      id: 'customer',
      header: 'Customer',
      cell: (lead) => {
        const name = leadName(lead);
        return (
          <div className="flex items-center gap-3">
            <Avatar size="sm">
              <AvatarFallback>{name.slice(0, 2)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="font-medium text-foreground truncate">{name}</p>
              <p className="text-xs text-muted-foreground truncate">{leadSource(lead)}</p>
            </div>
          </div>
        );
      },
    },
    {
      id: 'contact',
      header: 'Contact',
      cell: (lead) => (
        <div className="min-w-0">
          <p className="text-foreground truncate">{lead.data?.email || '-'}</p>
          <p className="text-xs text-muted-foreground">{lead.data?.mobile || '-'}</p>
        </div>
      ),
    },
    {
      id: 'loanType',
      header:
        effectiveCategory === 'website_and_contacts'
          ? `${primaryTypeField?.label || 'Offering'} / Channel`
          : primaryTypeField?.label || 'Category Option',
      sortable: true,
      hideable: true,
      cell: (lead) => {
        if (lead.category === 'contact') {
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="info">Contact Inquiry</Badge>
              {lead.data?.reason && (
                <span className="text-xs text-muted-foreground capitalize">
                  {String(lead.data.reason).replace(/-/g, ' ')}
                </span>
              )}
            </div>
          );
        }
        const disp = getLeadPrimaryOfferingDisplay(lead, config);
        return disp.label && disp.label !== '-' ? (
          <Badge variant="purple" className="capitalize">
            {disp.label}
          </Badge>
        ) : (
          <span className="text-muted-foreground">-</span>
        );
      },
    },
    {
      id: 'amount',
      header: primaryValueField?.label || 'Value / Budget',
      sortable: true,
      hideable: true,
      cell: (lead) => <span className="font-medium tabular-nums">{leadAmount(lead)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      cell: (lead) => <StatusBadge status={lead.data?.status || 'New'} />,
    },
    {
      id: 'assignedTo',
      header: 'Assigned Agent',
      hideable: true,
      cell: (lead) => {
        const ownerId = lead.assignedTo || lead.data?.assignedTo;
        const matched = ownerId ? agentsById.get(ownerId) : undefined;
        const label = matched?.name || lead.data?.assignedToName || lead.data?.assignedToEmail;
        const origin = getLeadOriginMeta(lead);
        if (!label) {
          return <Badge variant={origin.badgeVariant}>{origin.label}</Badge>;
        }
        return (
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-foreground truncate">{label}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {(matched?.agentId || lead.assignedToAgentId) && (
                <span className="text-[11px] text-muted-foreground font-mono">
                  {matched?.agentId || lead.assignedToAgentId}
                </span>
              )}
              <Badge variant={origin.badgeVariant} className="text-[10px] px-1.5 py-0">
                {origin.label}
              </Badge>
            </div>
          </div>
        );
      },
    },
    {
      id: 'timestamp',
      header: 'Created',
      sortable: true,
      hideable: true,
      cell: (lead) => (
        <span className="text-muted-foreground whitespace-nowrap">
          {new Date(lead.timestamp).toLocaleDateString()}
        </span>
      ),
    },
    {
      id: 'lastUpdated',
      header: 'Updated',
      sortable: true,
      hideable: true,
      cell: (lead) => (
        <span className="text-muted-foreground whitespace-nowrap">
          {lead.data?.lastUpdated ? new Date(lead.data.lastUpdated).toLocaleDateString() : '-'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (lead) => (
        <Button variant="ghost" size="sm" onClick={() => setSelectedLead(lead)}>
          <Eye className="h-3.5 w-3.5" />
          Details
        </Button>
      ),
    },
  ];

  const uniqueAgentNames = useMemo(
    () => Array.from(new Set(Object.values(agentsMap).map((a) => a.name))).sort(),
    [agentsMap]
  );

  return (
    <PageContainer>
      <PageHeader
        title={title}
        subtitle="Manage, filter, and track customer leads in real time."
        breadcrumbs={[{ label: 'Leads' }, { label: title }]}
        secondaryActions={
          effectiveCategory === 'manual' ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void import('@/lib/demo_template').then((m) => m.downloadDemoCSVTemplate())}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Template
              </Button>
              {canImportLeads && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/import')}
                >
                  <Upload className="h-4 w-4" />
                  Import &amp; Assign
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setShowExportDialog(true)}>
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setShowExportDialog(true)}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          )
        }
        primaryAction={
          effectiveCategory === 'manual' ? (
            <Button size="sm" onClick={() => setShowAddDialog(true)}>
              <Plus className="h-4 w-4" />
              Add Lead
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="p-4 space-y-4">
          <FilterBar activeFilters={activeFilters} onClearAll={clearAllFilters}>
            <SearchInput
              value={searchQuery}
              onChange={(v) => {
                setSearchQuery(v);
                setPage(1);
              }}
              placeholder="Search name, email, or phone..."
              label="Search leads"
              className="lg:w-64"
            />
            <div className="w-full sm:w-40">
              <NativeSelect
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">All Statuses</option>
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Qualified">Qualified</option>
                <option value="Proposal">Proposal</option>
                <option value="Negotiation">Negotiation</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </NativeSelect>
            </div>
            <div className="w-full sm:w-40">
              <NativeSelect
                aria-label="Filter by source"
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">All Sources</option>
                <option value="Website Leads">Website Leads</option>
                {effectiveCategory !== 'all' && effectiveCategory !== 'website_and_contacts' && (
                  <option value="Manual Entry">Manual Entry</option>
                )}
              </NativeSelect>
            </div>
            <div className="w-full sm:w-36">
              <NativeSelect
                aria-label="Filter by agent role"
                value={agentRoleFilter}
                onChange={(e) => {
                  setAgentRoleFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">All Roles</option>
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="agent">Agent</option>
              </NativeSelect>
            </div>
            <div className="w-full sm:w-44">
              <NativeSelect
                aria-label="Filter by assigned agent"
                value={assigneeFilter}
                onChange={(e) => {
                  setAssigneeFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">All Assignees</option>
                <option value="__unassigned__">Unassigned Only</option>
                {agentsList
                  .filter((a) => a.status === 'active')
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.agentId || a.role})
                    </option>
                  ))}
              </NativeSelect>
            </div>
            <div className="w-full sm:w-44">
              <NativeSelect
                aria-label="Filter by agent name"
                value={agentNameFilter}
                onChange={(e) => {
                  setAgentNameFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">All Updated By</option>
                {uniqueAgentNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </FilterBar>

          {effectiveCategory === 'website_and_contacts' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'all', label: 'All Channels', count: displayedLeads.length },
                  {
                    key: 'website',
                    label: 'Website Loan Leads',
                    count: displayedLeads.filter((l) => l.category !== 'contact').length,
                  },
                  {
                    key: 'contact',
                    label: 'Contact Inquiries',
                    count: displayedLeads.filter((l) => l.category === 'contact').length,
                  },
                ] as const
              ).map((tab) => {
                const active = channelFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setChannelFilter(tab.key);
                      if (tab.key === 'contact') setLoanTypeFilter('All');
                      setPage(1);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>
          )}

          {(effectiveCategory === 'all' ||
            effectiveCategory === 'manual' ||
            (effectiveCategory === 'website_and_contacts' && channelFilter !== 'contact')) &&
            offeringFilterTabs.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setLoanTypeFilter('All');
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    loanTypeFilter === 'All'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  All ({channelFilteredLeads.length})
                </button>
                {offeringFilterTabs.map((tab) => {
                  const needle = tab.value.toLowerCase();
                  const labelNeedle = tab.label.toLowerCase();
                  const count = channelFilteredLeads.filter((l) => {
                    const disp = getLeadPrimaryOfferingDisplay(l, config);
                    return (
                      disp.raw.toLowerCase() === needle ||
                      disp.label.toLowerCase() === labelNeedle
                    );
                  }).length;
                  const active = loanTypeFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => {
                        setLoanTypeFilter(tab.value);
                        setPage(1);
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                      }`}
                    >
                      {tab.label} ({count})
                    </button>
                  );
                })}
              </div>
            )}
        </CardContent>
      </Card>

      <DataTable
        data={processedLeads}
        columns={columns}
        getRowId={(l) => l.id}
        loading={loading}
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        bulkActions={(ids, clear) => (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="default"
              onClick={() => setShowAssignDialog(true)}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Assign to Agent ({ids.length})
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const selectedRows = processedLeads.filter((l) => ids.includes(l.id));
                downloadCSV(selectedRows, `leads_selected_${new Date().toISOString().split('T')[0]}.csv`);
                clear();
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Export selected ({ids.length})
            </Button>
          </div>
        )}
        sort={sortConfig}
        onSortChange={setSortConfig}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        enableColumnVisibility
        emptyTitle="No leads match your filters"
        emptyDescription="Try clearing active filters or add a new lead."
        mobileCardRenderer={(lead) => (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{leadName(lead)}</p>
                  <p className="text-xs text-muted-foreground truncate">{lead.data?.email || lead.data?.mobile}</p>
                </div>
                <StatusBadge status={lead.data?.status || 'New'} />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border pt-2.5">
                <span>
                  {getLeadPrimaryOfferingDisplay(lead, config).label} • {leadAmount(lead)}
                </span>
                <Button size="sm" variant="outline" onClick={() => setSelectedLead(lead)}>
                  View
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      />

      {selectedLead && (
        <LeadDetailsDialog
          lead={selectedLead}
          agents={agentsList}
          defaultTab={
            qTab === 'comments' ||
            qTab === 'pipeline' ||
            qTab === 'details' ||
            qTab === 'documents' ||
            qTab === 'edit'
              ? qTab
              : 'update'
          }
          onClose={() => {
            setSelectedLead(null);
            if (qLeadId || qTab) {
              const next = new URLSearchParams(search);
              next.delete('leadId');
              next.delete('tab');
              const qs = next.toString();
              navigate(qs ? `${pathname}?${qs}` : pathname, { replace: true });
            }
          }}
          onUpdate={handleUpdateLead}
        />
      )}

      {/* Bulk Assign Agent Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={(open) => !isAssigning && setShowAssignDialog(open)}>
        <DialogContent className="max-w-md" preventDismiss={isAssigning}>
          <DialogHeader>
            <DialogTitle>Assign Selected Leads</DialogTitle>
            <DialogDescription>
              Route {selectedIds.length} selected lead{selectedIds.length === 1 ? '' : 's'} to an active team member.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <FormField
              label="Target Agent / Manager"
              htmlFor="bulk-assign-agent-select"
              description="Leave set to Unassigned Pool to clear current assignments."
            >
              <NativeSelect
                id="bulk-assign-agent-select"
                value={bulkAssignAgentId}
                onChange={(e) => setBulkAssignAgentId(e.target.value)}
              >
                <option value="">Unassigned Pool</option>
                {agentsList
                  .filter((a) => a.status === 'active')
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.agentId || a.role})
                    </option>
                  ))}
              </NativeSelect>
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignDialog(false)} disabled={isAssigning}>
              Cancel
            </Button>
            <Button onClick={() => void handleBulkAssignSubmit()} loading={isAssigning}>
              <UserPlus className="h-4 w-4" />
              Confirm Assignment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Export Dialog */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Export Leads (CSV)</DialogTitle>
            <DialogDescription>Choose which leads to include in your CSV download.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 py-2">
            <Button className="w-full justify-between" onClick={() => handleExportChoice('all')}>
              <span>Export All Filtered Leads</span>
              <Badge variant="secondary">{processedLeads.length}</Badge>
            </Button>
            <Button variant="outline" className="w-full justify-between" onClick={() => handleExportChoice('page')}>
              <span>Export Current Page</span>
              <Badge variant="neutral">
                {Math.min(pageSize, Math.max(0, processedLeads.length - (page - 1) * pageSize))}
              </Badge>
            </Button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowExportDialog(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Lead Dialog */}
      <Dialog open={showAddDialog} onOpenChange={(open) => !isSavingLead && setShowAddDialog(open)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" preventDismiss={isSavingLead}>
          <DialogHeader>
            <DialogTitle>Add New Lead</DialogTitle>
            <DialogDescription>
              {hasBrandCategory
                ? `Create a ${categoryLabel} lead record with category-specific fields.`
                : 'Create a new lead record using standard common fields.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleAddLead(e)} className="space-y-5">
            <FormSection title="Common Information">
              <FormField label="Full Name" htmlFor="add-lead-name" required error={addErrors.name}>
                <Input
                  id="add-lead-name"
                  value={addForm.name}
                  error={Boolean(addErrors.name)}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="John Doe"
                />
              </FormField>
              <FormField label="Email" htmlFor="add-lead-email" required error={addErrors.email}>
                <Input
                  id="add-lead-email"
                  type="email"
                  value={addForm.email}
                  error={Boolean(addErrors.email)}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  placeholder="john@example.com"
                />
              </FormField>
              <FormField label="Mobile Number" htmlFor="add-lead-phone" required error={addErrors.phone}>
                <Input
                  id="add-lead-phone"
                  value={addForm.phone}
                  error={Boolean(addErrors.phone)}
                  onChange={(e) => {
                    setAddForm({ ...addForm, phone: e.target.value });
                    if (addErrors.phone) setAddErrors((prev) => ({ ...prev, phone: '' }));
                  }}
                  placeholder="+91 9876543210"
                />
              </FormField>
              <FormField label="Source" htmlFor="add-lead-source">
                <NativeSelect
                  id="add-lead-source"
                  value={addForm.source}
                  onChange={(e) => setAddForm({ ...addForm, source: e.target.value })}
                >
                  {LEAD_SOURCE_OPTIONS.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField label="Address" htmlFor="add-lead-address" required error={addErrors.address} className="sm:col-span-2">
                <Input
                  id="add-lead-address"
                  value={addForm.address}
                  error={Boolean(addErrors.address)}
                  onChange={(e) => {
                    setAddForm({ ...addForm, address: e.target.value });
                    if (addErrors.address) setAddErrors((prev) => ({ ...prev, address: '' }));
                  }}
                  placeholder="Street / Locality / Area"
                />
              </FormField>
              <FormField label="Country" htmlFor="add-lead-country" required error={addErrors.country}>
                <Input
                  id="add-lead-country"
                  value={addForm.country}
                  error={Boolean(addErrors.country)}
                  onChange={(e) => {
                    setAddForm({ ...addForm, country: e.target.value });
                    if (addErrors.country) setAddErrors((prev) => ({ ...prev, country: '' }));
                  }}
                  placeholder="India"
                />
              </FormField>
              <FormField label="State" htmlFor="add-lead-state" required error={addErrors.state}>
                <Input
                  id="add-lead-state"
                  value={addForm.state}
                  error={Boolean(addErrors.state)}
                  onChange={(e) => {
                    setAddForm({ ...addForm, state: e.target.value });
                    if (addErrors.state) setAddErrors((prev) => ({ ...prev, state: '' }));
                  }}
                  placeholder="Maharashtra"
                />
              </FormField>
              <FormField label="City" htmlFor="add-lead-city">
                <Input
                  id="add-lead-city"
                  value={addForm.city}
                  onChange={(e) => setAddForm({ ...addForm, city: e.target.value })}
                  placeholder="Mumbai"
                />
              </FormField>
              <FormField label="Notes / Requirement Summary" htmlFor="add-lead-reason" className="sm:col-span-2">
                <Textarea
                  id="add-lead-reason"
                  rows={2}
                  value={addForm.reason}
                  onChange={(e) => setAddForm({ ...addForm, reason: e.target.value })}
                  placeholder="Add requirement summary or initial notes..."
                />
              </FormField>
            </FormSection>

            <DynamicLeadFields
              config={hasBrandCategory ? config : null}
              subcategory={addSubcategory}
              onSubcategoryChange={setAddSubcategory}
              values={addCustomValues}
              onChange={(key, value) => {
                setAddCustomValues((prev) => ({ ...prev, [key]: value }));
                if (addErrors[key]) setAddErrors((prev) => ({ ...prev, [key]: '' }));
              }}
              errors={addErrors}
              idPrefix="admin-dyn"
            />

            <FormField label="Assign to Agent (Optional)" htmlFor="add-lead-agent">
              <NativeSelect
                id="add-lead-agent"
                value={addForm.assignedAgentId}
                onChange={(e) => setAddForm({ ...addForm, assignedAgentId: e.target.value })}
              >
                <option value="">Unassigned Pool</option>
                {agentsList
                  .filter((a) => a.status === 'active')
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.agentId || a.role})
                    </option>
                  ))}
              </NativeSelect>
            </FormField>
            <FormActions>
              <Button variant="outline" onClick={() => setShowAddDialog(false)} disabled={isSavingLead}>
                Cancel
              </Button>
              <Button type="submit" loading={isSavingLead}>
                Add Lead
              </Button>
            </FormActions>
          </form>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
