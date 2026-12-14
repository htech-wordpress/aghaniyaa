import { useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  EmptyState,
  ErrorState,
  MetricCard,
  PageContainer,
  PageHeader,
  SkeletonLoader,
} from '@/components/shared';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, query, orderByChild, equalTo, get } from 'firebase/database';
import {
  Activity,
  BarChart3,
  Calendar,
  Clock,
  PieChart as PieIcon,
  RefreshCw,
  TrendingUp,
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

interface RawLeadRecord {
  status?: string;
  category?: string;
  createdAt?: string;
  timestamp?: string;
  data?: {
    status?: string;
    loanType?: string;
  };
}

export function AgentDashboard() {
  const { currentAgent } = useAgent();
  const [stats, setStats] = useState({ daily: 0, weekly: 0, monthly: 0, total: 0 });
  const [chartData, setChartData] = useState<{
    trend: ChartPoint[];
    status: ChartPoint[];
    category: ChartPoint[];
  }>({ trend: [], status: [], category: [] });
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
      const leadsRef = ref(db, 'leads');
      const q = query(leadsRef, orderByChild('assignedTo'), equalTo(currentAgent.id));
      const snapshot = await get(q);

      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfWeek = new Date(today);
      startOfWeek.setDate(today.getDate() - today.getDay());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      let daily = 0;
      let weekly = 0;
      let monthly = 0;

      const statusCounts: Record<string, number> = {};
      const categoryCounts: Record<string, number> = {};
      const dateCounts: Record<string, number> = {};

      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const dateKey = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        dateCounts[dateKey] = 0;
      }

      let total = 0;
      snapshot.forEach((childSnap) => {
        const raw = childSnap.val() as RawLeadRecord;
        total++;

        const createdVal = raw.createdAt || raw.timestamp;
        if (createdVal) {
          const date = new Date(createdVal);
          if (date >= today) daily++;
          if (date >= startOfWeek) weekly++;
          if (date >= startOfMonth) monthly++;

          const dateKey = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          if (Object.prototype.hasOwnProperty.call(dateCounts, dateKey)) {
            dateCounts[dateKey]++;
          }
        }

        // Safely read both nested `data.status` and legacy root `status`
        const rawStatus = raw.data?.status || raw.status || 'New';
        const normalizedStatus = rawStatus.trim().toLowerCase();
        statusCounts[normalizedStatus] = (statusCounts[normalizedStatus] || 0) + 1;

        const rawCategory = raw.category || raw.data?.loanType || 'other';
        categoryCounts[rawCategory] = (categoryCounts[rawCategory] || 0) + 1;
      });

      const trendData: ChartPoint[] = Object.keys(dateCounts).map((key) => ({
        name: key,
        leads: dateCounts[key],
      }));

      const statusData: ChartPoint[] = Object.keys(statusCounts).map((key) => ({
        name: key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, ' '),
        value: statusCounts[key],
      }));

      const categoryData: ChartPoint[] = Object.keys(categoryCounts).map((key) => ({
        name: key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, ' '),
        value: categoryCounts[key],
      }));

      setStats({ daily, weekly, monthly, total });
      setChartData({ trend: trendData, status: statusData, category: categoryData });
    } catch (err) {
      console.error('Error loading agent stats:', err);
      setError('Failed to load your dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, [currentAgent?.id]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Agent Dashboard"
          subtitle="Performance metrics and assigned lead analytics."
          breadcrumbs={[{ label: 'Workspace' }, { label: 'Dashboard' }]}
          secondaryActions={
            <Button variant="outline" size="sm" onClick={() => void loadStats()} loading={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadStats()} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                title="Total Leads"
                value={stats.total}
                loading={loading}
                tone="primary"
                icon={<BarChart3 className="h-4 w-4" />}
                description="All time assigned leads"
              />
              <MetricCard
                title="Today"
                value={stats.daily}
                loading={loading}
                tone="success"
                icon={<Clock className="h-4 w-4" />}
                description="Leads added today"
              />
              <MetricCard
                title="This Week"
                value={stats.weekly}
                loading={loading}
                tone="info"
                icon={<Calendar className="h-4 w-4" />}
                description="Since Sunday"
              />
              <MetricCard
                title="This Month"
                value={stats.monthly}
                loading={loading}
                tone="warning"
                icon={<TrendingUp className="h-4 w-4" />}
                description="Current calendar month"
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
              </div>
            )}
          </>
        )}
      </PageContainer>
    </AdminLayout>
  );
}
