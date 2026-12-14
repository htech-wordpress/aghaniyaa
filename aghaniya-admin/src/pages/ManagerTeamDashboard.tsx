import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  DataTable,
  ErrorState,
  MetricCard,
  PageContainer,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { Avatar, AvatarFallback, Button, Card, CardContent, TableCell, TableFooter, TableRow } from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, query, orderByChild, equalTo, get } from 'firebase/database';
import { CheckCircle, Clock, RefreshCw, TrendingUp, Users } from 'lucide-react';

interface TeamMember {
  id: string;
  agentId: string;
  brandId?: string;
  name: string;
  email: string;
  phone?: string;
  department?: string;
  joiningDate?: string;
  status: 'active' | 'inactive';
}

interface LeadStats {
  total: number;
  today: number;
  new: number;
  contacted: number;
  inProgress: number;
  approved: number;
  rejected: number;
}

interface TeamMemberStats {
  agent: TeamMember;
  stats: LeadStats;
}

export function ManagerTeamDashboard() {
  const { currentAgent, loading: agentLoading } = useAgent();
  const [teamStats, setTeamStats] = useState<TeamMemberStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTeamData = useCallback(async () => {
    if (!currentAgent) return;

    setLoading(true);
    setError(null);
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    try {
      const agentsRef = ref(db, 'agents');
      const q = query(agentsRef, orderByChild('managerId'), equalTo(currentAgent.id));
      const snapshot = await get(q);
      const teamMembers: TeamMember[] = [];

      snapshot.forEach((childSnap) => {
        const data = childSnap.val() as Omit<TeamMember, 'id'>;
        if (
          data.status === 'active' &&
          (!currentAgent.brandId || !data.brandId || data.brandId === currentAgent.brandId)
        ) {
          teamMembers.push({ id: childSnap.key!, ...data });
        }
      });

      const allLeadsSnap = await get(ref(db, 'leads'));
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const statsByAgent = new Map<string, LeadStats>();
      teamMembers.forEach((member) => {
        statsByAgent.set(member.id, {
          total: 0,
          today: 0,
          new: 0,
          contacted: 0,
          inProgress: 0,
          approved: 0,
          rejected: 0,
        });
      });

      const agentByCustomId = new Map<string, string>();
      teamMembers.forEach((m) => {
        if (m.agentId) agentByCustomId.set(m.agentId, m.id);
      });

      if (allLeadsSnap.exists()) {
        allLeadsSnap.forEach((leadSnap) => {
          const rawData = leadSnap.val() as {
            brandId?: string;
            assignedTo?: string;
            assignedToAgentId?: string;
            createdAt?: string;
            timestamp?: string;
            status?: string;
            data?: {
              brandId?: string;
              assignedTo?: string;
              assignedToAgentId?: string;
              status?: string;
              timestamp?: string;
            };
          };
          const leadBrand = rawData.brandId || rawData.data?.brandId;
          if (currentAgent.brandId && leadBrand && leadBrand !== currentAgent.brandId) {
            return;
          }

          const ownerId =
            rawData.assignedTo ||
            rawData.data?.assignedTo ||
            (rawData.assignedToAgentId ? agentByCustomId.get(rawData.assignedToAgentId) : undefined);

          if (!ownerId || !statsByAgent.has(ownerId)) return;

          const stats = statsByAgent.get(ownerId)!;
          const leadDetails = rawData.data || rawData;
          stats.total++;

          const createdAtStr = rawData.createdAt || rawData.timestamp || leadDetails.timestamp;
          if (createdAtStr && new Date(createdAtStr) >= today) {
            stats.today++;
          }

          const status = (leadDetails.status || 'new').toLowerCase();
          if (status === 'new') stats.new++;
          else if (status === 'contacted') stats.contacted++;
          else if (['in-progress', 'in progress', 'proposal', 'negotiation', 'qualified'].includes(status)) {
            stats.inProgress++;
          } else if (status === 'approved') stats.approved++;
          else if (status === 'rejected') stats.rejected++;
        });
      }

      setTeamStats(
        teamMembers.map((member) => ({
          agent: member,
          stats: statsByAgent.get(member.id)!,
        }))
      );
    } catch (err) {
      console.error('Error loading team data:', err);
      setError('Failed to load team performance data.');
    } finally {
      setLoading(false);
    }
  }, [currentAgent]);

  useEffect(() => {
    if (currentAgent && currentAgent.role === 'manager') {
      void loadTeamData();
    } else if (!agentLoading) {
      setLoading(false);
    }
  }, [currentAgent, agentLoading, loadTeamData]);

  const totalStats = useMemo<LeadStats>(
    () =>
      teamStats.reduce(
        (acc, member) => ({
          total: acc.total + member.stats.total,
          today: acc.today + member.stats.today,
          new: acc.new + member.stats.new,
          contacted: acc.contacted + member.stats.contacted,
          inProgress: acc.inProgress + member.stats.inProgress,
          approved: acc.approved + member.stats.approved,
          rejected: acc.rejected + member.stats.rejected,
        }),
        { total: 0, today: 0, new: 0, contacted: 0, inProgress: 0, approved: 0, rejected: 0 }
      ),
    [teamStats]
  );

  const columns: ColumnDef<TeamMemberStats>[] = [
    {
      id: 'agent',
      header: 'Agent',
      sortable: true,
      accessor: (r) => r.agent.name,
      cell: ({ agent }) => (
        <div className="flex items-center gap-3">
          <Avatar size="sm">
            <AvatarFallback>{agent.name.slice(0, 2)}</AvatarFallback>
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
      cell: ({ stats }) => <span className="tabular-nums text-warning font-medium">{stats.today}</span>,
    },
    {
      id: 'new',
      header: 'New',
      align: 'center',
      sortable: true,
      accessor: (r) => r.stats.new,
      cell: ({ stats }) => <span className="tabular-nums text-info font-medium">{stats.new}</span>,
    },
    {
      id: 'contacted',
      header: 'Contacted',
      align: 'center',
      sortable: true,
      accessor: (r) => r.stats.contacted,
      cell: ({ stats }) => <span className="tabular-nums font-medium">{stats.contacted}</span>,
    },
    {
      id: 'inProgress',
      header: 'In Progress',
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
      cell: ({ stats }) => <span className="tabular-nums text-success font-semibold">{stats.approved}</span>,
    },
    {
      id: 'rejected',
      header: 'Rejected',
      align: 'center',
      sortable: true,
      accessor: (r) => r.stats.rejected,
      cell: ({ stats }) => <span className="tabular-nums text-destructive font-medium">{stats.rejected}</span>,
    },
  ];

  if (!agentLoading && (!currentAgent || currentAgent.role !== 'manager')) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState
            title="Managers Only"
            description="This dashboard is only accessible to active manager accounts."
          />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Team Dashboard"
          subtitle={`Monitor your team's performance and lead pipeline${currentAgent?.brandName ? ` (${currentAgent.brandName})` : ''}.`}
          breadcrumbs={[{ label: 'Overview' }, { label: 'Team Dashboard' }]}
          secondaryActions={
            <Button variant="outline" size="sm" onClick={() => void loadTeamData()} loading={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadTeamData()} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                title="Team Size"
                value={teamStats.length}
                loading={loading}
                tone="primary"
                icon={<Users className="h-4 w-4" />}
              />
              <MetricCard
                title="Total Leads"
                value={totalStats.total}
                loading={loading}
                tone="info"
                icon={<TrendingUp className="h-4 w-4" />}
              />
              <MetricCard
                title="Today's Leads"
                value={totalStats.today}
                loading={loading}
                tone="warning"
                icon={<Clock className="h-4 w-4" />}
              />
              <MetricCard
                title="Approved"
                value={totalStats.approved}
                loading={loading}
                tone="success"
                icon={<CheckCircle className="h-4 w-4" />}
              />
            </div>

            <DataTable
              data={teamStats}
              columns={columns}
              getRowId={(r) => r.agent.id}
              loading={loading || agentLoading}
              emptyTitle="No team members found"
              emptyDescription="Agents need to be assigned to you as their reporting manager."
              mobileCardRenderer={({ agent, stats }) => (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">{agent.name}</p>
                        <p className="text-xs text-muted-foreground">{agent.agentId} • {agent.email}</p>
                      </div>
                      <StatusBadge status={agent.status} />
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
                  </CardContent>
                </Card>
              )}
              footer={
                teamStats.length > 0 ? (
                  <TableFooter>
                    <TableRow>
                      <TableCell className="px-4 py-3 font-semibold">TOTAL ({teamStats.length})</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums">{totalStats.total}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums text-warning">{totalStats.today}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums text-info">{totalStats.new}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums">{totalStats.contacted}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums">{totalStats.inProgress}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums text-success">{totalStats.approved}</TableCell>
                      <TableCell className="px-4 py-3 text-center font-semibold tabular-nums text-destructive">{totalStats.rejected}</TableCell>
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
