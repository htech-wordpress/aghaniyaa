import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  Briefcase,
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Layers,
  Mail,
  RefreshCw,
  Save,
  Send,
  Webhook,
} from 'lucide-react';
import { FormActions, FormField } from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
  Switch,
} from '@/components/ui';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import {
  WEBHOOK_FLOW_METADATA,
  buildCorporateWebhookEnvSnippet,
  defaultWebhookSettings,
  getWebhookLogs,
  getWebhookSettings,
  saveWebhookSettings,
  sendWebhookRequest,
  type WebhookDeliveryLog,
  type WebhookFlowConfig,
  type WebhookFlowKey,
  type WebhookSettings,
} from '@/lib/webhooks';

const FLOW_ICONS: Record<WebhookFlowKey, typeof Globe> = {
  website: Globe,
  job_application: Briefcase,
  contacts: Mail,
};

function generateSecretToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return (
    'whsec_' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function WebhookSettingsTab() {
  const toast = useToast();
  const { brands, activeBrandId } = useBrand();
  const [searchParams] = useSearchParams();

  const initialBrand = searchParams.get('brandId') || (activeBrandId !== 'all' ? activeBrandId : '') || '';
  const [selectedBrandId, setSelectedBrandId] = useState<string>(initialBrand || 'global');

  useEffect(() => {
    const queryBrand = searchParams.get('brandId');
    if (queryBrand) {
      setSelectedBrandId(queryBrand);
    } else if (brands.length > 0 && selectedBrandId === 'global') {
      const preferred =
        activeBrandId !== 'all' && brands.some((b) => b.id === activeBrandId)
          ? activeBrandId
          : brands[0].id;
      setSelectedBrandId(preferred);
    }
  }, [searchParams, brands, activeBrandId, selectedBrandId]);

  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  const [settings, setSettings] = useState<WebhookSettings>(defaultWebhookSettings);
  const [logs, setLogs] = useState<WebhookDeliveryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingFlow, setTestingFlow] = useState<WebhookFlowKey | null>(null);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [openSchemas, setOpenSchemas] = useState<Record<string, boolean>>({});
  const [copiedEnv, setCopiedEnv] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedSettings, loadedLogs] = await Promise.all([
        getWebhookSettings(selectedBrandId),
        getWebhookLogs(selectedBrandId),
      ]);
      setSettings(loadedSettings);
      setLogs(loadedLogs);
    } catch (err) {
      console.error('Failed to load webhook configuration:', err);
      toast.error('Failed to load webhook settings');
    } finally {
      setLoading(false);
    }
  }, [selectedBrandId, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeCount = useMemo(
    () =>
      Object.values(settings).filter((cfg) => cfg.enabled && Boolean(cfg.webhookUrl.trim()))
        .length,
    [settings]
  );

  const updateFlowField = <K extends keyof WebhookFlowConfig>(
    flow: WebhookFlowKey,
    field: K,
    value: WebhookFlowConfig[K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      [flow]: {
        ...prev[flow],
        [field]: value,
      },
    }));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await saveWebhookSettings(settings, selectedBrandId);
      toast.success(
        selectedBrand ? `Saved webhooks for ${selectedBrand.name}` : 'Global webhook settings saved',
        `${activeCount} of 5 webhook flows active.`
      );
    } catch (err) {
      console.error('Error saving webhooks:', err);
      toast.error('Failed to save webhook settings');
    } finally {
      setSaving(false);
    }
  };

  const brandContext = useMemo(
    () =>
      selectedBrand
        ? {
            brandId: selectedBrand.id,
            brandName: selectedBrand.name,
            brandCode: selectedBrand.code,
          }
        : undefined,
    [selectedBrand]
  );

  const handleTestFlow = async (flow: WebhookFlowKey) => {
    const cfg = settings[flow];
    const meta = WEBHOOK_FLOW_METADATA.find((m) => m.key === flow);
    if (!cfg.webhookUrl.trim()) {
      toast.warning('Webhook URL missing', 'Enter a webhook endpoint URL before sending a test ping.');
      return;
    }

    setTestingFlow(flow);
    try {
      const log = await sendWebhookRequest(
        flow,
        cfg,
        `${flow}.test`,
        meta?.samplePayload.data || { ping: true },
        brandContext
      );

      const nextSettings: WebhookSettings = {
        ...settings,
        [flow]: {
          ...cfg,
          lastTestedAt: log.timestamp,
          lastStatus: log.status,
          ...(log.statusCode !== undefined ? { lastStatusCode: log.statusCode } : {}),
          lastMessage: log.message,
        },
      };
      setSettings(nextSettings);
      await saveWebhookSettings(nextSettings, selectedBrandId);
      setLogs(await getWebhookLogs(selectedBrandId));

      if (log.status === 'success') {
        toast.success(`${meta?.title || flow} connected`, log.message);
      } else {
        toast.error(`${meta?.title || flow} test failed`, log.message);
      }
    } finally {
      setTestingFlow(null);
    }
  };

  const handleCopyEnv = async () => {
    const snippet = buildCorporateWebhookEnvSnippet(settings, selectedBrand);
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedEnv(true);
      toast.success(
        selectedBrand
          ? `Copied .env config for ${selectedBrand.name}`
          : 'Copied corporate .env webhook config'
      );
      setTimeout(() => setCopiedEnv(false), 2000);
    } catch {
      toast.error('Clipboard access unavailable');
    }
  };

  return (
    <div className="space-y-6">
      {/* Brand Selector & Summary Card */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Webhook className="h-5 w-5 text-primary" />
              Per-Brand Corporate Webhooks
            </CardTitle>
            <CardDescription>
              Select a brand to configure isolated webhooks for Website Leads, Job Applications, Branches, Site Statistics, and Contacts.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={activeCount > 0 ? 'success' : 'neutral'}>
              {activeCount} / 5 Connected
            </Badge>
            <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyEnv()}>
              {copiedEnv ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              Copy Corporate .env
            </Button>
            <Button type="button" size="sm" loading={saving} onClick={() => void handleSaveAll()}>
              <Save className="h-4 w-4" />
              Save All Webhooks
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between rounded-lg border border-border bg-muted/30 p-4">
            <FormField
              label="Target Brand"
              htmlFor="webhook-brand-select"
              description="Webhooks and delivery logs below apply to this brand workspace."
              className="w-full sm:max-w-md"
            >
              <NativeSelect
                id="webhook-brand-select"
                value={selectedBrandId}
                onChange={(e) => setSelectedBrandId(e.target.value)}
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code}) — {b.status}
                  </option>
                ))}
                <option value="global">Global / Legacy Default</option>
              </NativeSelect>
            </FormField>

            <Button variant="outline" size="sm" asChild>
              <Link to="/brands">
                <Layers className="h-4 w-4" />
                Manage Brands
              </Link>
            </Button>
          </div>

          {brands.length === 0 && (
            <div className="rounded-lg border border-warning/30 bg-warning-subtle/40 px-4 py-3 text-xs text-foreground">
              No brands created yet. You are currently editing the Global fallback webhooks.{' '}
              <Link to="/brands" className="font-semibold text-primary underline">
                Create your first brand
              </Link>{' '}
              to configure per-brand webhooks and admins.
            </div>
          )}
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Loading webhook configuration...
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-4">
            {WEBHOOK_FLOW_METADATA.map((meta) => {
              const cfg = settings[meta.key];
              const Icon = FLOW_ICONS[meta.key];
              const isSecretVisible = Boolean(revealedSecrets[meta.key]);
              const isSchemaOpen = Boolean(openSchemas[meta.key]);
              const isConnected = cfg.enabled && Boolean(cfg.webhookUrl.trim());

              return (
                <Card key={meta.key} className={isConnected ? 'border-primary/30' : undefined}>
                  <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-border pb-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-base">{meta.title}</CardTitle>
                          <Badge variant="outline" className="text-[11px]">
                            {meta.directionLabel}
                          </Badge>
                          {selectedBrand && (
                            <Badge variant="info" className="text-[11px]">
                              {selectedBrand.code}
                            </Badge>
                          )}
                          {cfg.enabled ? (
                            cfg.webhookUrl.trim() ? (
                              <Badge variant="success">Connected</Badge>
                            ) : (
                              <Badge variant="warning">URL Required</Badge>
                            )
                          ) : (
                            <Badge variant="neutral">Disabled</Badge>
                          )}
                          {cfg.lastStatus === 'error' && (
                            <Badge variant="destructive">Last Test Failed</Badge>
                          )}
                        </div>
                        <CardDescription>{meta.description}</CardDescription>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 self-end sm:self-center">
                      <Label htmlFor={`switch-${meta.key}`} className="text-xs font-medium text-muted-foreground">
                        {cfg.enabled ? 'Enabled' : 'Disabled'}
                      </Label>
                      <Switch
                        id={`switch-${meta.key}`}
                        checked={cfg.enabled}
                        onCheckedChange={(checked) => updateFlowField(meta.key, 'enabled', checked)}
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="p-5 space-y-4">
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                      <FormField
                        label="Webhook Endpoint URL (Admin Events & Test)"
                        htmlFor={`url-${meta.key}`}
                        description={`Receives JSON events (${meta.events.join(', ')})`}
                        className="lg:col-span-6"
                      >
                        <Input
                          id={`url-${meta.key}`}
                          type="url"
                          value={cfg.webhookUrl}
                          onChange={(e) => updateFlowField(meta.key, 'webhookUrl', e.target.value)}
                          placeholder="https://your-api.example.com/webhooks/..."
                        />
                      </FormField>

                      <FormField
                        label={`Corporate Site Endpoint (${meta.envVarName})`}
                        htmlFor={`corp-url-${meta.key}`}
                        description="Optional override for corporate site; uses main URL if blank"
                        className="lg:col-span-4"
                      >
                        <Input
                          id={`corp-url-${meta.key}`}
                          type="url"
                          value={cfg.corporateEndpointUrl}
                          onChange={(e) =>
                            updateFlowField(meta.key, 'corporateEndpointUrl', e.target.value)
                          }
                          placeholder={cfg.webhookUrl || 'https://your-api.example.com/public/...'}
                        />
                      </FormField>

                      <FormField label="Method" htmlFor={`method-${meta.key}`} className="lg:col-span-2">
                        <NativeSelect
                          id={`method-${meta.key}`}
                          value={cfg.method}
                          onChange={(e) =>
                            updateFlowField(meta.key, 'method', e.target.value as 'POST' | 'PUT')
                          }
                        >
                          <option value="POST">POST</option>
                          <option value="PUT">PUT</option>
                        </NativeSelect>
                      </FormField>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-end">
                      <FormField
                        label="Signing Secret (X-Webhook-Secret Header)"
                        htmlFor={`secret-${meta.key}`}
                        className="lg:col-span-6"
                      >
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Input
                              id={`secret-${meta.key}`}
                              type={isSecretVisible ? 'text' : 'password'}
                              value={cfg.secret}
                              onChange={(e) => updateFlowField(meta.key, 'secret', e.target.value)}
                              placeholder="whsec_..."
                              className="pr-9"
                            />
                            <button
                              type="button"
                              aria-label={isSecretVisible ? 'Hide secret' : 'Reveal secret'}
                              onClick={() =>
                                setRevealedSecrets((prev) => ({
                                  ...prev,
                                  [meta.key]: !prev[meta.key],
                                }))
                              }
                              className="absolute inset-y-0 right-2.5 flex items-center text-muted-foreground hover:text-foreground"
                            >
                              {isSecretVisible ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => updateFlowField(meta.key, 'secret', generateSecretToken())}
                          >
                            <KeyRound className="h-4 w-4" />
                            Generate
                          </Button>
                        </div>
                      </FormField>

                      <div className="lg:col-span-6 flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setOpenSchemas((prev) => ({
                              ...prev,
                              [meta.key]: !prev[meta.key],
                            }))
                          }
                        >
                          <Code2 className="h-4 w-4" />
                          {isSchemaOpen ? 'Hide Schema' : 'Sample Payload'}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={testingFlow === meta.key}
                          disabled={!cfg.webhookUrl.trim()}
                          onClick={() => void handleTestFlow(meta.key)}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Send Test Ping
                        </Button>
                      </div>
                    </div>

                    {cfg.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last delivery: {new Date(cfg.lastTestedAt).toLocaleString()} —{' '}
                        <span
                          className={
                            cfg.lastStatus === 'success'
                              ? 'font-medium text-success'
                              : 'font-medium text-destructive'
                          }
                        >
                          {cfg.lastMessage || cfg.lastStatus}
                        </span>
                      </p>
                    )}

                    {isSchemaOpen && (
                      <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 p-3 text-xs text-foreground">
                        {JSON.stringify(
                          {
                            ...meta.samplePayload,
                            ...(selectedBrand ? { brandId: selectedBrand.id, brandCode: selectedBrand.code } : {}),
                          },
                          null,
                          2
                        )}
                      </pre>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardContent className="p-4">
              <FormActions className="border-t-0 pt-0">
                <Button type="button" loading={saving} onClick={() => void handleSaveAll()}>
                  <Save className="h-4 w-4" />
                  Save {selectedBrand ? `${selectedBrand.name} ` : ''}Webhooks
                </Button>
              </FormActions>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4 text-primary" />
                  Recent Webhook Deliveries
                </CardTitle>
                <CardDescription>
                  Last 25 webhook requests for {selectedBrand ? selectedBrand.name : 'Global / Default'}.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void getWebhookLogs(selectedBrandId).then(setLogs)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </Button>
            </CardHeader>
            <CardContent className="p-4">
              {logs.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-6">
                  No webhook deliveries recorded yet for this scope. Send a test ping above to verify an endpoint.
                </p>
              ) : (
                <div className="space-y-2">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-border bg-muted/20 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <Badge variant={log.status === 'success' ? 'success' : 'destructive'}>
                          {log.status === 'success' ? 'OK' : 'Failed'}
                        </Badge>
                        <Badge variant="outline">{log.flow}</Badge>
                        <span className="font-mono font-medium text-foreground">{log.event}</span>
                        <span className="truncate text-muted-foreground max-w-xs">{log.targetUrl}</span>
                      </div>
                      <div className="flex items-center gap-3 text-muted-foreground shrink-0">
                        <span>{log.message}</span>
                        <span className="tabular-nums">{log.durationMs}ms</span>
                        <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
