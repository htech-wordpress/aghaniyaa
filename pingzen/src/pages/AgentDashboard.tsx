import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  EmptyState,
  ErrorState,
  MetricCard,
  PageContainer,
  PageHeader,
  SkeletonLoader,
  StatusBadge,
} from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrandIndustryConfig } from '@/hooks/useBrandIndustryConfig';
import { getDatabaseInstance } from '@/lib/firebase';
import { getLeadPrimaryOfferingDisplay, getLeadPrimaryValueNumber } from '@/lib/industryConfig';
import { getLeadOriginMeta } from '@/lib/leads';
import {
  computeLeadStats,
  formatCurrencyINR,
  normalizeLeadRecord,
  type RawRTDBLead,
} from '@/lib/performance';
import type { Lead } from '@/lib/storage';
import { ref, get } from 'firebase/database';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  MessageCircle,
  PieChart as PieIcon,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from 'recharts';

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
  '#64748b',
];

interface ChartPoint {
  name: string;
  leads?: number;
  value?: number;
  [key: string]: string | number | undefined;
}

export function AgentDashboard() {
  const navigate = useNavigate();
  const { currentAgent, isManager } = useAgent();
  const { config } = useBrandIndustryConfig();
  const [assignedLeads, setAssignedLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    if (!currentAgent?.id) {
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

    try {
      const snapshot = await get(ref(db, 'leads'));
      const matched: Lead[] = [];

      snapshot.forEach((childSnap) => {
        const raw = childSnap.val() as RawRTDBLead;
        const normalized = normalizeLeadRecord(childSnap.key!, raw);
        const leadBrandId = normalized.brandId || normalized.data?.brandId;

        if (currentAgent.brandId && leadBrandId && leadBrandId !== currentAgent.brandId) {
          return;
        }

        const isMine =
          normalized.assignedTo === currentAgent.id ||
          (Boolean(currentAgent.agentId) &&
            normalized.assignedToAgentId === currentAgent.agentId);

        if (isMine) {
          matched.push(normalized);
        }
      });

      matched.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setAssignedLeads(matched);
    } catch (err) {
      console.error('Error loading agent stats:', err);
      setError('Failed to load your dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, [currentAgent?.agentId, currentAgent?.brandId, currentAgent?.id]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const leadStats = useMemo(() => computeLeadStats(assignedLeads), [assignedLeads]);
  const approvalRate =
    leadStats.total > 0 ? Math.round((leadStats.approved / leadStats.total) * 100) : 0;
  const activePipelineCount = leadStats.new + leadStats.contacted + leadStats.inProgress;

  const chartData = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dateCounts: Record<string, number> = {};
    const statusCounts: Record<string, number> = {};
    const categoryCounts: Record<string, number> = {};

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateKey = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dateCounts[dateKey] = 0;
    }

    assignedLeads.forEach((lead) => {
      if (lead.timestamp) {
        const dateKey = new Date(lead.timestamp).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });
        if (Object.prototype.hasOwnProperty.call(dateCounts, dateKey)) {
          dateCounts[dateKey]++;
        }
      }

      const rawStatus = (lead.data?.status || 'New').trim().toLowerCase();
      statusCounts[rawStatus] = (statusCounts[rawStatus] || 0) + 1;

      const rawCategory =
        getLeadPrimaryOfferingDisplay(lead, config).label !== '-'
          ? getLeadPrimaryOfferingDisplay(lead, config).label
          : lead.category || 'other';
      categoryCounts[rawCategory] = (categoryCounts[rawCategory] || 0) + 1;
    });

    const trend: ChartPoint[] = Object.keys(dateCounts).map((key) => ({
      name: key,
      leads: dateCounts[key],
    }));

    const status: ChartPoint[] = Object.keys(statusCounts).map((key) => ({
      name: key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, ' '),
      value: statusCounts[key],
    }));

    const category: ChartPoint[] = Object.keys(categoryCounts).map((key) => ({
      name: key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, ' '),
      value: categoryCounts[key],
    }));

    return { trend, status, category };
  }, [assignedLeads, config]);

  const recentLeads = useMemo(() => assignedLeads.slice(0, 5), [assignedLeads]);

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title={isManager ? 'Manager Workspace Dashboard' : 'Agent Dashboard'}
          subtitle={`${currentAgent?.name || 'Workspace'}${currentAgent?.agentId ? ` (${currentAgent.agentId})` : ''}${currentAgent?.brandName ? ` • ${currentAgent.brandName}` : ''} — assigned lead pipeline & conversion analytics.`}
          breadcrumbs={[{ label: 'Workspace' }, { label: 'Dashboard' }]}
          badge={
            currentAgent?.agentId ? (
              <Badge variant="outline" className="font-mono">
                {currentAgent.agentId}
              </Badge>
            ) : undefined
          }
          secondaryActions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/contact-manager')}
              >
                <MessageCircle className="h-4 w-4" />
                Contact Manager
              </Button>
              <Button variant="outline" size="sm" onClick={() => void loadStats()} loading={loading}>
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
            </div>
          }
          primaryAction={
            isManager ? (
              <Button size="sm" onClick={() => navigate('/team-dashboard')}>
                <Users className="h-4 w-4" />
                Team Dashboard
              </Button>
            ) : (
              <Button size="sm" onClick={() => navigate('/my-leads')}>
                View Leads
                <ArrowRight className="h-4 w-4" />
              </Button>
            )
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadStats()} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                title="Assigned Leads"
                value={leadStats.total}
                loading={loading}
                tone="primary"
                icon={<BarChart3 className="h-4 w-4" />}
                description="All time assigned leads"
                onClick={() => navigate(isManager ? '/leads/manual' : '/my-leads')}
              />
              <MetricCard
                title="Today / This Week"
                value={leadStats.today}
                loading={loading}
                tone="info"
                icon={<Clock className="h-4 w-4" />}
                description={`${leadStats.thisWeek} this week • ${leadStats.thisMonth} this month`}
              />
              <MetricCard
                title="Approved Leads"
                value={leadStats.approved}
                loading={loading}
                tone="success"
                icon={<CheckCircle2 className="h-4 w-4" />}
                description={`${approvalRate}% conversion • ${formatCurrencyINR(leadStats.approvedAmount)}`}
              />
              <MetricCard
                title="Active Pipeline"
                value={activePipelineCount}
                loading={loading}
                tone="warning"
                icon={<TrendingUp className="h-4 w-4" />}
                description={`Value: ${formatCurrencyINR(leadStats.totalAmount)}`}
              />
            </div>

            {loading ? (
              <SkeletonLoader rows={2} variant="cards" />
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-muted-foreground" />
                      Weekly Lead Trend
                    </CardTitle>
                    <CardDescription>Daily lead acquisition over the last 7 days</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[280px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData.trend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                          <XAxis
                            dataKey="name"
                            stroke="hsl(var(--muted-foreground))"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            stroke="hsl(var(--muted-foreground))"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            allowDecimals={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'hsl(var(--card))',
                              borderColor: 'hsl(var(--border))',
                              borderRadius: '8px',
                              color: 'hsl(var(--foreground))',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="leads"
                            stroke="hsl(var(--chart-1))"
                            strokeWidth={2.5}
                            fillOpacity={1}
                            fill="url(#colorLeads)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <PieIcon className="h-4 w-4 text-muted-foreground" />
                      Lead Status Distribution
                    </CardTitle>
                    <CardDescription>Breakdown of assigned leads by current status</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {chartData.status.length === 0 ? (
                      <EmptyState
                        title="No status data yet"
                        description="Assigned leads will populate this distribution."
                      />
                    ) : (
                      <div className="h-[280px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={chartData.status}
                              cx="50%"
                              cy="50%"
                              innerRadius={56}
                              outerRadius={84}
                              paddingAngle={4}
                              dataKey="value"
                            >
                              {chartData.status.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'hsl(var(--card))',
                                borderColor: 'hsl(var(--border))',
                                borderRadius: '8px',
                                color: 'hsl(var(--foreground))',
                              }}
                            />
                            <Legend verticalAlign="bottom" height={36} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-muted-foreground" />
                      Leads by Category
                    </CardTitle>
                    <CardDescription>Distribution across loan categories</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {chartData.category.length === 0 ? (
                      <EmptyState
                        title="No category data yet"
                        description="Assigned leads will populate this breakdown."
                      />
                    ) : (
                      <div className="h-[280px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={chartData.category}
                            layout="vertical"
                            margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" />
                            <XAxis
                              type="number"
                              stroke="hsl(var(--muted-foreground))"
                              fontSize={12}
                              tickLine={false}
                              axisLine={false}
                              allowDecimals={false}
                            />
                            <YAxis
                              dataKey="name"
                              type="category"
                              stroke="hsl(var(--muted-foreground))"
                              fontSize={12}
                              tickLine={false}
                              axisLine={false}
                              width={110}
                            />
                            <Tooltip
                              cursor={{ fill: 'hsl(var(--muted) / 0.4)' }}
                              contentStyle={{
                                backgroundColor: 'hsl(var(--card))',
                                borderColor: 'hsl(var(--border))',
                                borderRadius: '8px',
                                color: 'hsl(var(--foreground))',
                              }}
                            />
                            <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                              {chartData.category.map((_, index) => (
                                <Cell key={`bar-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-2">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Recent Assigned Leads</CardTitle>
                      <CardDescription>Most recent leads assigned to you</CardDescription>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(isManager ? '/leads/manual' : '/my-leads')}
                    >
                      Open Leads
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {recentLeads.length === 0 ? (
                      <EmptyState
                        title="No assigned leads yet"
                        description="Leads assigned to you or created by you will appear here."
                      />
                    ) : (
                      <div className="divide-y divide-border">
                        {recentLeads.map((lead) => {
                          const customerName = lead.data?.fullName || lead.data?.name || 'Customer';
                          const status = lead.data?.status || 'New';
                          const origin = getLeadOriginMeta(lead, currentAgent ?? undefined);
                          return (
                            <div
                              key={lead.id}
                              className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-medium text-foreground truncate">
                                    {customerName}
                                  </p>
                                  <StatusBadge status={status} />
                                  <Badge variant={origin.badgeVariant}>{origin.label}</Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {getLeadPrimaryOfferingDisplay(lead, config).label} •{' '}
                                  {lead.data?.mobile || lead.data?.email || 'No contact'} •{' '}
                                  {new Date(lead.timestamp).toLocaleDateString()}
                                </p>
                              </div>
                              <span className="text-xs font-medium tabular-nums text-muted-foreground shrink-0">
                                {(() => {
                                  const amt = getLeadPrimaryValueNumber(lead, config);
                                  return amt !== null ? formatCurrencyINR(amt) : '-';
                                })()}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}
      </PageContainer>
    </AdminLayout>
  );
}
