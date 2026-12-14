import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { child, get, ref } from 'firebase/database';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  Layers,
  Mail,
  Plus,
  RefreshCw,
  Settings2,
  Shield,
  SlidersHorizontal,
  Users,
  Webhook,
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
import {
  WEBHOOK_FLOW_METADATA,
  getBrandWebhookSettings,
  getWebhookLogs,
  type WebhookDeliveryLog,
} from '@/lib/webhooks';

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
  const [webhookCountsByBrand, setWebhookCountsByBrand] = useState<Record<string, number>>({});
  const [recentLogs, setRecentLogs] = useState<Array<WebhookDeliveryLog & { brandLabel: string }>>([]);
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
      const [adminsSnap, agentsSnap, leadsSnap, emailSnap, globalLogs] = await Promise.all([
        get(ref(db, 'adminUsers')),
        get(ref(db, 'agents')),
        get(ref(db, 'leads')),
        get(child(ref(db), 'settings/email')),
        getWebhookLogs('global'),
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

      const brandHookCounts: Record<string, number> = {};
      const allLogs: Array<WebhookDeliveryLog & { brandLabel: string }> = globalLogs.map((l) => ({
        ...l,
        brandLabel: 'Global',
      }));

      await Promise.all(
        brands.map(async (brand) => {
          const [settings, brandLogs] = await Promise.all([
            getBrandWebhookSettings(brand.id),
            getWebhookLogs(brand.id),
          ]);
          const enabledCount = WEBHOOK_FLOW_METADATA.filter(
            (meta) => settings[meta.key]?.enabled && Boolean(settings[meta.key]?.webhookUrl.trim())
          ).length;
          brandHookCounts[brand.id] = enabledCount;
          brandLogs.forEach((log) => {
            allLogs.push({ ...log, brandLabel: brand.code || brand.name });
          });
        })
      );

      allLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setWebhookCountsByBrand(brandHookCounts);
      setRecentLogs(allLogs.slice(0, 8));
    } catch (err) {
      console.error('Failed to load SuperAdmin dashboard:', err);
      setError('Failed to load system overview.');
    } finally {
      setLoading(false);
    }
  }, [brands]);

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

  const scopedLogs = useMemo(() => {
    if (activeBrandId === 'all') return recentLogs;
    return recentLogs.filter((l) => l.brandId === activeBrandId);
  }, [recentLogs, activeBrandId]);

  const totalEnabledWebhooks = useMemo(
    () =>
      scopedBrands.reduce((sum, b) => sum + (webhookCountsByBrand[b.id] || 0), 0),
    [scopedBrands, webhookCountsByBrand]
  );

  const totalPossibleWebhooks = scopedBrands.length * WEBHOOK_FLOW_METADATA.length;
  const activeAdminsCount = scopedAdmins.filter((a) => a.status === 'active').length;
  const activeAgentsCount = scopedAgents.filter((a) => a.status === 'active').length;
  const managersCount = scopedAgents.filter((a) => a.role === 'manager').length;
  const failedLogsCount = scopedLogs.filter((l) => l.status === 'error').length;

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
      label: 'Connect Brand Webhooks',
      detail:
        Object.values(webhookCountsByBrand).some((c) => c > 0)
          ? `${Object.values(webhookCountsByBrand).reduce((a, b) => a + b, 0)} webhook flow(s) enabled`
          : 'Connect Website, Contacts, or Job webhooks',
      done: Object.values(webhookCountsByBrand).some((c) => c > 0),
      to: '/superadmin/webhooks',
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
          subtitle="Manage multi-brand workspaces, admin & agent quotas, webhook integrations, and platform configuration."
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
                title="Active Webhooks"
                value={
                  totalPossibleWebhooks > 0
                    ? `${totalEnabledWebhooks} / ${totalPossibleWebhooks}`
                    : '0'
                }
                loading={isBusy}
                tone={failedLogsCount > 0 ? 'warning' : 'default'}
                icon={<Webhook className="h-4 w-4" />}
                description={
                  failedLogsCount > 0
                    ? `${failedLogsCount} recent delivery failure(s)`
                    : 'Click to manage webhook endpoints'
                }
                onClick={() => navigate('/superadmin/webhooks')}
              />
            </div>

            {/* Brand Workspaces & Platform Checklist */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border pb-4">
                  <div>
                    <CardTitle>Brand Workspaces &amp; Quotas</CardTitle>
                    <CardDescription>
                      Live admin seat usage, agent capacity, active webhooks, and lead volume per brand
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
                      description="Create your first brand to assign Brand Admins, quotas, and webhooks."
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
                        const hookCount = webhookCountsByBrand[brand.id] || 0;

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
                                  onClick={() => navigate(`/superadmin/webhooks?brandId=${brand.id}`)}
                                >
                                  <Webhook className="h-3.5 w-3.5" />
                                  Webhooks ({hookCount}/{WEBHOOK_FLOW_METADATA.length})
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

            {/* Webhook Health & Lead Telemetry */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border pb-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-primary" />
                      Recent Webhook Activity
                    </CardTitle>
                    <CardDescription>Latest delivery attempts across brand endpoints</CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/superadmin/webhooks')}
                  >
                    View All
                  </Button>
                </CardHeader>
                <CardContent className="p-5">
                  {isBusy ? (
                    <SkeletonLoader rows={4} variant="table" />
                  ) : scopedLogs.length === 0 ? (
                    <EmptyState
                      title="No webhook deliveries yet"
                      description="Configure webhook URLs for your brands and send a test ping to see delivery status here."
                      action={
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate('/superadmin/webhooks')}
                        >
                          Configure Webhooks
                        </Button>
                      }
                    />
                  ) : (
                    <div className="divide-y divide-border">
                      {scopedLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-[11px] font-mono">
                                {log.brandLabel}
                              </Badge>
                              <span className="text-sm font-medium text-foreground truncate">
                                {log.event}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground truncate mt-0.5">
                              {log.message} • {new Date(log.timestamp).toLocaleString()}
                            </p>
                          </div>
                          <Badge
                            variant={log.status === 'success' ? 'success' : 'destructive'}
                            className="shrink-0 capitalize"
                          >
                            {log.status}
                            {log.statusCode ? ` (${log.statusCode})` : ''}
                          </Badge>
                        </div>
                      ))}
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
