import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { LeadDetailsDialog } from '@/components/admin/LeadDetailsDialog';
import {
  AccessDeniedState,
  ConfirmationDialog,
  DataTable,
  DynamicLeadFields,
  FormActions,
  FormField,
  FormSection,
  MetricCard,
  PageContainer,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconButton,
  Input,
  NativeSelect,
  Textarea,
} from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrandIndustryConfig } from '@/hooks/useBrandIndustryConfig';
import { useToast } from '@/hooks/useToast';
import { getDatabaseInstance } from '@/lib/firebase';
import {
  buildLeadIndustryStoragePayload,
  getLeadPrimaryOfferingDisplay,
  getLeadPrimaryValueNumber,
  validateDynamicLeadFields,
} from '@/lib/industryConfig';
import { getLeadOriginMeta } from '@/lib/leads';
import type { Lead, LeadCategory, LeadData } from '@/lib/storage';
import { ref, get, push, update, child } from 'firebase/database';
import { Ban, CheckCircle2, Clock, Download, Eye, Layers, Plus, Sparkles, Upload, XCircle } from 'lucide-react';
import * as XLSX from 'xlsx';

interface LegacyLeadRaw extends LeadData {
  loanType?: string;
  category?: string;
  createdAt?: string;
  timestamp?: string;
  data?: LeadData;
}

export function AgentSelfLeads() {
  const { currentAgent, loading: agentLoading } = useAgent();
  const { config, hasBrandCategory, categoryLabel, primaryTypeField, primaryValueField } =
    useBrandIndustryConfig();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const qLeadId = searchParams.get('leadId');
  const qTab = searchParams.get('tab');

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Lead | null>(null);
  const [originFilter, setOriginFilter] = useState<'all' | 'self' | 'assigned'>('all');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    country: 'India',
    city: '',
    state: '',
    notes: '',
    status: 'New',
  });
  const [industrySubcategory, setIndustrySubcategory] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string | string[]>>({});
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const loadLeads = useCallback(async () => {
    if (!currentAgent) return;

    setLoading(true);
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    try {
      const snapshot = await get(ref(db, 'leads'));
      const leadsList: Lead[] = [];

      snapshot.forEach((childSnap) => {
        const d = childSnap.val() as LegacyLeadRaw & {
          brandId?: string;
          assignedTo?: string;
          assignedToAgentId?: string;
        };
        const leadBrand = d.brandId || d.data?.brandId;
        if (currentAgent.brandId && leadBrand && leadBrand !== currentAgent.brandId) {
          return;
        }
        const isMine =
          d.assignedTo === currentAgent.id ||
          d.data?.assignedTo === currentAgent.id ||
          (Boolean(currentAgent.agentId) &&
            (d.assignedToAgentId === currentAgent.agentId ||
              d.data?.assignedToAgentId === currentAgent.agentId));
        if (!isMine) return;

        if (d.data) {
          leadsList.push({
            id: childSnap.key!,
            category: (d.category as LeadCategory) || 'contact',
            timestamp: d.timestamp || d.createdAt || new Date().toISOString(),
            assignedTo: d.assignedTo || d.data.assignedTo,
            assignedToAgentId: d.assignedToAgentId || d.data.assignedToAgentId,
            data: d.data,
          });
        } else {
          const category = (d.loanType || d.category || 'contact') as LeadCategory;
          leadsList.push({
            id: childSnap.key!,
            category,
            timestamp: d.createdAt || d.timestamp || new Date().toISOString(),
            assignedTo: d.assignedTo,
            assignedToAgentId: d.assignedToAgentId,
            data: {
              ...d,
              fullName: d.name,
              mobile: d.phone,
              loanAmount: d.loanAmount,
              amount: d.loanAmount,
              status: d.status || 'New',
              source: 'Manual Entry',
              documents: d.documents || [],
            },
          });
        }
      });

      leadsList.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
      setLeads(leadsList);
    } catch (error) {
      console.error('Error loading leads:', error);
      toast.error('Failed to load leads');
    } finally {
      setLoading(false);
    }
  }, [currentAgent, toast]);

  useEffect(() => {
    if (currentAgent) {
      void loadLeads();
    } else if (!agentLoading) {
      setLoading(false);
    }
  }, [currentAgent, agentLoading, loadLeads]);

  useEffect(() => {
    if (qLeadId && qLeadId !== selectedLead?.id && leads.length > 0) {
      const target = leads.find((l) => l.id === qLeadId);
      if (target) {
        setSelectedLead(target);
      }
    }
  }, [leads, qLeadId, selectedLead?.id]);

  const saveLead = async (
    data: typeof formData,
    dynamicSubcategory = industrySubcategory,
    dynamicValues = customValues
  ) => {
    const db = getDatabaseInstance();
    if (!db || !currentAgent) return;

    const timestamp = new Date().toISOString();
    const dynamicPayload = buildLeadIndustryStoragePayload({
      config: hasBrandCategory ? config : null,
      subcategory: dynamicSubcategory,
      customValues: dynamicValues,
    });

    const cleanedDynamic = Object.fromEntries(
      Object.entries(dynamicPayload).filter(([, v]) => v !== undefined)
    );

    const leadData: LeadData = {
      fullName: data.name,
      name: data.name,
      email: data.email,
      mobile: data.phone,
      address: data.address,
      country: data.country,
      city: data.city,
      state: data.state,
      reason: data.notes,
      status: data.status,
      source: 'Manual Entry',
      leadOrigin: 'self',
      createdByRole: 'agent',
      createdById: currentAgent.id,
      createdByName: currentAgent.name,
      assignedTo: currentAgent.id,
      assignedToAgentId: currentAgent.agentId,
      assignedToName: currentAgent.name,
      assignedToEmail: currentAgent.email,
      ...cleanedDynamic,
      documents: [],
      pipeline: [{ status: data.status, date: timestamp, comment: 'Lead created by agent', updatedBy: currentAgent.email }],
    };

    const resolvedCategory =
      (dynamicPayload.primaryOffering as LeadCategory) ||
      (config?.categoryId as LeadCategory) ||
      'contact';

    await push(ref(db, 'leads'), {
      category: resolvedCategory,
      timestamp,
      createdAt: timestamp,
      assignedTo: currentAgent.id,
      assignedToAgentId: currentAgent.agentId,
      ...(currentAgent.brandId
        ? { brandId: currentAgent.brandId, brandName: currentAgent.brandName || '' }
        : {}),
      data: leadData,
    });
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      address: '',
      country: 'India',
      city: '',
      state: '',
      notes: '',
      status: 'New',
    });
    setIndustrySubcategory('');
    setCustomValues({});
    setFormErrors({});
  };

  const handleSimpleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (!formData.email.trim()) errs.email = 'Email is required';
    if (!formData.phone.trim()) errs.phone = 'Mobile number is required';
    if (!formData.address.trim()) errs.address = 'Address is required';
    if (!formData.country.trim()) errs.country = 'Country is required';
    if (!formData.state.trim()) errs.state = 'State is required';
    if (hasBrandCategory && config) {
      Object.assign(
        errs,
        validateDynamicLeadFields({
          config,
          subcategory: industrySubcategory,
          values: customValues,
        })
      );
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await saveLead(formData, industrySubcategory, customValues);
      toast.success('Lead added successfully');
      setIsDialogOpen(false);
      resetForm();
      void loadLeads();
    } catch {
      toast.error('Failed to add lead');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadSample = () => {
    const baseRow1: Record<string, unknown> = {
      'Full Name': 'John Doe',
      Email: 'john@example.com',
      Phone: '9876543210',
      Address: '123 MG Road',
      Country: 'India',
      City: 'Mumbai',
      State: 'Maharashtra',
      Status: 'New',
      Notes: 'Urgent requirement',
    };
    const baseRow2: Record<string, unknown> = {
      'Full Name': 'Jane Smith',
      Email: 'jane@example.com',
      Phone: '9123456780',
      Address: '45 Connaught Place',
      Country: 'India',
      City: 'Delhi',
      State: 'Delhi',
      Status: 'Contacted',
      Notes: 'Follow up scheduled',
    };

    if (hasBrandCategory && config) {
      if (config.subcategories.length > 0) {
        baseRow1.Subcategory = config.subcategories[0].label;
        baseRow2.Subcategory = config.subcategories[1]?.label || config.subcategories[0].label;
      }
      config.fields
        .filter((f) => f.isActive !== false)
        .forEach((f) => {
          if (f.options && f.options.length > 0) {
            baseRow1[f.label] = f.options[0].value;
            baseRow2[f.label] = (f.options[1] || f.options[0]).value;
          } else if (f.fieldType === 'currency' || f.fieldType === 'number') {
            baseRow1[f.label] = f.placeholder || 500000;
            baseRow2[f.label] = f.placeholder || 250000;
          } else {
            baseRow1[f.label] = f.placeholder || 'Sample Value';
            baseRow2[f.label] = '';
          }
        });
    }

    const ws = XLSX.utils.json_to_sheet([baseRow1, baseRow2]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, `${config ? config.categoryId : 'common'}_leads_sample.xlsx`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);

      if (jsonData.length === 0) {
        toast.warning('No data found in the Excel file');
        setLoading(false);
        return;
      }

      let successCount = 0;
      for (const row of jsonData) {
        const leadInput = {
          name: String(row['Full Name'] || row['Name'] || ''),
          email: String(row['Email'] || ''),
          phone: String(row['Phone'] || row['Mobile'] || ''),
          address: String(row['Address'] || ''),
          country: String(row['Country'] || 'India'),
          city: String(row['City'] || ''),
          state: String(row['State'] || ''),
          notes: String(row['Notes'] || ''),
          status: String(row['Status'] || 'New'),
        };

        let rowSubcategory = '';
        const rowDynamicValues: Record<string, string | string[]> = {};
        if (hasBrandCategory && config) {
          const rawSub = String(row['Subcategory'] || '').trim().toLowerCase();
          if (rawSub) {
            const matchedSub = config.subcategories.find(
              (s) => s.id.toLowerCase() === rawSub || s.label.toLowerCase() === rawSub
            );
            rowSubcategory = matchedSub ? matchedSub.id : rawSub;
          }
          config.fields.forEach((f) => {
            const rawCell = row[f.label] ?? row[f.fieldKey];
            if (rawCell === undefined || rawCell === null || String(rawCell).trim() === '') return;
            const rawStr = String(rawCell).trim();
            if (f.fieldType === 'multiselect') {
              rowDynamicValues[f.fieldKey] = rawStr
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            } else if (f.fieldType === 'select' && f.options) {
              const matchedOpt = f.options.find(
                (o) => o.value.toLowerCase() === rawStr.toLowerCase() || o.label.toLowerCase() === rawStr.toLowerCase()
              );
              rowDynamicValues[f.fieldKey] = matchedOpt ? matchedOpt.value : rawStr;
            } else {
              rowDynamicValues[f.fieldKey] = rawStr;
            }
          });
        }

        if (leadInput.name && (leadInput.email || leadInput.phone)) {
          await saveLead(leadInput, rowSubcategory, rowDynamicValues);
          successCount++;
        }
      }

      toast.success(`Imported ${successCount} leads`);
      void loadLeads();
    } catch (err) {
      console.error('Import error:', err);
      toast.error('Failed to import leads', 'Please check the Excel file format.');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleComplexUpdate = async (updatedLead: Lead) => {
    const db = getDatabaseInstance();
    if (!db) return;

    try {
      const cleanedData = Object.fromEntries(
        Object.entries(updatedLead.data || {}).filter(([, v]) => v !== undefined)
      );
      await update(child(ref(db, 'leads'), updatedLead.id), {
        category: updatedLead.category,
        data: cleanedData,
        updatedAt: new Date().toISOString(),
      });
      toast.success('Lead updated');
      setSelectedLead(null);
      void loadLeads();
    } catch (error) {
      console.error('Error updating lead:', error);
      toast.error('Failed to update lead');
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget || !currentAgent) return;
    const db = getDatabaseInstance();
    if (!db) return;

    setSubmitting(true);
    try {
      const timestamp = new Date().toISOString();
      const newPipeline = [
        ...(rejectTarget.data.pipeline || []),
        { status: 'Rejected', date: timestamp, comment: 'Rejected by agent', updatedBy: currentAgent.email },
      ];
      await update(child(ref(db, 'leads'), rejectTarget.id), {
        'data/status': 'Rejected',
        'data/pipeline': newPipeline,
        updatedAt: timestamp,
      });
      toast.success('Lead marked as Rejected');
      setRejectTarget(null);
      void loadLeads();
    } catch (error) {
      console.error('Error rejecting lead:', error);
      toast.error('Failed to reject lead');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnDef<Lead>[] = [
    {
      id: 'name',
      header: 'Customer',
      sortable: true,
      accessor: (l) => String(l.data.fullName || l.data.name || ''),
      cell: (lead) => (
        <span className="font-medium text-foreground">
          {lead.data.fullName || lead.data.name || '-'}
        </span>
      ),
    },
    {
      id: 'contact',
      header: 'Contact',
      cell: (lead) => (
        <div>
          <p className="text-foreground">{lead.data.email || '-'}</p>
          <p className="text-xs text-muted-foreground">{lead.data.mobile || '-'}</p>
        </div>
      ),
    },
    {
      id: 'primaryOffering',
      header: primaryTypeField?.label || 'Category Option',
      sortable: true,
      accessor: (l) => getLeadPrimaryOfferingDisplay(l, config).label,
      cell: (lead) => (
        <span className="capitalize">
          {getLeadPrimaryOfferingDisplay(lead, config).label}
        </span>
      ),
    },
    {
      id: 'amount',
      header: primaryValueField?.label || 'Estimated Value',
      sortable: true,
      accessor: (l) => getLeadPrimaryValueNumber(l, config) ?? 0,
      cell: (lead) => {
        const val = getLeadPrimaryValueNumber(lead, config);
        return (
          <span className="tabular-nums font-medium">
            {val !== null ? `₹${val.toLocaleString('en-IN')}` : '-'}
          </span>
        );
      },
    },
    {
      id: 'origin',
      header: 'Lead Origin',
      sortable: true,
      accessor: (l) => getLeadOriginMeta(l, currentAgent ?? undefined).label,
      cell: (lead) => {
        const origin = getLeadOriginMeta(lead, currentAgent ?? undefined);
        return (
          <div className="space-y-0.5">
            <Badge variant={origin.badgeVariant}>{origin.label}</Badge>
            {origin.detail && origin.kind !== 'self' && (
              <p className="text-[11px] text-muted-foreground truncate max-w-[150px]">
                by {origin.detail}
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      accessor: (l) => String(l.data.status || 'New'),
      cell: (lead) => <StatusBadge status={lead.data.status || 'New'} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (lead) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setSelectedLead(lead)}>
            <Eye className="h-3.5 w-3.5" />
            Details
          </Button>
          <IconButton
            aria-label={`Reject lead ${lead.data.fullName || lead.data.name || ''}`}
            size="sm"
            className="text-destructive hover:bg-destructive/10"
            onClick={() => setRejectTarget(lead)}
          >
            <Ban className="h-4 w-4" />
          </IconButton>
        </div>
      ),
    },
  ];

  const originCounts = useMemo(() => {
    let self = 0;
    let assigned = 0;
    leads.forEach((lead) => {
      const origin = getLeadOriginMeta(lead, currentAgent ?? undefined);
      if (origin.kind === 'self') self++;
      else assigned++;
    });
    return { all: leads.length, self, assigned };
  }, [currentAgent, leads]);

  const filteredLeads = useMemo(() => {
    if (originFilter === 'all') return leads;
    return leads.filter((lead) => {
      const origin = getLeadOriginMeta(lead, currentAgent ?? undefined);
      return originFilter === 'self' ? origin.kind === 'self' : origin.kind !== 'self';
    });
  }, [currentAgent, leads, originFilter]);

  if (!agentLoading && !currentAgent) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState
            title="Profile Not Found"
            description="Unable to load your agent profile. Please contact your administrator."
          />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Leads"
          subtitle="Manage leads assigned to you and track status updates."
          breadcrumbs={[{ label: 'Workspace' }, { label: 'Leads' }]}
          secondaryActions={
            <>
              <div className="relative">
                <input
                  type="file"
                  onChange={(e) => void handleImport(e)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  accept=".xlsx, .xls"
                  aria-label="Import leads from Excel"
                />
                <Button variant="outline" size="sm">
                  <Upload className="h-4 w-4" />
                  Import Excel
                </Button>
              </div>
              <Button variant="outline" size="sm" onClick={handleDownloadSample}>
                <Download className="h-4 w-4" />
                Sample
              </Button>
            </>
          }
          primaryAction={
            <Button size="sm" onClick={() => setIsDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Lead
            </Button>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard title="Total" value={leads.length} loading={loading} tone="primary" icon={<Layers className="h-4 w-4" />} />
          <MetricCard
            title="New"
            value={leads.filter((l) => (l.data.status || 'New') === 'New').length}
            loading={loading}
            tone="info"
            icon={<Sparkles className="h-4 w-4" />}
          />
          <MetricCard
            title="In Progress"
            value={leads.filter((l) => ['In Progress', 'Contacted', 'Qualified', 'Proposal', 'Negotiation'].includes(l.data.status || '')).length}
            loading={loading}
            tone="warning"
            icon={<Clock className="h-4 w-4" />}
          />
          <MetricCard
            title="Approved"
            value={leads.filter((l) => l.data.status === 'Approved').length}
            loading={loading}
            tone="success"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <MetricCard
            title="Rejected"
            value={leads.filter((l) => l.data.status === 'Rejected').length}
            loading={loading}
            tone="danger"
            icon={<XCircle className="h-4 w-4" />}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={originFilter === 'all' ? 'default' : 'outline'}
            onClick={() => setOriginFilter('all')}
          >
            All ({originCounts.all})
          </Button>
          <Button
            size="sm"
            variant={originFilter === 'self' ? 'default' : 'outline'}
            onClick={() => setOriginFilter('self')}
          >
            Self-Sourced ({originCounts.self})
          </Button>
          <Button
            size="sm"
            variant={originFilter === 'assigned' ? 'default' : 'outline'}
            onClick={() => setOriginFilter('assigned')}
          >
            Admin / Manager ({originCounts.assigned})
          </Button>
        </div>

        <DataTable
          data={filteredLeads}
          columns={columns}
          getRowId={(l) => l.id}
          loading={loading || agentLoading}
          emptyTitle={originFilter === 'all' ? 'No assigned leads' : 'No matching leads'}
          emptyDescription={
            originFilter === 'self'
              ? 'Leads created by you will appear with the Self-Sourced tag.'
              : originFilter === 'assigned'
                ? 'Leads assigned to you by an Admin or Manager will appear here.'
                : 'Add a lead manually or import an Excel sheet to get started.'
          }
          emptyAction={
            <Button size="sm" onClick={() => setIsDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Lead
            </Button>
          }
          mobileCardRenderer={(lead) => {
            const origin = getLeadOriginMeta(lead, currentAgent ?? undefined);
            return (
              <Card>
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{lead.data.fullName || lead.data.name}</p>
                      <p className="text-xs text-muted-foreground">{lead.data.email || lead.data.mobile}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge status={lead.data.status || 'New'} />
                      <Badge variant={origin.badgeVariant}>{origin.label}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2.5">
                    <span className="text-xs text-muted-foreground capitalize">
                      {getLeadPrimaryOfferingDisplay(lead, config).label}
                    </span>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => setSelectedLead(lead)}>
                        Details
                      </Button>
                      <IconButton
                        aria-label="Reject lead"
                        size="sm"
                        variant="outline"
                        className="text-destructive"
                        onClick={() => setRejectTarget(lead)}
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </IconButton>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          }}
        />

        {/* Add Lead Dialog */}
        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            if (!submitting) {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }
          }}
        >
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" preventDismiss={submitting}>
            <DialogHeader>
              <DialogTitle>Add New Lead</DialogTitle>
              <DialogDescription>
                {hasBrandCategory
                  ? `Create a ${categoryLabel} lead assigned to your account.`
                  : 'Create a new lead assigned to your account.'}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={(e) => void handleSimpleAdd(e)} className="space-y-5">
              <FormSection title="Common Information">
                <FormField label="Full Name" htmlFor="self-name" required error={formErrors.name}>
                  <Input
                    id="self-name"
                    value={formData.name}
                    error={Boolean(formErrors.name)}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="John Doe"
                  />
                </FormField>
                <FormField label="Email" htmlFor="self-email" required error={formErrors.email}>
                  <Input
                    id="self-email"
                    type="email"
                    value={formData.email}
                    error={Boolean(formErrors.email)}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="john@example.com"
                  />
                </FormField>
                <FormField label="Mobile Number" htmlFor="self-phone" required error={formErrors.phone}>
                  <Input
                    id="self-phone"
                    type="tel"
                    value={formData.phone}
                    error={Boolean(formErrors.phone)}
                    onChange={(e) => {
                      setFormData({ ...formData, phone: e.target.value });
                      if (formErrors.phone) setFormErrors((prev) => ({ ...prev, phone: '' }));
                    }}
                    placeholder="+91 9876543210"
                  />
                </FormField>
                <FormField label="Status" htmlFor="self-status" required>
                  <NativeSelect
                    id="self-status"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="New">New</option>
                    <option value="Contacted">Contacted</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                  </NativeSelect>
                </FormField>
                <FormField label="Address" htmlFor="self-address" required error={formErrors.address} className="sm:col-span-2">
                  <Input
                    id="self-address"
                    value={formData.address}
                    error={Boolean(formErrors.address)}
                    onChange={(e) => {
                      setFormData({ ...formData, address: e.target.value });
                      if (formErrors.address) setFormErrors((prev) => ({ ...prev, address: '' }));
                    }}
                    placeholder="Street / Locality / Area"
                  />
                </FormField>
                <FormField label="Country" htmlFor="self-country" required error={formErrors.country}>
                  <Input
                    id="self-country"
                    value={formData.country}
                    error={Boolean(formErrors.country)}
                    onChange={(e) => {
                      setFormData({ ...formData, country: e.target.value });
                      if (formErrors.country) setFormErrors((prev) => ({ ...prev, country: '' }));
                    }}
                    placeholder="India"
                  />
                </FormField>
                <FormField label="State" htmlFor="self-state" required error={formErrors.state}>
                  <Input
                    id="self-state"
                    value={formData.state}
                    error={Boolean(formErrors.state)}
                    onChange={(e) => {
                      setFormData({ ...formData, state: e.target.value });
                      if (formErrors.state) setFormErrors((prev) => ({ ...prev, state: '' }));
                    }}
                    placeholder="Maharashtra"
                  />
                </FormField>
                <FormField label="City" htmlFor="self-city">
                  <Input
                    id="self-city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Mumbai"
                  />
                </FormField>
                <FormField label="Notes / Requirement Summary" htmlFor="self-notes" className="sm:col-span-2">
                  <Textarea
                    id="self-notes"
                    rows={3}
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Additional notes..."
                  />
                </FormField>
              </FormSection>

              <DynamicLeadFields
                config={hasBrandCategory ? config : null}
                subcategory={industrySubcategory}
                onSubcategoryChange={setIndustrySubcategory}
                values={customValues}
                onChange={(key, value) => {
                  setCustomValues((prev) => ({ ...prev, [key]: value }));
                  if (formErrors[key]) {
                    setFormErrors((prev) => ({ ...prev, [key]: '' }));
                  }
                }}
                errors={formErrors}
                idPrefix="self-dyn"
              />

              <FormActions>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" loading={submitting}>
                  Add Lead
                </Button>
              </FormActions>
            </form>
          </DialogContent>
        </Dialog>

        {selectedLead && (
          <LeadDetailsDialog
            lead={selectedLead}
            defaultTab={
              qTab === 'comments' ||
              qTab === 'pipeline' ||
              qTab === 'documents' ||
              qTab === 'edit'
                ? qTab
                : 'update'
            }
            onClose={() => {
              setSelectedLead(null);
              if (qLeadId || qTab) {
                const next = new URLSearchParams(searchParams);
                next.delete('leadId');
                next.delete('tab');
                setSearchParams(next, { replace: true });
              }
            }}
            onUpdate={handleComplexUpdate}
          />
        )}

        <ConfirmationDialog
          open={Boolean(rejectTarget)}
          onOpenChange={(open) => !open && setRejectTarget(null)}
          title="Reject Lead"
          description={`Are you sure you want to mark "${rejectTarget?.data.fullName || rejectTarget?.data.name || 'this lead'}" as Rejected?`}
          confirmLabel="Reject Lead"
          variant="destructive"
          loading={submitting}
          onConfirm={confirmReject}
        />
      </PageContainer>
    </AdminLayout>
  );
}
