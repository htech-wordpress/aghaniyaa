import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { child, get, ref } from 'firebase/database';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  ExternalLink,
  Layers,
  Link2,
  Mail,
  Plus,
  RefreshCw,
  Settings2,
  Shield,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  BrandLogo,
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
  NativeSelect,
  Progress,
} from '@/components/ui';
import { useBrand } from '@/hooks/useBrand';
import { useConfig } from '@/hooks/useConfig';
import { DEFAULT_BRAND_SYSTEM_SETTINGS, getBrandCategoryLabel } from '@/lib/brands';
import { getDatabaseInstance } from '@/lib/firebase';
import { buildBrandFormHref } from '@/lib/brandLinks';

interface AdminUserRow {
  id: string;
  brandId?: string;
  status?: string;
}

interface AgentRow {
  id: string;
  brandId?: string;
  role?: string;
  status?: string;
}

interface LeadRow {
  category?: string;
  brandId?: string;
  data?: { brandId?: string };
}

interface EmailConfigSnapshot {
  enabled?: boolean;
  smtpHost?: string;
  fromEmail?: string;
}

export function SuperAdminDashboard() {
  const navigate = useNavigate();
  const { brands, activeBrandId, setActiveBrandId, loading: brandsLoading } = useBrand();
  const { companySettings } = useConfig();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);

  const loadPlatformData = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const [adminsSnap, agentsSnap, leadsSnap, emailSnap] = await Promise.all([
        get(ref(db, 'adminUsers')),
        get(ref(db, 'agents')),
        get(ref(db, 'leads')),
        get(child(ref(db), 'settings/email')),
      ]);

      const nextAdmins: AdminUserRow[] = [];
      if (adminsSnap.exists()) {
        adminsSnap.forEach((snap) => {
          const val = snap.val() as Omit<AdminUserRow, 'id'>;
          nextAdmins.push({ id: snap.key!, ...val });
        });
      }
      setAdminUsers(nextAdmins);

      const nextAgents: AgentRow[] = [];
      if (agentsSnap.exists()) {
        agentsSnap.forEach((snap) => {
          const val = snap.val() as Omit<AgentRow, 'id'>;
          nextAgents.push({ id: snap.key!, ...val });
        });
      }
      setAgents(nextAgents);

      const nextLeads: LeadRow[] = [];
      if (leadsSnap.exists()) {
        leadsSnap.forEach((snap) => {
          nextLeads.push(snap.val() as LeadRow);
        });
      }
      setLeads(nextLeads);

      if (emailSnap.exists()) {
        const emailVal = emailSnap.val() as EmailConfigSnapshot;
        setEmailConfigured(Boolean(emailVal.enabled && (emailVal.smtpHost || emailVal.fromEmail)));
      } else {
        setEmailConfigured(false);
      }
    } catch (err) {
      console.error('Failed to load SuperAdmin dashboard:', err);
      setError('Failed to load system overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!brandsLoading) {
      void loadPlatformData();
    }
  }, [brandsLoading, loadPlatformData]);

  const scopedBrands = useMemo(() => {
    if (activeBrandId === 'all') return brands;
    return brands.filter((b) => b.id === activeBrandId);
  }, [brands, activeBrandId]);

  const scopedAdmins = useMemo(() => {
    if (activeBrandId === 'all') return adminUsers;
    return adminUsers.filter((a) => a.brandId === activeBrandId);
  }, [adminUsers, activeBrandId]);

  const scopedAgents = useMemo(() => {
    if (activeBrandId === 'all') return agents;
    return agents.filter((a) => a.brandId === activeBrandId);
  }, [agents, activeBrandId]);

  const scopedLeads = useMemo(() => {
    if (activeBrandId === 'all') return leads;
    return leads.filter((l) => (l.brandId || l.data?.brandId) === activeBrandId);
  }, [leads, activeBrandId]);

  const activeAdminsCount = scopedAdmins.filter((a) => a.status === 'active').length;
  const activeAgentsCount = scopedAgents.filter((a) => a.status === 'active').length;
  const managersCount = scopedAgents.filter((a) => a.role === 'manager').length;
  const configuredCategoriesCount = useMemo(
    () => scopedBrands.filter((b) => Boolean(b.category)).length,
    [scopedBrands]
  );

  const categoryTotals = useMemo(() => {
    const counts: Record<string, number> = {};
    scopedLeads.forEach((l) => {
      const key = l.category || 'other';
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [scopedLeads]);

  const setupChecklist = [
    {
      label: 'Create Brand Workspaces',
      detail:
        brands.length > 0
          ? `${brands.length} brand${brands.length === 1 ? '' : 's'} registered`
          : 'No brands created yet',
      done: brands.length > 0,
      to: '/brands',
    },
    {
      label: 'Assign Brand Admins & Permissions',
      detail:
        adminUsers.length > 0
          ? `${adminUsers.length} admin account${adminUsers.length === 1 ? '' : 's'} configured`
          : 'Create at least one Brand Admin',
      done: adminUsers.length > 0,
      to: '/users',
    },
    {
      label: 'Configure Admin & Agent Quotas',
      detail:
        brands.length > 0 && brands.every((b) => Boolean(b.systemSettings))
          ? 'All brands have quota rules set'
          : 'Review default admin (3) & agent limits',
      done: brands.length > 0 && brands.every((b) => Boolean(b.systemSettings)),
      to: '/superadmin/system',
    },
    {
      label: 'Share Website & Meta Form Links',
      detail:
        brands.length > 0
          ? `${brands.length} brand href link workspace${brands.length === 1 ? '' : 's'} ready`
          : 'Create a brand to generate href links',
      done: brands.length > 0,
      to: '/superadmin/links',
    },
    {
      label: 'Email Notification Settings',
      detail: emailConfigured ? 'SMTP email configured' : 'Optional SMTP configuration pending',
      done: emailConfigured,
      to: '/superadmin/email',
    },
    {
      label: 'Platform Company Identity',
      detail: companySettings.companyName || 'Set portal company branding',
      done: Boolean(companySettings.companyName?.trim()),
      to: '/superadmin/company',
    },
  ];

  const isBusy = loading || brandsLoading;

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="System Admin Dashboard"
          subtitle="Manage multi-brand workspaces, admin & agent quotas, custom lead fields, and hosted href form links."
          breadcrumbs={[{ label: 'Overview' }, { label: 'System Dashboard' }]}
          secondaryActions={
            <div className="flex items-center gap-2">
              {brands.length > 0 && (
                <div className="w-48">
                  <NativeSelect
                    aria-label="Filter system dashboard by brand"
                    value={activeBrandId}
                    onChange={(e) => setActiveBrandId(e.target.value)}
                    className="h-8 text-xs"
                  >
                    <option value="all">All Brands ({brands.length})</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadPlatformData()}
                loading={isBusy}
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
            </div>
          }
          primaryAction={
            <Button size="sm" onClick={() => navigate('/brands')}>
              {brands.length === 0 ? (
                <>
                  <Plus className="h-4 w-4" />
                  Create First Brand
                </>
              ) : (
                <>
                  Manage Brands
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadPlatformData()} />
        ) : (
          <>
            {/* Platform KPI Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                title="Brands"
                value={scopedBrands.length}
                loading={isBusy}
                tone="primary"
                icon={<Layers className="h-4 w-4" />}
                description={`${scopedBrands.filter((b) => b.status === 'active').length} active workspace(s)`}
                onClick={() => navigate('/brands')}
              />
              <MetricCard
                title="Brand Admins"
                value={scopedAdmins.length}
                loading={isBusy}
                tone="info"
                icon={<Shield className="h-4 w-4" />}
                description={`${activeAdminsCount} active administrator(s)`}
                onClick={() => navigate('/users')}
              />
              <MetricCard
                title="Brand Agents"
                value={scopedAgents.length}
                loading={isBusy}
                tone="success"
                icon={<Users className="h-4 w-4" />}
                description={`${activeAgentsCount} active • ${managersCount} manager(s)`}
              />
              <MetricCard
                title="Hosted Form Links"
                value={configuredCategoriesCount}
                loading={isBusy}
                tone="default"
                icon={<Link2 className="h-4 w-4" />}
                description="Brands with live Website & Meta href forms"
                onClick={() => navigate('/superadmin/links')}
              />
            </div>

            {/* Brand Workspaces & Platform Checklist */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border pb-4">
                  <div>
                    <CardTitle>Brand Workspaces &amp; Quotas</CardTitle>
                    <CardDescription>
                      Live admin seat usage, agent capacity, lead fields, and lead volume per brand
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate('/brands')}>
                    <Plus className="h-3.5 w-3.5" />
                    Brands
                  </Button>
                </CardHeader>
                <CardContent className="p-5">
                  {isBusy ? (
                    <SkeletonLoader rows={3} variant="table" />
                  ) : scopedBrands.length === 0 ? (
                    <EmptyState
                      title="No brands configured"
                      description="Create your first brand to assign Brand Admins, quotas, and website href form links."
                      action={
                        <Button size="sm" onClick={() => navigate('/brands')}>
                          <Plus className="h-4 w-4" />
                          Create Brand
                        </Button>
                      }
                    />
                  ) : (
                    <div className="space-y-4">
                      {scopedBrands.map((brand) => {
                        const adminCount = adminUsers.filter((a) => a.brandId === brand.id).length;
                        const agentCount = agents.filter((a) => a.brandId === brand.id).length;
                        const leadCount = leads.filter(
                          (l) => (l.brandId || l.data?.brandId) === brand.id
                        ).length;

                        const enableAdminLimit =
                          brand.systemSettings?.enableAdminLimit ??
                          DEFAULT_BRAND_SYSTEM_SETTINGS.enableAdminLimit;
                        const maxAdmins =
                          brand.systemSettings?.maxAdmins ??
                          DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins;
                        const enableAgentLimit =
                          brand.systemSettings?.enableAgentLimit ??
                          DEFAULT_BRAND_SYSTEM_SETTINGS.enableAgentLimit;
                        const maxAgents =
                          brand.systemSettings?.maxAgents ??
                          DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents;

                        return (
                          <div
                            key={brand.id}
                            className="rounded-lg border border-border bg-card p-4 space-y-3"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex items-center gap-3 min-w-0">
                                <BrandLogo src={brand.logoUrl} name={brand.name} size="md" />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-semibold text-sm text-foreground truncate">
                                      {brand.name}
                                    </p>
                                    <StatusBadge status={brand.status} />
                                    {brand.category && (
                                      <Badge variant="secondary" className="text-[10px]">
                                        {getBrandCategoryLabel(brand.category)}
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-xs font-mono text-muted-foreground">
                                    {brand.code} • {leadCount} lead{leadCount === 1 ? '' : 's'}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => navigate(`/users?brandId=${brand.id}`)}
                                >
                                  <Shield className="h-3.5 w-3.5" />
                                  Admins
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => navigate(`/superadmin/system?brandId=${brand.id}`)}
                                >
                                  <Settings2 className="h-3.5 w-3.5" />
                                  Limits
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!brand.category}
                                  onClick={() => navigate(`/superadmin/industries?brandId=${brand.id}`)}
                                >
                                  <SlidersHorizontal className="h-3.5 w-3.5" />
                                  Lead Fields
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => navigate(`/superadmin/links?brandId=${brand.id}`)}
                                >
                                  <Link2 className="h-3.5 w-3.5" />
                                  Form Links
                                </Button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                              <div className="space-y-1.5 rounded-md bg-muted/40 p-2.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-muted-foreground">Admin Seats</span>
                                  <span className="font-semibold tabular-nums">
                                    {enableAdminLimit ? `${adminCount} / ${maxAdmins}` : `${adminCount} (Unlimited)`}
                                  </span>
                                </div>
                                {enableAdminLimit && (
                                  <Progress
                                    value={adminCount}
                                    max={maxAdmins}
                                    indicatorClassName={
                                      adminCount >= maxAdmins ? 'bg-warning' : 'bg-primary'
                                    }
                                  />
                                )}
                              </div>

                              <div className="space-y-1.5 rounded-md bg-muted/40 p-2.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-muted-foreground">Agent Seats</span>
                                  <span className="font-semibold tabular-nums">
                                    {enableAgentLimit ? `${agentCount} / ${maxAgents}` : `${agentCount} (Unlimited)`}
                                  </span>
                                </div>
                                {enableAgentLimit && (
                                  <Progress
                                    value={agentCount}
                                    max={maxAgents}
                                    indicatorClassName={
                                      agentCount >= maxAgents ? 'bg-warning' : 'bg-success'
                                    }
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* System Onboarding & Configuration Checklist */}
              <Card>
                <CardHeader className="border-b border-border pb-4">
                  <CardTitle>System Setup Flow</CardTitle>
                  <CardDescription>End-to-end SuperAdmin configuration checklist</CardDescription>
                </CardHeader>
                <CardContent className="p-4 space-y-2">
                  {setupChecklist.map((step, index) => (
                    <button
                      key={step.label}
                      type="button"
                      onClick={() => navigate(step.to)}
                      className="flex w-full items-start gap-3 rounded-lg border border-transparent p-2.5 text-left transition-colors hover:border-border hover:bg-muted/50"
                    >
                      {step.done ? (
                        <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">
                          {index + 1}. {step.label}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{step.detail}</p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-1" />
                    </button>
                  ))}

                  <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate('/superadmin/email')}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email Setup
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate('/superadmin/company')}
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      Company
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Brand Form Links & Lead Telemetry */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border pb-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Link2 className="h-4 w-4 text-primary" />
                      Website &amp; Meta Form Links (href)
                    </CardTitle>
                    <CardDescription>Direct public lead capture links per active brand</CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/superadmin/links')}
                  >
                    Manage Links
                  </Button>
                </CardHeader>
                <CardContent className="p-5">
                  {isBusy ? (
                    <SkeletonLoader rows={4} variant="table" />
                  ) : scopedBrands.length === 0 ? (
                    <EmptyState
                      title="No brand form links yet"
                      description="Create a brand workspace to generate Website, Meta Ads, Contact, and Careers href links."
                      action={
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate('/brands')}
                        >
                          Create Brand
                        </Button>
                      }
                    />
                  ) : (
                    <div className="divide-y divide-border">
                      {scopedBrands.slice(0, 6).map((brand) => {
                        const webHref = buildBrandFormHref(brand, 'website');
                        const metaHref = buildBrandFormHref(brand, 'meta_ads');
                        return (
                          <div
                            key={brand.id}
                            className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-[11px] font-mono">
                                  {brand.code}
                                </Badge>
                                <span className="text-sm font-medium text-foreground truncate">
                                  {brand.name}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground truncate mt-0.5">
                                {brand.category ? getBrandCategoryLabel(brand.category) : 'General'} •{' '}
                                {brand.metaFormSteps === 3 ? '3-Step' : '2-Step'} Meta Ads
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Button size="sm" variant="outline" asChild>
                                <a href={webHref} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3 w-3" />
                                  Web
                                </a>
                              </Button>
                              <Button size="sm" variant="outline" asChild>
                                <a href={metaHref} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3 w-3" />
                                  Meta
                                </a>
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="border-b border-border pb-4">
                  <CardTitle>Cross-Brand Lead Volume</CardTitle>
                  <CardDescription>
                    Read-only inquiry volume across brands (managed operationally by Brand Admins)
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5">
                  {isBusy ? (
                    <SkeletonLoader rows={4} variant="table" />
                  ) : scopedLeads.length === 0 ? (
                    <EmptyState
                      title="No lead records yet"
                      description="Incoming website leads, inquiries, and job applications captured under brands will summarize here."
                    />
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-sm">
                        <span className="font-medium text-foreground">Total Captured Leads</span>
                        <span className="font-bold tabular-nums">{scopedLeads.length}</span>
                      </div>
                      {categoryTotals.map(([category, count]) => (
                        <div
                          key={category}
                          className="flex items-center justify-between rounded-md px-3 py-1.5 text-sm border border-border/60"
                        >
                          <span className="capitalize text-foreground">
                            {category.replace(/-/g, ' ')}
                          </span>
                          <span className="font-semibold tabular-nums">{count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </PageContainer>
    </AdminLayout>
  );
}
