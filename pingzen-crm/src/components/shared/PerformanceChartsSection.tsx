import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieIcon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Tabs, TabsList, TabsTrigger } from '@/components/ui';
import { EmptyState } from './FeedbackStates';
import {
  buildStatePieData,
  buildTimeSeriesByState,
  type LeadStateStats,
  type TimeframeGranularity,
} from '@/lib/performance';
import type { Lead } from '@/lib/storage';

const STATE_COLORS: Record<string, string> = {
  New: '#3b82f6',
  Contacted: '#f59e0b',
  'In Progress': '#8b5cf6',
  Approved: '#10b981',
  Rejected: '#ef4444',
};

interface PerformanceChartsSectionProps {
  leads: Lead[];
  stats: LeadStateStats;
  title?: string;
  description?: string;
}

export function PerformanceChartsSection({
  leads,
  stats,
  title = 'Lead Performance Analytics',
  description = 'Track lead progression by status across weekly, monthly, and yearly intervals.',
}: PerformanceChartsSectionProps) {
  const [granularity, setGranularity] = useState<TimeframeGranularity>('weekly');

  const timeSeries = useMemo(
    () => buildTimeSeriesByState(leads, granularity),
    [leads, granularity]
  );

  const pieData = useMemo(() => buildStatePieData(stats), [stats]);

  const intervalCaption =
    granularity === 'weekly'
      ? 'Last 7 days (daily breakdown)'
      : granularity === 'monthly'
        ? 'Last 30 days (daily breakdown)'
        : 'Last 12 months (monthly breakdown)';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              {title}
            </CardTitle>
            <CardDescription>{description} • {intervalCaption}</CardDescription>
          </div>
          <Tabs
            value={granularity}
            onValueChange={(v) => setGranularity(v as TimeframeGranularity)}
            className="shrink-0"
          >
            <TabsList>
              <TabsTrigger value="weekly">Weekly</TabsTrigger>
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
              <TabsTrigger value="yearly">Yearly</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {leads.length === 0 ? (
            <EmptyState
              title="No lead activity in range"
              description="Lead volume and status breakdowns will render here once leads are recorded."
            />
          ) : (
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="label"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval={granularity === 'monthly' ? 4 : 0}
                  />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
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
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar dataKey="new" name="New" stackId="state" fill={STATE_COLORS.New} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="contacted" name="Contacted" stackId="state" fill={STATE_COLORS.Contacted} />
                  <Bar dataKey="inProgress" name="In Progress" stackId="state" fill={STATE_COLORS['In Progress']} />
                  <Bar dataKey="approved" name="Approved" stackId="state" fill={STATE_COLORS.Approved} />
                  <Bar dataKey="rejected" name="Rejected" stackId="state" fill={STATE_COLORS.Rejected} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PieIcon className="h-4 w-4 text-primary" />
            Lead State Share
          </CardTitle>
          <CardDescription>Overall status distribution</CardDescription>
        </CardHeader>
        <CardContent>
          {pieData.length === 0 ? (
            <EmptyState
              title="No status breakdown"
              description="No leads available to compute status distribution."
            />
          ) : (
            <div className="h-[310px] w-full flex flex-col">
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {pieData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={STATE_COLORS[entry.name] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px',
                        color: 'hsl(var(--foreground))',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
