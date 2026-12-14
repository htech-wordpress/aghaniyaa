import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { LeadDetailsDialog } from '@/components/admin/LeadDetailsDialog';
import {
  AccessDeniedState,
  DataTable,
  EmptyState,
  ErrorState,
  FilterBar,
  LoadingState,
  MetricCard,
  NotFoundState,
  PageContainer,
  PageHeader,
  PerformanceChartsSection,
  SearchInput,
  StatusBadge,
  type ActiveFilterChip,
  type ColumnDef,
} from '@/components/shared';
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  NativeSelect,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useBrandIndustryConfig } from '@/hooks/useBrandIndustryConfig';
import { useToast } from '@/hooks/useToast';
import { getDatabaseInstance } from '@/lib/firebase';
import { getLeadPrimaryOfferingDisplay, getLeadPrimaryValueNumber } from '@/lib/industryConfig';
import { exportLeadsToCSV, getLeadOriginMeta, updateLeadAsync } from '@/lib/leads';
import {
  buildCategoryBreakdown,
  computeLeadStats,
  formatCurrencyINR,
  normalizeLeadRecord,
  type AgentPerformanceRecord,
  type RawRTDBLead,
} from '@/lib/performance';
import type { Lead } from '@/lib/storage';
import { child, get, ref } from 'firebase/database';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Briefcase,
  Building,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  IndianRupee,
  Layers,
  Mail,
  Phone,
  RefreshCw,
  Shield,
  TrendingUp,
  UserCheck,
} from 'lucide-react';

const CATEGORY_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
  '#64748b',
];

interface WorkActivityItem {
  id: string;
  lead: Lead;
  status: string;
  comment: string;
  date: string;
  updatedBy: string;
}

export function AdminAgentPerformanceDetail() {
  const { agentId } = useParams<{ agentId: string }>();
  const navigate = useNavigate();
  const { currentAgent } = useAgent();
  const { activeBrand } = useBrand();
  const { config, primaryTypeField, primaryValueField } = useBrandIndustryConfig();
  const toast = useToast();

  const scopedBrandId = activeBrand?.id || currentAgent?.brandId || '';
  const scopedBrandName = activeBrand?.name || currentAgent?.brandName || '';

  const [agent, setAgent] = useState<AgentPerformanceRecord | null>(null);
  const [assignedLeads, setAssignedLeads] = useState<Lead[]>([]);
  const [touchedLeads, setTouchedLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const loadAgentDetail = useCallback(async () => {
    if (!scopedBrandId) {
      setLoading(false);
      return;
    }

    if (!agentId) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setNotFound(false);

    try {
      const [agentSnap, agentsSnap, adminsSnap, leadsSnap] = await Promise.all([
        get(child(ref(db), `agents/${agentId}`)),
        get(ref(db, 'agents')),
        get(ref(db, 'adminUsers')),
        get(ref(db, 'leads')),
      ]);

      if (!agentSnap.exists()) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const rawAgent = agentSnap.val() as Omit<AgentPerformanceRecord, 'id'>;
      if (rawAgent.brandId !== scopedBrandId) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const nameMap = new Map<string, string>();

      agentsSnap.forEach((c) => {
        const v = c.val() as { name?: string };
        if (v.name) nameMap.set(c.key!, v.name);
      });
      adminsSnap.forEach((c) => {
        const v = c.val() as { name?: string };
        if (v.name) nameMap.set(c.key!, v.name);
      });

      const resolvedAgent: AgentPerformanceRecord = {
        id: agentSnap.key!,
        ...rawAgent,
        managerName: rawAgent.managerId ? nameMap.get(rawAgent.managerId) : undefined,
      };
      setAgent(resolvedAgent);

      const assigned: Lead[] = [];
      const touched: Lead[] = [];
      const agentEmailLower = (resolvedAgent.email || '').toLowerCase();

      leadsSnap.forEach((childSnap) => {
        const raw = childSnap.val() as RawRTDBLead;
        const normalized = normalizeLeadRecord(childSnap.key!, raw);
        const leadBrandId = normalized.brandId || normalized.data?.brandId;
        if (leadBrandId && leadBrandId !== scopedBrandId) {
          return;
        }
        const isAssigned =
          normalized.assignedTo === resolvedAgent.id ||
          (resolvedAgent.agentId && normalized.assignedToAgentId === resolvedAgent.agentId);

        if (isAssigned) {
          assigned.push(normalized);
        } else if (agentEmailLower) {
          const updatedByMatch = String(normalized.data?.updatedBy || '').toLowerCase() === agentEmailLower;
          const pipelineMatch = (normalized.data?.pipeline || []).some(
            (p) => String(p.updatedBy || '').toLowerCase() === agentEmailLower
          );
          if (updatedByMatch || pipelineMatch) {
            touched.push(normalized);
          }
        }
      });

      assigned.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      touched.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      setAssignedLeads(assigned);
      setTouchedLeads(touched);
    } catch (err) {
      console.error('Failed to load agent performance detail:', err);
      setError('Failed to load agent performance details.');
    } finally {
      setLoading(false);
    }
  }, [agentId, scopedBrandId]);

  useEffect(() => {
    void loadAgentDetail();
  }, [loadAgentDetail]);

  const stats = useMemo(() => computeLeadStats(assignedLeads), [assignedLeads]);
  const approvalRate = stats.total > 0 ? Math.round((stats.approved / stats.total) * 100) : 0;
  const categoryBreakdown = useMemo(() => buildCategoryBreakdown(assignedLeads), [assignedLeads]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    assignedLeads.forEach((l) => {
      const cat = getLeadPrimaryOfferingDisplay(l, config).label;
      if (cat && cat !== '-') set.add(cat);
    });
    return Array.from(set).sort();
  }, [assignedLeads, config]);

  const filteredAssignedLeads = useMemo(() => {
    return assignedLeads.filter((lead) => {
      const status = lead.data?.status || 'New';
      const cat = getLeadPrimaryOfferingDisplay(lead, config).label;
      if (statusFilter !== 'All' && status.toLowerCase() !== statusFilter.toLowerCase()) return false;
      if (categoryFilter !== 'All' && cat !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = String(lead.data?.fullName || lead.data?.name || '').toLowerCase();
        const email = String(lead.data?.email || '').toLowerCase();
        const mobile = String(lead.data?.mobile || '');
        if (!name.includes(q) && !email.includes(q) && !mobile.includes(q)) return false;
      }
      return true;
    });
  }, [assignedLeads, statusFilter, categoryFilter, searchQuery, config]);

  const workTimeline = useMemo<WorkActivityItem[]>(() => {
    const items: WorkActivityItem[] = [];
    const seen = new Set<string>();
    const combined = [...assignedLeads, ...touchedLeads];
    const agentEmailLower = (agent?.email || '').toLowerCase();

    for (const lead of combined) {
      const pipeline = lead.data?.pipeline || [];
      pipeline.forEach((entry, idx) => {
        const entryBy = String(entry.updatedBy || '').toLowerCase();
        const isAssignedLead = assignedLeads.some((a) => a.id === lead.id);
        if (!isAssignedLead && entryBy !== agentEmailLower) return;

        const key = `${lead.id}-${idx}-${entry.date}`;
        if (seen.has(key)) return;
        seen.add(key);

        items.push({
          id: key,
          lead,
          status: entry.status,
          comment: entry.comment,
          date: entry.date,
          updatedBy: entry.updatedBy || 'System',
        });
      });
    }

    items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return items.slice(0, 50);
  }, [assignedLeads, touchedLeads, agent?.email]);

  const handleUpdateLead = async (updated: Lead) => {
    try {
      await updateLeadAsync(updated);
      toast.success('Lead updated');
      setSelectedLead(null);
      void loadAgentDetail();
    } catch (e) {
      toast.error('Failed to update lead', e instanceof Error ? e.message : undefined);
    }
  };

  const handleExportAgentLeads = () => {
    const leadsToExport = filteredAssignedLeads;
    const csv = exportLeadsToCSV(leadsToExport);
    if (!csv) {
      toast.warning('No leads to export');
      return;
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${agent?.agentId || 'agent'}_leads_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
    toast.success(`Exported ${leadsToExport.length} leads`);
  };

  const activeFilters: ActiveFilterChip[] = [
    ...(searchQuery ? [{ key: 'search', label: 'Search', value: searchQuery, onRemove: () => setSearchQuery('') }] : []),
    ...(statusFilter !== 'All' ? [{ key: 'status', label: 'Status', value: statusFilter, onRemove: () => setStatusFilter('All') }] : []),
    ...(categoryFilter !== 'All' ? [{ key: 'category', label: 'Category', value: categoryFilter, onRemove: () => setCategoryFilter('All') }] : []),
  ];

  const leadColumns: ColumnDef<Lead>[] = [
    {
      id: 'customer',
      header: 'Customer',
      sortable: true,
      accessor: (l) => String(l.data?.fullName || l.data?.name || ''),
      cell: (lead) => {
        const origin = getLeadOriginMeta(
          lead,
          agent ? { id: agent.id, agentId: agent.agentId, email: agent.email } : undefined
        );
        return (
          <div className="space-y-1">
            <p className="font-medium text-foreground">{lead.data?.fullName || lead.data?.name || 'N/A'}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">{lead.data?.source || 'Manual Entry'}</span>
              <Badge variant={origin.badgeVariant} className="text-[10px] px-1.5 py-0">
                {origin.label}
              </Badge>
            </div>
          </div>
        );
      },
    },
    {
      id: 'contact',
      header: 'Contact',
      cell: (lead) => (
        <div>
          <p className="text-foreground">{lead.data?.email || '-'}</p>
          <p className="text-xs text-muted-foreground">{lead.data?.mobile || '-'}</p>
        </div>
      ),
    },
    {
      id: 'loanType',
      header: primaryTypeField?.label || 'Category Option',
      sortable: true,
      accessor: (l) => getLeadPrimaryOfferingDisplay(l, config).label,
      cell: (lead) => (
        <Badge variant="purple" className="capitalize">
          {getLeadPrimaryOfferingDisplay(lead, config).label}
        </Badge>
      ),
    },
    {
      id: 'amount',
      header: primaryValueField?.label || 'Estimated Value',
      sortable: true,
      accessor: (l) => getLeadPrimaryValueNumber(l, config) ?? 0,
      cell: (lead) => {
        const amt = getLeadPrimaryValueNumber(lead, config) ?? 0;
        return <span className="font-medium tabular-nums">{amt > 0 ? formatCurrencyINR(amt) : '-'}</span>;
      },
    },
    {
      id: 'status',
      header: 'State',
      sortable: true,
      accessor: (l) => String(l.data?.status || 'New'),
      cell: (lead) => <StatusBadge status={lead.data?.status || 'New'} />,
    },
    {
      id: 'location',
      header: 'Location',
      hideable: true,
      cell: (lead) => (
        <span className="text-muted-foreground">
          {[lead.data?.city, lead.data?.state].filter(Boolean).join(', ') || '-'}
        </span>
      ),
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
      id: 'actions',
      header: 'Lead Info',
      align: 'right',
      cell: (lead) => (
        <Button variant="outline" size="sm" onClick={() => setSelectedLead(lead)}>
          <Eye className="h-3.5 w-3.5" />
          Inspect
        </Button>
      ),
    },
  ];

  if (!scopedBrandId) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState
            title="Brand Assignment Required"
            description="Performance details are strictly brand-specific. Ask your System SuperAdmin to assign your Admin User account to a brand."
          />
        </PageContainer>
      </AdminLayout>
    );
  }

  if (loading) {
    return (
      <AdminLayout>
        <PageContainer>
          <LoadingState message="Loading agent performance details..." />
        </PageContainer>
      </AdminLayout>
    );
  }

  if (notFound || !agent) {
    return (
      <AdminLayout>
        <PageContainer>
          <NotFoundState
            title="Agent Not Found"
            description="The requested agent record could not be found."
            action={
              <Button onClick={() => navigate('/performance-dashboard')}>
                <ArrowLeft className="h-4 w-4" />
                Back to Performance Dashboard
              </Button>
            }
          />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title={agent.name}
          subtitle={`${agent.agentId} • ${scopedBrandName ? `${scopedBrandName} • ` : ''}Detailed work activity, lead pipeline, and performance analytics.`}
          breadcrumbs={[
            { label: 'Analytics' },
            { label: 'Performance Dashboard', to: '/performance-dashboard' },
            { label: agent.name },
          ]}
          badge={<StatusBadge status={agent.status} />}
          secondaryActions={
            <>
              <Button variant="outline" size="sm" onClick={() => navigate('/performance-dashboard')}>
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <Button variant="outline" size="sm" onClick={() => void loadAgentDetail()}>
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
            </>
          }
          primaryAction={
            <Button size="sm" onClick={handleExportAgentLeads} disabled={filteredAssignedLeads.length === 0}>
              <Download className="h-4 w-4" />
              Export Leads CSV
            </Button>
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadAgentDetail()} />
        ) : (
          <>
            {/* Agent Profile Summary */}
            <Card>
              <CardContent className="p-5">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-4">
                    <Avatar size="lg">
                      <AvatarFallback>{(agent.name || 'AG').slice(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-foreground">{agent.name}</h2>
                        <Badge variant="outline" className="font-mono text-xs">
                          {agent.agentId}
                        </Badge>
                        <Badge
                          variant={agent.role === 'admin' ? 'destructive' : agent.role === 'manager' ? 'purple' : 'info'}
                          className="capitalize"
                        >
                          {agent.role}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5" />
                          {agent.email}
                        </span>
                        {agent.phone && (
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5" />
                            {agent.phone}
                          </span>
                        )}
                        {agent.department && (
                          <span className="inline-flex items-center gap-1.5">
                            <Building className="h-3.5 w-3.5" />
                            {agent.department}
                          </span>
                        )}
                        {agent.managerName && (
                          <span className="inline-flex items-center gap-1.5">
                            <UserCheck className="h-3.5 w-3.5" />
                            Reports to: <strong className="text-foreground font-medium">{agent.managerName}</strong>
                          </span>
                        )}
                        {agent.joiningDate && (
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5" />
                            Joined: {new Date(agent.joiningDate).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0 shrink-0">
                    <div>
                      <p className="text-xs text-muted-foreground">Approval Rate</p>
                      <p className="text-xl font-semibold text-success tabular-nums">{approvalRate}%</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Pipeline Value</p>
                      <p className="text-xl font-semibold text-foreground tabular-nums">
                        {formatCurrencyINR(stats.totalAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Approved Vol.</p>
                      <p className="text-xl font-semibold text-primary tabular-nums">
                        {formatCurrencyINR(stats.approvedAmount)}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <MetricCard
                title="Assigned Leads"
                value={stats.total}
                tone="primary"
                icon={<Layers className="h-4 w-4" />}
                description={`${stats.new} new`}
              />
              <MetricCard
                title="Today"
                value={stats.today}
                tone="warning"
                icon={<Clock className="h-4 w-4" />}
                description="Added today"
              />
              <MetricCard
                title="This Week"
                value={stats.thisWeek}
                tone="info"
                icon={<TrendingUp className="h-4 w-4" />}
                description="Last 7 days"
              />
              <MetricCard
                title="This Month"
                value={stats.thisMonth}
                tone="default"
                icon={<Briefcase className="h-4 w-4" />}
                description="Current month"
              />
              <MetricCard
                title="Approved"
                value={stats.approved}
                tone="success"
                icon={<CheckCircle2 className="h-4 w-4" />}
                description={`${stats.rejected} rejected • ${stats.inProgress + stats.contacted} active`}
              />
            </div>

            {/* Weekly / Monthly / Yearly Graphical Performance */}
            <PerformanceChartsSection
              leads={assignedLeads}
              stats={stats}
              title="Agent Performance by Lead State"
              description={`Weekly, monthly, and yearly lead status progression for ${agent.name}`}
            />

            {/* Loan Category Distribution & Value Summary */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-primary" />
                    Leads by Product Category
                  </CardTitle>
                  <CardDescription>Breakdown of assigned leads across loan types</CardDescription>
                </CardHeader>
                <CardContent>
                  {categoryBreakdown.length === 0 ? (
                    <EmptyState
                      title="No product categories yet"
                      description="Assigned leads will display product category distribution here."
                    />
                  ) : (
                    <div className="h-[240px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={categoryBreakdown}
                          layout="vertical"
                          margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" />
                          <XAxis
                            type="number"
                            stroke="hsl(var(--muted-foreground))"
                            fontSize={11}
                            tickLine={false}
                            axisLine={false}
                            allowDecimals={false}
                          />
                          <YAxis
                            dataKey="name"
                            type="category"
                            stroke="hsl(var(--muted-foreground))"
                            fontSize={11}
                            tickLine={false}
                            axisLine={false}
                            width={120}
                          />
                          <Tooltip
                            cursor={{ fill: 'hsl(var(--muted) / 0.35)' }}
                            contentStyle={{
                              backgroundColor: 'hsl(var(--card))',
                              borderColor: 'hsl(var(--border))',
                              borderRadius: '8px',
                              color: 'hsl(var(--foreground))',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="value" name="Leads" radius={[0, 4, 4, 0]}>
                            {categoryBreakdown.map((_, idx) => (
                              <Cell key={idx} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <IndianRupee className="h-4 w-4 text-primary" />
                    Stage Funnel Summary
                  </CardTitle>
                  <CardDescription>Current count across each pipeline stage</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { label: 'New', count: stats.new, status: 'New' },
                    { label: 'Contacted', count: stats.contacted, status: 'Contacted' },
                    { label: 'In Progress / Qualified', count: stats.inProgress, status: 'In Progress' },
                    { label: 'Approved', count: stats.approved, status: 'Approved' },
                    { label: 'Rejected', count: stats.rejected, status: 'Rejected' },
                  ].map((stage) => {
                    const pct = stats.total > 0 ? Math.round((stage.count / stats.total) * 100) : 0;
                    return (
                      <div key={stage.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <StatusBadge status={stage.status} />
                          <span className="font-medium tabular-nums text-foreground">
                            {stage.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>

            {/* Leads & Work Activity Tabs */}
            <Tabs defaultValue="assigned" className="space-y-4">
              <TabsList className="w-full justify-start overflow-x-auto h-auto flex-wrap sm:flex-nowrap">
                <TabsTrigger value="assigned">
                  Assigned Leads ({assignedLeads.length})
                </TabsTrigger>
                <TabsTrigger value="touched">
                  Other Leads Worked On ({touchedLeads.length})
                </TabsTrigger>
                <TabsTrigger value="activity">
                  Work Activity Log ({workTimeline.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="assigned" className="space-y-4">
                <Card>
                  <CardContent className="p-4">
                    <FilterBar
                      activeFilters={activeFilters}
                      onClearAll={() => {
                        setSearchQuery('');
                        setStatusFilter('All');
                        setCategoryFilter('All');
                      }}
                    >
                      <SearchInput
                        value={searchQuery}
                        onChange={setSearchQuery}
                        placeholder="Search customer, email, or phone..."
                        label="Search agent leads"
                        className="lg:w-72"
                      />
                      <div className="w-full sm:w-44">
                        <NativeSelect
                          aria-label="Filter leads by status"
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                        >
                          <option value="All">All States</option>
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Qualified">Qualified</option>
                          <option value="Proposal">Proposal</option>
                          <option value="Negotiation">Negotiation</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Approved">Approved</option>
                          <option value="Rejected">Rejected</option>
                        </NativeSelect>
                      </div>
                      <div className="w-full sm:w-48">
                        <NativeSelect
                          aria-label="Filter leads by category"
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                        >
                          <option value="All">All Categories</option>
                          {availableCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat.replace(/-/g, ' ')}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                    </FilterBar>
                  </CardContent>
                </Card>

                <DataTable
                  data={filteredAssignedLeads}
                  columns={leadColumns}
                  getRowId={(l) => l.id}
                  enableColumnVisibility
                  emptyTitle="No assigned leads found"
                  emptyDescription="No leads matched your filters for this agent."
                  mobileCardRenderer={(lead) => (
                    <Card>
                      <CardContent className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-sm">{lead.data?.fullName || lead.data?.name || 'N/A'}</p>
                            <p className="text-xs text-muted-foreground">{lead.data?.email || lead.data?.mobile}</p>
                          </div>
                          <StatusBadge status={lead.data?.status || 'New'} />
                        </div>
                        <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                          <span className="text-muted-foreground capitalize">
                            {getLeadPrimaryOfferingDisplay(lead, config).label}
                          </span>
                          <Button size="sm" variant="outline" onClick={() => setSelectedLead(lead)}>
                            Inspect
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                />
              </TabsContent>

              <TabsContent value="touched" className="space-y-4">
                <DataTable
                  data={touchedLeads}
                  columns={leadColumns}
                  getRowId={(l) => l.id}
                  emptyTitle="No additional leads worked on"
                  emptyDescription="Website or manual leads updated by this agent outside their assigned list will appear here."
                  mobileCardRenderer={(lead) => (
                    <Card>
                      <CardContent className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-sm">{lead.data?.fullName || lead.data?.name || 'N/A'}</p>
                            <p className="text-xs text-muted-foreground">{lead.data?.email || lead.data?.mobile}</p>
                          </div>
                          <StatusBadge status={lead.data?.status || 'New'} />
                        </div>
                        <Button size="sm" variant="outline" className="w-full" onClick={() => setSelectedLead(lead)}>
                          Inspect Lead
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                />
              </TabsContent>

              <TabsContent value="activity">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-primary" />
                      Recent Work & Pipeline Updates
                    </CardTitle>
                    <CardDescription>
                      Chronological log of status transitions and notes on this agent&apos;s leads
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {workTimeline.length === 0 ? (
                      <EmptyState
                        title="No pipeline activity recorded"
                        description="Status updates and comments added by this agent will show up here."
                      />
                    ) : (
                      <div className="space-y-3 border-l-2 border-border ml-2 pl-4">
                        {workTimeline.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-col gap-2 rounded-lg border border-border bg-muted/20 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-sm text-foreground">
                                  {item.lead.data?.fullName || item.lead.data?.name || 'Lead'}
                                </span>
                                <StatusBadge status={item.status} />
                                <span className="text-xs text-muted-foreground">
                                  {new Date(item.date).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-sm text-foreground/90">{item.comment}</p>
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                <Shield className="h-3 w-3" />
                                Updated by: {item.updatedBy}
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="shrink-0 self-start sm:self-center"
                              onClick={() => setSelectedLead(item.lead)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View Lead
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}

        {selectedLead && (
          <LeadDetailsDialog
            lead={selectedLead}
            onClose={() => setSelectedLead(null)}
            onUpdate={handleUpdateLead}
          />
        )}
      </PageContainer>
    </AdminLayout>
  );
}
