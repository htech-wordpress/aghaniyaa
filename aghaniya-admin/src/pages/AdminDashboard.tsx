import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { LeadDetailsDialog } from '@/components/admin/LeadDetailsDialog';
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
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { getDatabaseInstance } from '@/lib/firebase';
import { updateLeadAsync } from '@/lib/leads';
import type { Lead, LeadCategory, LeadData } from '@/lib/storage';
import { ref, query, orderByChild, limitToLast, get } from 'firebase/database';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Car,
  CreditCard,
  Eye,
  Gem,
  GraduationCap,
  Home,
  Landmark,
  Layers,
  Mail,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';

const categoryMeta: Record<string, { label: string; icon: LucideIcon }> = {
  'home-loan': { label: 'Home Loan', icon: Home },
  'personal-loan': { label: 'Personal Loan', icon: Briefcase },
  'business-loan': { label: 'Business Loan', icon: Building2 },
  'education-loan': { label: 'Education Loan', icon: GraduationCap },
  'car-loan': { label: 'Car Loan', icon: Car },
  'gold-loan': { label: 'Gold Loan', icon: Gem },
  'loan-against-property': { label: 'Loan Against Property', icon: Landmark },
  'credit-card': { label: 'Credit Cards', icon: CreditCard },
  contact: { label: 'Contact Form', icon: Mail },
  careers: { label: 'Careers', icon: Briefcase },
};

export function AdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();

  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [stats, setStats] = useState<{ total: number; counts: Record<string, number> }>({
    total: 0,
    counts: {},
  });
  const [loadingStats, setLoadingStats] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const loadDashboard = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) {
      setLoadingRecent(false);
      setLoadingStats(false);
      return;
    }

    setError(null);
    setLoadingRecent(true);
    setLoadingStats(true);

    try {
      const recentQuery = query(ref(db, 'leads'), orderByChild('timestamp'), limitToLast(6));
      const [recentSnap, allSnap] = await Promise.all([get(recentQuery), get(ref(db, 'leads'))]);

      const recent: Lead[] = [];
      recentSnap.forEach((childSnap) => {
        const d = childSnap.val() as { category: LeadCategory; timestamp: string; data: LeadData };
        recent.push({ id: childSnap.key!, category: d.category, timestamp: d.timestamp, data: d.data || {} });
      });
      setRecentLeads(recent.reverse());

      const counts: Record<string, number> = {};
      let total = 0;
      allSnap.forEach((childSnap) => {
        total++;
        const val = childSnap.val() as { category?: string };
        const cat = val.category || 'other';
        counts[cat] = (counts[cat] || 0) + 1;
      });
      setStats({ total, counts });
    } catch (err) {
      console.error('Error loading dashboard:', err);
      setError('Failed to load dashboard overview.');
    } finally {
      setLoadingRecent(false);
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleUpdateLead = async (updated: Lead) => {
    try {
      await updateLeadAsync(updated);
      toast.success('Lead updated');
      setSelectedLead(null);
      void loadDashboard();
    } catch (e) {
      toast.error('Failed to update lead', e instanceof Error ? e.message : undefined);
    }
  };

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Dashboard"
          subtitle="Overview of leads, product categories, and recent activity."
          breadcrumbs={[{ label: 'Overview' }, { label: 'Dashboard' }]}
          secondaryActions={
            <Button variant="outline" size="sm" onClick={() => void loadDashboard()} loading={loadingStats}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          }
          primaryAction={
            <Button size="sm" onClick={() => navigate('/leads/website')}>
              View All Leads
              <ArrowRight className="h-4 w-4" />
            </Button>
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadDashboard()} />
        ) : (
          <>
            {/* Top Summary Metrics */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                title="Total Leads"
                value={stats.total}
                loading={loadingStats}
                tone="primary"
                icon={<Layers className="h-4 w-4" />}
                description="All recorded inquiries"
                onClick={() => navigate('/leads/website')}
              />
              {(['home-loan', 'personal-loan', 'business-loan'] as LeadCategory[]).map((cat) => {
                const meta = categoryMeta[cat];
                const Icon = meta.icon;
                return (
                  <MetricCard
                    key={cat}
                    title={meta.label}
                    value={stats.counts[cat] || 0}
                    loading={loadingStats}
                    tone="info"
                    icon={<Icon className="h-4 w-4" />}
                    description="Click to inspect category"
                    onClick={() => navigate(`/leads/website?category=${cat}`)}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Recent Leads Activity */}
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Recent Leads Activity</CardTitle>
                    <CardDescription>Latest incoming leads across all sources</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  {loadingRecent ? (
                    <SkeletonLoader rows={5} variant="table" />
                  ) : recentLeads.length === 0 ? (
                    <EmptyState
                      title="No recent leads"
                      description="New leads from website forms or manual entry will appear here."
                    />
                  ) : (
                    <div className="divide-y divide-border">
                      {recentLeads.map((lead) => {
                        const name = lead.data?.fullName || lead.data?.name || 'Unknown User';
                        const status = lead.data?.status || 'New';
                        const catLabel = categoryMeta[lead.category]?.label || lead.category;
                        return (
                          <div
                            key={lead.id}
                            className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2">
                                <p className="truncate text-sm font-medium text-foreground">{name}</p>
                                <StatusBadge status={status} />
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {catLabel} • {new Date(lead.timestamp).toLocaleDateString()}
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedLead(lead)}
                              className="self-start sm:self-auto shrink-0"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Category Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle>Category Breakdown</CardTitle>
                  <CardDescription>Lead distribution by product & channel</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {Object.entries(categoryMeta).map(([key, meta]) => {
                    const Icon = meta.icon;
                    const count = stats.counts[key] || 0;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => navigate(`/leads/website?category=${key}`)}
                        className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent"
                      >
                        <span className="flex items-center gap-2.5 min-w-0 text-foreground">
                          <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="truncate">{meta.label}</span>
                        </span>
                        <span className="font-semibold tabular-nums text-foreground">{count}</span>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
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
