import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  DataTable,
  ErrorState,
  FilterBar,
  MetricCard,
  PageContainer,
  PageHeader,
  PerformanceChartsSection,
  SearchInput,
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
  NativeSelect,
  TableCell,
  TableFooter,
  TableRow,
} from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { getDatabaseInstance } from '@/lib/firebase';
import {
  computeLeadStats,
  createEmptyLeadStats,
  formatCurrencyINR,
  normalizeLeadRecord,
  type AgentPerformanceRecord,
  type LeadStateStats,
  type RawRTDBLead,
} from '@/lib/performance';
import type { Lead } from '@/lib/storage';
import { ref, get } from 'firebase/database';
import { ArrowRight, CheckCircle, Clock, Eye, RefreshCw, TrendingUp, Users } from 'lucide-react';

interface AgentPerformance {
  agent: AgentPerformanceRecord;
  stats: LeadStateStats;
  leads: Lead[];
}

export function AdminPerformanceDashboard() {
  const navigate = useNavigate();
  const { currentAgent } = useAgent();
  const { activeBrand } = useBrand();
  const scopedBrandId = activeBrand?.id || currentAgent?.brandId || '';
  const scopedBrandName = activeBrand?.name || currentAgent?.brandName || '';
  const [agentPerformances, setAgentPerformances] = useState<AgentPerformance[]>([]);
  const [unassignedLeadsCount, setUnassignedLeadsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('active');

  const loadAllAgentsPerformance = useCallback(async () => {
    if (!scopedBrandId) {
      setAgentPerformances([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    try {
      const [agentsSnap, adminsSnap, leadsSnap] = await Promise.all([
        get(ref(db, 'agents')),
        get(ref(db, 'adminUsers')),
        get(ref(db, 'leads')),
      ]);

      const allAgents: AgentPerformanceRecord[] = [];
      const nameMap = new Map<string, string>();
      const agentByCustomId = new Map<string, string>();

      agentsSnap.forEach((childSnap) => {
        const data = childSnap.val() as Omit<AgentPerformanceRecord, 'id'>;
        const record: AgentPerformanceRecord = { id: childSnap.key!, ...data };
        if (record.brandId === scopedBrandId) {
          allAgents.push(record);
          if (data.agentId) agentByCustomId.set(data.agentId, childSnap.key!);
        }
        nameMap.set(childSnap.key!, data.name);
      });

      adminsSnap.forEach((childSnap) => {
        const data = childSnap.val() as { name?: string };
        if (data.name) nameMap.set(childSnap.key!, data.name);
      });

      allAgents.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

      const agentsWithManagers = allAgents.map((agent) => ({
        ...agent,
        managerName: agent.managerId ? nameMap.get(agent.managerId) : undefined,
      }));

      const leadsByAgent = new Map<string, Lead[]>();
      agentsWithManagers.forEach((agent) => {
        leadsByAgent.set(agent.id, []);
      });

      let unassignedCount = 0;
      leadsSnap.forEach((childSnap) => {
        const raw = childSnap.val() as RawRTDBLead;
        const normalized = normalizeLeadRecord(childSnap.key!, raw);
        const leadBrandId = normalized.brandId || normalized.data?.brandId;
        if (leadBrandId !== scopedBrandId) {
          return;
        }
        const targetId =
          normalized.assignedTo && leadsByAgent.has(normalized.assignedTo)
            ? normalized.assignedTo
            : normalized.assignedToAgentId
              ? agentByCustomId.get(normalized.assignedToAgentId)
              : undefined;

        if (targetId && leadsByAgent.has(targetId)) {
          leadsByAgent.get(targetId)!.push(normalized);
        } else {
          unassignedCount++;
        }
      });
      setUnassignedLeadsCount(unassignedCount);

      setAgentPerformances(
        agentsWithManagers.map((agent) => {
          const agentLeads = leadsByAgent.get(agent.id) || [];
          return {
            agent,
            leads: agentLeads,
            stats: computeLeadStats(agentLeads),
          };
        })
      );
    } catch (err) {
      console.error('Error loading agent performance:', err);
      setError('Failed to load agent performance data.');
    } finally {
      setLoading(false);
    }
  }, [scopedBrandId]);

  useEffect(() => {
    void loadAllAgentsPerformance();
  }, [loadAllAgentsPerformance]);

  const filteredPerformances = useMemo(() => {
    return agentPerformances.filter((perf) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          (perf.agent.name || '').toLowerCase().includes(q) ||
          (perf.agent.agentId || '').toLowerCase().includes(q) ||
          (perf.agent.email || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (roleFilter !== 'all' && perf.agent.role !== roleFilter) return false;
      if (statusFilter !== 'all' && perf.agent.status !== statusFilter) return false;
      return true;
    });
  }, [agentPerformances, searchQuery, roleFilter, statusFilter]);

  const filteredAllLeads = useMemo(
    () => filteredPerformances.flatMap((p) => p.leads),
    [filteredPerformances]
  );

  const totalStats = useMemo<LeadStateStats>(
    () =>
      filteredPerformances.reduce(
        (acc, perf) => ({
          total: acc.total + perf.stats.total,
          today: acc.today + perf.stats.today,
          thisWeek: acc.thisWeek + perf.stats.thisWeek,
          thisMonth: acc.thisMonth + perf.stats.thisMonth,
          new: acc.new + perf.stats.new,
          contacted: acc.contacted + perf.stats.contacted,
          inProgress: acc.inProgress + perf.stats.inProgress,
          approved: acc.approved + perf.stats.approved,
          rejected: acc.rejected + perf.stats.rejected,
          totalAmount: acc.totalAmount + perf.stats.totalAmount,
          approvedAmount: acc.approvedAmount + perf.stats.approvedAmount,
        }),
        createEmptyLeadStats()
      ),
    [filteredPerformances]
  );

  const overallApprovalRate = totalStats.total > 0 ? Math.round((totalStats.approved / totalStats.total) * 100) : 0;

  const activeFilters: ActiveFilterChip[] = [
    ...(searchQuery ? [{ key: 'search', label: 'Search', value: searchQuery, onRemove: () => setSearchQuery('') }] : []),
    ...(roleFilter !== 'all' ? [{ key: 'role', label: 'Role', value: roleFilter, onRemove: () => setRoleFilter('all') }] : []),
    ...(statusFilter !== 'active' ? [{ key: 'status', label: 'Status', value: statusFilter, onRemove: () => setStatusFilter('active') }] : []),
  ];

  const columns: ColumnDef<AgentPerformance>[] = [
    {
      id: 'agent',
      header: 'Agent',
      sortable: true,
      accessor: (r) => r.agent.name,
      cell: ({ agent }) => (
        <div className="flex items-center gap-3">
          <Avatar size="sm">
            <AvatarFallback>{(agent.name || 'AG').slice(0, 2)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="font-medium text-foreground truncate">{agent.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {agent.agentId} • {agent.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      sortable: true,
      accessor: (r) => r.agent.role,
      cell: ({ agent }) => (
        <Badge
          variant={agent.role === 'admin' ? 'destructive' : agent.role === 'manager' ? 'purple' : 'info'}
          className="capitalize"
        >
          {agent.role}
        </Badge>
      ),
    },
    {
      id: 'manager',
      header: 'Manager',
      hideable: true,
      accessor: (r) => r.agent.managerName || '-',
      cell: ({ agent }) => <span className="text-muted-foreground">{agent.managerName || '-'}</span>,
    },
    {
      id: 'total',
      header: 'Total',
      align: 'center',
      sortable: true,
      accessor: (r) => r.stats.total,
      cell: ({ stats }) => <span className="font-semibold tabular-nums">{stats.total}</span>,
    },
    {
      id: 'today',
      header: 'Today',
      align: 'center',
      sortable: true,
      accessor: (r) => r.stats.today,
      cell: ({ stats }) => <span className="tabular-nums font-medium text-warning">{stats.today}</span>,
    },
    {
      id: 'new',
      header: 'New',
      align: 'center',
      sortable: true,
      accessor: (r) => r.stats.new,
      cell: ({ stats }) => <span className="tabular-nums font-medium text-info">{stats.new}</span>,
    },
    {
      id: 'contacted',
      header: 'Contacted',
      align: 'center',
      sortable: true,
      hideable: true,
      accessor: (r) => r.stats.contacted,
      cell: ({ stats }) => <span className="tabular-nums font-medium">{stats.contacted}</span>,
    },
    {
      id: 'inProgress',
      header: 'Progress',
      align: 'center',
      sortable: true,
      accessor: (r) => r.stats.inProgress,
      cell: ({ stats }) => <span className="tabular-nums font-medium">{stats.inProgress}</span>,
    },
    {
      id: 'approved',
      header: 'Approved',
      align: 'center',
      sortable: true,
      accessor: (r) => r.stats.approved,
      cell: ({ stats }) => <span className="tabular-nums font-semibold text-success">{stats.approved}</span>,
    },
    {
      id: 'rejected',
      header: 'Rejected',
      align: 'center',
      sortable: true,
      hideable: true,
      accessor: (r) => r.stats.rejected,
      cell: ({ stats }) => <span className="tabular-nums font-medium text-destructive">{stats.rejected}</span>,
    },
    {
      id: 'conversion',
      header: 'Conv. %',
      align: 'center',
      sortable: true,
      hideable: true,
      accessor: (r) => (r.stats.total > 0 ? Math.round((r.stats.approved / r.stats.total) * 100) : 0),
      cell: ({ stats }) => {
        const pct = stats.total > 0 ? Math.round((stats.approved / stats.total) * 100) : 0;
        return <span className="tabular-nums text-xs font-medium text-muted-foreground">{pct}%</span>;
      },
    },
    {
      id: 'actions',
      header: 'Details',
      align: 'right',
      cell: ({ agent }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/performance-dashboard/${agent.id}`);
          }}
        >
          <Eye className="h-3.5 w-3.5" />
          View Work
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
            description="Performance Dashboard is strictly brand-specific. Ask your System SuperAdmin to assign your Admin User account to a brand."
          />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title={`${scopedBrandName || 'Brand'} Performance Dashboard`}
          subtitle={`Monitor agent performance, lead conversion, and workloads strictly within ${scopedBrandName || 'your brand'}.`}
          breadcrumbs={[{ label: 'Analytics' }, { label: 'Performance Dashboard' }]}
          badge={
            unassignedLeadsCount > 0 ? (
              <Badge variant="warning">{unassignedLeadsCount} unassigned brand leads</Badge>
            ) : undefined
          }
          secondaryActions={
            <Button variant="outline" size="sm" onClick={() => void loadAllAgentsPerformance()} loading={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadAllAgentsPerformance()} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                title="Matching Agents"
                value={filteredPerformances.length}
                loading={loading}
                tone="primary"
                icon={<Users className="h-4 w-4" />}
                description="Click any agent to inspect work"
              />
              <MetricCard
                title="Total Assigned Leads"
                value={totalStats.total}
                loading={loading}
                tone="info"
                icon={<TrendingUp className="h-4 w-4" />}
                description={`Pipeline value: ${formatCurrencyINR(totalStats.totalAmount)}`}
              />
              <MetricCard
                title="Today's Leads"
                value={totalStats.today}
                loading={loading}
                tone="warning"
                icon={<Clock className="h-4 w-4" />}
                description={`${totalStats.thisWeek} this week • ${totalStats.thisMonth} this month`}
              />
              <MetricCard
                title="Approved Leads"
                value={totalStats.approved}
                loading={loading}
                tone="success"
                icon={<CheckCircle className="h-4 w-4" />}
                description={`${overallApprovalRate}% conversion • ${formatCurrencyINR(totalStats.approvedAmount)}`}
              />
            </div>

            {!loading && (
              <PerformanceChartsSection
                leads={filteredAllLeads}
                stats={totalStats}
                title="Organization Lead State Trends"
                description="Aggregated lead activity across matching agents"
              />
            )}

            <Card>
              <CardContent className="p-4">
                <FilterBar
                  activeFilters={activeFilters}
                  onClearAll={() => {
                    setSearchQuery('');
                    setRoleFilter('all');
                    setStatusFilter('active');
                  }}
                >
                  <SearchInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Search name, ID, or email..."
                    label="Search agents"
                    className="lg:w-72"
                  />
                  <div className="w-full sm:w-44">
                    <NativeSelect
                      aria-label="Filter by role"
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                    >
                      <option value="all">All Roles</option>
                      <option value="manager">Manager</option>
                      <option value="agent">Agent</option>
                    </NativeSelect>
                  </div>
                  <div className="w-full sm:w-44">
                    <NativeSelect
                      aria-label="Filter by status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="all">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </NativeSelect>
                  </div>
                </FilterBar>
              </CardContent>
            </Card>

            <DataTable
              data={filteredPerformances}
              columns={columns}
              getRowId={(r) => r.agent.id}
              loading={loading}
              enableColumnVisibility
              onRowClick={({ agent }) => navigate(`/performance-dashboard/${agent.id}`)}
              emptyTitle="No matching agents"
              emptyDescription="Adjust your search query or filters to see agent performance."
              mobileCardRenderer={({ agent, stats }) => (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">{agent.name}</p>
                        <p className="text-xs text-muted-foreground">{agent.agentId} • {agent.email}</p>
                      </div>
                      <Badge variant="outline" className="capitalize">{agent.role}</Badge>
                    </div>
                    <div className="grid grid-cols-4 gap-2 border-t border-border pt-3 text-center text-xs">
                      <div>
                        <p className="text-muted-foreground">Total</p>
                        <p className="font-semibold text-sm">{stats.total}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Today</p>
                        <p className="font-semibold text-sm text-warning">{stats.today}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Approved</p>
                        <p className="font-semibold text-sm text-success">{stats.approved}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Rejected</p>
                        <p className="font-semibold text-sm text-destructive">{stats.rejected}</p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => navigate(`/performance-dashboard/${agent.id}`)}
                    >
                      View Work & Leads
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </CardContent>
                </Card>
              )}
              footer={
                filteredPerformances.length > 0 ? (
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={3} className="px-4 py-3 font-semibold">
                        TOTAL ({filteredPerformances.length} agents)
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums">{totalStats.total}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums text-warning">{totalStats.today}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums text-info">{totalStats.new}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums">{totalStats.contacted}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums">{totalStats.inProgress}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums text-success">{totalStats.approved}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums text-destructive">{totalStats.rejected}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums">{overallApprovalRate}%</TableCell>
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                ) : undefined
              }
            />
          </>
        )}
      </PageContainer>
    </AdminLayout>
  );
}
