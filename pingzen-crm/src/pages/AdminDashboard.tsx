import { useCallback, useEffect, useMemo, useState } from 'react';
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
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Progress,
} from '@/components/ui';
import { ADMIN_MODULES } from '@/config/modules';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useBrandIndustryConfig } from '@/hooks/useBrandIndustryConfig';
import { useToast } from '@/hooks/useToast';
import { DEFAULT_BRAND_SYSTEM_SETTINGS } from '@/lib/brands';
import { getDatabaseInstance } from '@/lib/firebase';
import { getLeadPrimaryOfferingDisplay } from '@/lib/industryConfig';
import { updateLeadAsync } from '@/lib/leads';
import { computeLeadStats, formatCurrencyINR, normalizeLeadRecord, type RawRTDBLead } from '@/lib/performance';
import type { Lead, LeadCategory } from '@/lib/storage';
import { ref, get } from 'firebase/database';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Car,
  CheckCircle2,
  CreditCard,
  Eye,
  Gem,
  GraduationCap,
  Home,
  Landmark,
  Layers,
  Mail,
  RefreshCw,
  Shield,
  TrendingUp,
  Users,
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
  contact: { label: 'Contact Inquiry', icon: Mail },
  careers: { label: 'Job Application', icon: Briefcase },
};

export function AdminDashboard() {
  const navigate = useNavigate();
  const { currentAgent, isSuperAdmin, accessibleModules } = useAgent();
  const { activeBrand, activeBrandId } = useBrand();
  const { config, hasBrandCategory, categoryLabel, primaryTypeField } = useBrandIndustryConfig();
  const toast = useToast();

  const scopedBrandId = activeBrand?.id || currentAgent?.brandId || (activeBrandId !== 'all' ? activeBrandId : '');
  const scopedBrandName = activeBrand?.name || currentAgent?.brandName || 'Brand';

  const canAccessWebsiteLeads = !isSuperAdmin && accessibleModules.includes('leads_website');
  const canAccessAgents = !isSuperAdmin && accessibleModules.includes('agents');
  const canAccessUsers = !isSuperAdmin && accessibleModules.includes('users');
  const canAccessPerformance = !isSuperAdmin && accessibleModules.includes('performance');
  const canEditLeads =
    !isSuperAdmin &&
    (accessibleModules.includes('leads_website') ||
      accessibleModules.includes('leads_manual') ||
      accessibleModules.includes('leads_careers'));

  const [brandLeads, setBrandLeads] = useState<Lead[]>([]);
  const [teamSummary, setTeamSummary] = useState({
    totalAgents: 0,
    activeAgents: 0,
    managers: 0,
    totalAdmins: 0,
    activeAdmins: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const loadDashboard = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const [leadsSnap, agentsSnap, adminsSnap] = await Promise.all([
        get(ref(db, 'leads')),
        get(ref(db, 'agents')),
        get(ref(db, 'adminUsers')),
      ]);

      const nextLeads: Lead[] = [];
      if (leadsSnap.exists()) {
        leadsSnap.forEach((childSnap) => {
          const raw = childSnap.val() as RawRTDBLead;
          const normalized = normalizeLeadRecord(childSnap.key!, raw);
          const leadBrand = normalized.brandId || normalized.data?.brandId;
          if (scopedBrandId) {
            if (leadBrand !== scopedBrandId) return;
          }
          nextLeads.push(normalized);
        });
      }
      nextLeads.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setBrandLeads(nextLeads);

      let totalAgents = 0;
      let activeAgents = 0;
      let managers = 0;
      if (agentsSnap.exists()) {
        agentsSnap.forEach((childSnap) => {
          const d = childSnap.val() as { brandId?: string; status?: string; role?: string };
          if (scopedBrandId && d.brandId !== scopedBrandId) return;
          totalAgents++;
          if (d.status === 'active') activeAgents++;
          if (d.role === 'manager') managers++;
        });
      }

      let totalAdmins = 0;
      let activeAdmins = 0;
      if (adminsSnap.exists()) {
        adminsSnap.forEach((childSnap) => {
          const d = childSnap.val() as { brandId?: string; status?: string };
          if (scopedBrandId && d.brandId !== scopedBrandId) return;
          totalAdmins++;
          if (d.status === 'active') activeAdmins++;
        });
      }

      setTeamSummary({ totalAgents, activeAgents, managers, totalAdmins, activeAdmins });
    } catch (err) {
      console.error('Error loading dashboard:', err);
      setError('Failed to load brand dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, [scopedBrandId]);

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

  const leadStats = useMemo(() => computeLeadStats(brandLeads), [brandLeads]);
  const approvalRate =
    leadStats.total > 0 ? Math.round((leadStats.approved / leadStats.total) * 100) : 0;
  const activePipelineCount = leadStats.new + leadStats.contacted + leadStats.inProgress;
  const recentLeads = useMemo(() => brandLeads.slice(0, 6), [brandLeads]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    brandLeads.forEach((l) => {
      const cat = (l.category as LeadCategory | string) || 'other';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [brandLeads]);

  const breakdownItems = useMemo(() => {
    if (hasBrandCategory && config) {
      const optionRows = (primaryTypeField?.options || [])
        .filter((o) => o.isActive !== false)
        .map((opt) => ({
          key: opt.value,
          label: opt.label,
          icon: Briefcase,
          count: brandLeads.filter((l) => {
            const disp = getLeadPrimaryOfferingDisplay(l, config);
            return (
              disp.raw.toLowerCase() === opt.value.toLowerCase() ||
              disp.label.toLowerCase() === opt.label.toLowerCase()
            );
          }).length,
        }));
      return [
        ...optionRows,
        {
          key: 'contact',
          label: 'Contact Inquiries',
          icon: Mail,
          count: brandLeads.filter((l) => l.category === 'contact').length,
        },
        {
          key: 'careers',
          label: 'Job Applications',
          icon: Briefcase,
          count: brandLeads.filter((l) => l.category === 'careers').length,
        },
      ];
    }

    return [
      {
        key: 'contact',
        label: 'Contact Inquiries',
        icon: Mail,
        count: categoryCounts.contact || 0,
      },
      {
        key: 'careers',
        label: 'Job Applications',
        icon: Briefcase,
        count: categoryCounts.careers || 0,
      },
    ];
  }, [brandLeads, categoryCounts, config, hasBrandCategory, primaryTypeField]);

  const enableAdminLimit =
    activeBrand?.systemSettings?.enableAdminLimit ??
    DEFAULT_BRAND_SYSTEM_SETTINGS.enableAdminLimit;
  const maxAdmins =
    activeBrand?.systemSettings?.maxAdmins ??
    DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins;
  const enableAgentLimit =
    activeBrand?.systemSettings?.enableAgentLimit ??
    DEFAULT_BRAND_SYSTEM_SETTINGS.enableAgentLimit;
  const maxAgents =
    activeBrand?.systemSettings?.maxAgents ??
    DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents;

  const permittedShortcuts = useMemo(
    () =>
      ADMIN_MODULES.filter(
        (m) =>
          m.id !== 'superadmin' &&
          m.id !== 'dashboard' &&
          accessibleModules.includes(m.id)
      ),
    [accessibleModules]
  );

  const primaryHref = canAccessWebsiteLeads
    ? '/leads/website'
    : canAccessPerformance
      ? '/performance-dashboard'
      : canAccessAgents
        ? '/agents'
        : canAccessUsers
          ? '/users'
          : undefined;

  const primaryLabel = canAccessWebsiteLeads
    ? 'View Website Leads'
    : canAccessPerformance
      ? 'Performance Dashboard'
      : canAccessAgents
        ? 'Manage Agents'
        : canAccessUsers
          ? 'Manage Admin Users'
          : '';

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title={`${scopedBrandName} Dashboard`}
          subtitle="Brand-scoped leads, conversion pipeline, team capacity, and permitted modules."
          breadcrumbs={[{ label: 'Overview' }, { label: 'Dashboard' }]}
          badge={activeBrand?.code ? <Badge variant="info" className="font-mono">{activeBrand.code}</Badge> : undefined}
          secondaryActions={
            <Button variant="outline" size="sm" onClick={() => void loadDashboard()} loading={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          }
          primaryAction={
            primaryHref ? (
              <Button size="sm" onClick={() => navigate(primaryHref)}>
                {primaryLabel}
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : undefined
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadDashboard()} />
        ) : (
          <>
            {/* Top Summary Metrics */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                title="Brand Leads"
                value={leadStats.total}
                loading={loading}
                tone="primary"
                icon={<Layers className="h-4 w-4" />}
                description={`${leadStats.today} today • ${categoryCounts.contact || 0} inquiries`}
                onClick={canAccessWebsiteLeads ? () => navigate('/leads/website') : undefined}
              />
              <MetricCard
                title="Approved Leads"
                value={leadStats.approved}
                loading={loading}
                tone="success"
                icon={<CheckCircle2 className="h-4 w-4" />}
                description={`${approvalRate}% conversion • ${formatCurrencyINR(leadStats.approvedAmount)}`}
                onClick={canAccessPerformance ? () => navigate('/performance-dashboard') : undefined}
              />
              <MetricCard
                title="Active Pipeline"
                value={activePipelineCount}
                loading={loading}
                tone="info"
                icon={<TrendingUp className="h-4 w-4" />}
                description={`${leadStats.new} new • ${formatCurrencyINR(leadStats.totalAmount)} total`}
              />
              <MetricCard
                title="Brand Team"
                value={teamSummary.totalAgents + teamSummary.totalAdmins}
                loading={loading}
                tone="warning"
                icon={<Users className="h-4 w-4" />}
                description={`${teamSummary.activeAgents} active agents • ${teamSummary.totalAdmins} admins`}
                onClick={
                  canAccessAgents
                    ? () => navigate('/agents')
                    : canAccessUsers
                      ? () => navigate('/users')
                      : undefined
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Left Column: Recent Leads & Pipeline Summary */}
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
                    <div>
                      <CardTitle>Pipeline Health</CardTitle>
                      <CardDescription>Real-time lead distribution across stages</CardDescription>
                    </div>
                    {canAccessPerformance && (
                      <Button variant="outline" size="sm" onClick={() => navigate('/performance-dashboard')}>
                        View Analytics
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="p-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                      { label: 'New', count: leadStats.new, className: 'text-info' },
                      { label: 'Contacted', count: leadStats.contacted, className: 'text-foreground' },
                      { label: 'In Progress', count: leadStats.inProgress, className: 'text-warning' },
                      { label: 'Approved', count: leadStats.approved, className: 'text-success' },
                      { label: 'Rejected', count: leadStats.rejected, className: 'text-destructive' },
                    ].map((stage) => (
                      <div
                        key={stage.label}
                        className="rounded-lg border border-border bg-muted/30 p-3 text-center"
                      >
                        <p className="text-xs text-muted-foreground">{stage.label}</p>
                        <p className={`mt-1 text-xl font-bold tabular-nums ${stage.className}`}>
                          {loading ? '—' : stage.count}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Recent Leads Activity</CardTitle>
                      <CardDescription>Latest incoming leads &amp; inquiries for {scopedBrandName}</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {loading ? (
                      <SkeletonLoader rows={5} variant="table" />
                    ) : recentLeads.length === 0 ? (
                      <EmptyState
                        title="No brand leads yet"
                        description="Website leads, contact inquiries, or manual entries assigned to this brand will appear here."
                      />
                    ) : (
                      <div className="divide-y divide-border">
                        {recentLeads.map((lead) => {
                          const name = lead.data?.fullName || lead.data?.name || 'Unknown User';
                          const status = lead.data?.status || 'New';
                          const disp = getLeadPrimaryOfferingDisplay(lead, config);
                          const catLabel =
                            disp.label && disp.label !== '-'
                              ? disp.label
                              : categoryMeta[lead.category]?.label || lead.category;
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
                              {canEditLeads && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setSelectedLead(lead)}
                                  className="self-start sm:self-auto shrink-0"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  View
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right Column: Quotas, Permitted Shortcuts & Category Breakdown */}
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-primary" />
                      Brand Capacity
                    </CardTitle>
                    <CardDescription>Current seats vs allocated brand limits</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Admin Users</span>
                        <span className="font-semibold tabular-nums">
                          {enableAdminLimit
                            ? `${teamSummary.totalAdmins} / ${maxAdmins}`
                            : `${teamSummary.totalAdmins} (Unlimited)`}
                        </span>
                      </div>
                      {enableAdminLimit && (
                        <Progress
                          value={teamSummary.totalAdmins}
                          max={maxAdmins}
                          indicatorClassName={
                            teamSummary.totalAdmins >= maxAdmins ? 'bg-warning' : 'bg-primary'
                          }
                        />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Agents &amp; Managers</span>
                        <span className="font-semibold tabular-nums">
                          {enableAgentLimit
                            ? `${teamSummary.totalAgents} / ${maxAgents}`
                            : `${teamSummary.totalAgents} (Unlimited)`}
                        </span>
                      </div>
                      {enableAgentLimit && (
                        <Progress
                          value={teamSummary.totalAgents}
                          max={maxAgents}
                          indicatorClassName={
                            teamSummary.totalAgents >= maxAgents ? 'bg-warning' : 'bg-success'
                          }
                        />
                      )}
                    </div>

                    {permittedShortcuts.length > 0 && (
                      <div className="border-t border-border pt-3 space-y-1.5">
                        <p className="text-xs font-medium text-muted-foreground mb-2">
                          Assigned Modules
                        </p>
                        <div className="grid grid-cols-1 gap-1.5">
                          {permittedShortcuts.map((mod) => {
                            const ModIcon = mod.icon;
                            return (
                              <Button
                                key={mod.id}
                                variant="ghost"
                                size="sm"
                                className="justify-between px-2.5"
                                onClick={() => navigate(mod.path)}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <ModIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  <span className="truncate">{mod.label}</span>
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Category Breakdown</CardTitle>
                    <CardDescription>
                      {hasBrandCategory
                        ? `${categoryLabel} options & inquiry distribution`
                        : 'Lead distribution by channel'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1.5">
                    {breakdownItems.map((item) => {
                      const Icon = item.icon;
                      if (canAccessWebsiteLeads && item.key !== 'careers') {
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => navigate(`/leads/website?category=${item.key}`)}
                            className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent"
                          >
                            <span className="flex items-center gap-2.5 min-w-0 text-foreground">
                              <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            <span className="font-semibold tabular-nums text-foreground">{item.count}</span>
                          </button>
                        );
                      }
                      return (
                        <div
                          key={item.key}
                          className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm"
                        >
                          <span className="flex items-center gap-2.5 min-w-0 text-foreground">
                            <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="font-semibold tabular-nums text-foreground">{item.count}</span>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              </div>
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
