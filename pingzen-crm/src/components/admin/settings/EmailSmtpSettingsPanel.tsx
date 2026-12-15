import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Layers, Mail, RefreshCw, Save, Send, XCircle } from 'lucide-react';
import {
  EmptyState,
  FormActions,
  FormField,
  FormSection,
  LoadingState,
} from '@/components/shared';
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
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import {
  DEFAULT_EMAIL_SMTP_SETTINGS,
  getEmailDeliveryLogsAsync,
  getEmailSmtpSettingsAsync,
  saveEmailSmtpSettingsAsync,
  testEmailSmtpConnectionAsync,
  type EmailDeliveryLog,
  type EmailSmtpSettings,
  type SmtpSecurityMode,
} from '@/lib/email';

export function EmailSmtpSettingsPanel() {
  const { currentAgent, isSuperAdmin } = useAgent();
  const { brands, activeBrandId } = useBrand();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const lockedBrandId = !isSuperAdmin ? currentAgent?.brandId || '' : '';

  const [selectedScopeBrandId, setSelectedScopeBrandId] = useState<string>(() => {
    if (lockedBrandId) return lockedBrandId;
    const qBrand = searchParams.get('brandId');
    if (qBrand) return qBrand;
    if (activeBrandId && activeBrandId !== 'all') return activeBrandId;
    return 'global';
  });

  useEffect(() => {
    if (lockedBrandId) {
      setSelectedScopeBrandId(lockedBrandId);
      return;
    }
    const qBrand = searchParams.get('brandId');
    if (qBrand && brands.some((b) => b.id === qBrand)) {
      setSelectedScopeBrandId(qBrand);
    } else if (selectedScopeBrandId === 'global' && brands.length > 0 && activeBrandId !== 'all') {
      const matched = brands.find((b) => b.id === activeBrandId);
      if (matched) setSelectedScopeBrandId(matched.id);
    }
  }, [activeBrandId, brands, lockedBrandId, searchParams, selectedScopeBrandId]);

  const effectiveBrandId = lockedBrandId || selectedScopeBrandId;
  const scopedBrand = useMemo(
    () => brands.find((b) => b.id === effectiveBrandId) || null,
    [brands, effectiveBrandId]
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testRecipient, setTestRecipient] = useState(currentAgent?.email || '');
  const [settings, setSettings] = useState<EmailSmtpSettings>({
    ...DEFAULT_EMAIL_SMTP_SETTINGS,
  });
  const [logs, setLogs] = useState<EmailDeliveryLog[]>([]);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const loadConfigAndLogs = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, recentLogs] = await Promise.all([
        getEmailSmtpSettingsAsync(effectiveBrandId),
        getEmailDeliveryLogsAsync(effectiveBrandId, 15),
      ]);
      setSettings(cfg);
      setLogs(recentLogs);
    } catch (err) {
      console.error('Error loading Email SMTP settings:', err);
      toast.error('Failed to load Email SMTP settings');
    } finally {
      setLoading(false);
    }
  }, [effectiveBrandId, toast]);

  useEffect(() => {
    void loadConfigAndLogs();
  }, [loadConfigAndLogs]);

  const validateSmtp = () => {
    const errs: Record<string, string> = {};
    if (settings.enabled) {
      if (!settings.smtpHost.trim()) errs.smtpHost = 'SMTP host is required when enabled';
      if (!settings.smtpPort.trim()) errs.smtpPort = 'SMTP port is required';
      if (!settings.fromEmail.trim()) errs.fromEmail = 'From email is required';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validateSmtp()) return;
    setSaving(true);
    try {
      const saved = await saveEmailSmtpSettingsAsync(
        settings,
        effectiveBrandId,
        currentAgent?.email || 'Admin'
      );
      setSettings(saved);
      toast.success(
        scopedBrand
          ? `Saved Email SMTP settings for ${scopedBrand.name}`
          : 'Saved Global fallback Email SMTP settings'
      );
    } catch (err) {
      console.error('Failed saving Email SMTP settings:', err);
      toast.error('Failed to save Email SMTP settings');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const result = await testEmailSmtpConnectionAsync({
        settings,
        testRecipient,
        brandId: effectiveBrandId,
      });
      if (result.ok) {
        toast.success('SMTP verification succeeded', result.message);
      } else {
        toast.error('SMTP verification failed', result.message);
      }
      const recentLogs = await getEmailDeliveryLogsAsync(effectiveBrandId, 15);
      setLogs(recentLogs);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      {isSuperAdmin && (
        <Card>
          <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Target Email SMTP Scope
              </p>
              <p className="text-xs text-muted-foreground">
                Configure Brand-specific SMTP credentials or set Global fallback SMTP defaults.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-64">
                <NativeSelect
                  value={selectedScopeBrandId}
                  onChange={(e) => setSelectedScopeBrandId(e.target.value)}
                  aria-label="Select brand for email SMTP configuration"
                >
                  <option value="global">Global Fallback SMTP</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/brands">
                  <Layers className="h-3.5 w-3.5" />
                  Brands
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <LoadingState message="Loading SMTP configuration..." />
      ) : (
        <>
          <Card>
            <CardHeader className="border-b border-border pb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-primary" />
                    Email SMTP Configuration
                  </CardTitle>
                  {scopedBrand ? (
                    <Badge variant="info">{scopedBrand.name}</Badge>
                  ) : (
                    <Badge variant="secondary">Global Fallback</Badge>
                  )}
                </div>
                <CardDescription className="mt-1">
                  Configure outbound SMTP credentials used by your team to send emails directly to leads.
                </CardDescription>
              </div>
              <Badge variant={settings.enabled ? 'success' : 'neutral'}>
                {settings.enabled ? 'Enabled' : 'Disabled'}
              </Badge>
            </CardHeader>

            <CardContent className="p-6 space-y-6">
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
                <div className="space-y-0.5 pr-4">
                  <Label htmlFor="smtp-enabled">Enable Email Sending to Leads</Label>
                  <p className="text-xs text-muted-foreground">
                    Allow authorized users in {scopedBrand ? scopedBrand.name : 'the workspace'} to send emails from lead records.
                  </p>
                </div>
                <Switch
                  id="smtp-enabled"
                  checked={settings.enabled}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({ ...prev, enabled: checked }))
                  }
                />
              </div>

              <FormSection title="SMTP Server Credentials">
                <FormField
                  label="SMTP Host"
                  htmlFor="smtp-host"
                  required={settings.enabled}
                  error={formErrors.smtpHost}
                >
                  <Input
                    id="smtp-host"
                    value={settings.smtpHost}
                    error={Boolean(formErrors.smtpHost)}
                    onChange={(e) => {
                      setSettings((prev) => ({ ...prev, smtpHost: e.target.value }));
                      if (formErrors.smtpHost) setFormErrors((p) => ({ ...p, smtpHost: '' }));
                    }}
                    placeholder="smtp.gmail.com"
                  />
                </FormField>

                <FormField
                  label="SMTP Port"
                  htmlFor="smtp-port"
                  required={settings.enabled}
                  error={formErrors.smtpPort}
                >
                  <Input
                    id="smtp-port"
                    value={settings.smtpPort}
                    error={Boolean(formErrors.smtpPort)}
                    onChange={(e) => {
                      setSettings((prev) => ({ ...prev, smtpPort: e.target.value }));
                      if (formErrors.smtpPort) setFormErrors((p) => ({ ...p, smtpPort: '' }));
                    }}
                    placeholder="587"
                  />
                </FormField>

                <FormField label="Encryption / Security" htmlFor="smtp-security">
                  <NativeSelect
                    id="smtp-security"
                    value={settings.security}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        security: e.target.value as SmtpSecurityMode,
                      }))
                    }
                  >
                    <option value="tls">STARTTLS (Port 587)</option>
                    <option value="ssl">SSL / TLS (Port 465)</option>
                    <option value="none">None / Plain (Port 25)</option>
                  </NativeSelect>
                </FormField>

                <FormField label="SMTP Username" htmlFor="smtp-user">
                  <Input
                    id="smtp-user"
                    value={settings.smtpUser}
                    onChange={(e) => setSettings((prev) => ({ ...prev, smtpUser: e.target.value }))}
                    placeholder="notifications@yourdomain.com"
                  />
                </FormField>

                <FormField label="SMTP Password / App Password" htmlFor="smtp-password">
                  <Input
                    id="smtp-password"
                    type="password"
                    value={settings.smtpPassword}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, smtpPassword: e.target.value }))
                    }
                    placeholder="••••••••••••••••"
                  />
                </FormField>

                <FormField
                  label="From Email"
                  htmlFor="from-email"
                  required={settings.enabled}
                  error={formErrors.fromEmail}
                >
                  <Input
                    id="from-email"
                    type="email"
                    value={settings.fromEmail}
                    error={Boolean(formErrors.fromEmail)}
                    onChange={(e) => {
                      setSettings((prev) => ({ ...prev, fromEmail: e.target.value }));
                      if (formErrors.fromEmail) setFormErrors((p) => ({ ...p, fromEmail: '' }));
                    }}
                    placeholder="care@brand.com"
                  />
                </FormField>

                <FormField label="From Name" htmlFor="from-name">
                  <Input
                    id="from-name"
                    value={settings.fromName}
                    onChange={(e) => setSettings((prev) => ({ ...prev, fromName: e.target.value }))}
                    placeholder={scopedBrand?.name || 'Aghaniya Team'}
                  />
                </FormField>

                <FormField label="Reply-To Email (Optional)" htmlFor="reply-to-email">
                  <Input
                    id="reply-to-email"
                    type="email"
                    value={settings.replyToEmail || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, replyToEmail: e.target.value }))
                    }
                    placeholder="support@brand.com"
                  />
                </FormField>
              </FormSection>

              <FormSection
                title="HTTPS SMTP Relay / Delivery Bridge (Optional)"
                description="Browsers cannot open raw TCP SMTP sockets directly. Provide an HTTPS relay endpoint if your backend exposes a mailer bridge; otherwise outbound lead emails are queued to RTDB Outbox."
              >
                <FormField label="SMTP Relay Endpoint URL" htmlFor="smtp-relay-url">
                  <Input
                    id="smtp-relay-url"
                    type="url"
                    value={settings.relayEndpointUrl || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, relayEndpointUrl: e.target.value }))
                    }
                    placeholder="https://api.yourdomain.com/mailer/send"
                  />
                </FormField>
                <FormField label="Relay Secret Header (Optional)" htmlFor="smtp-relay-secret">
                  <Input
                    id="smtp-relay-secret"
                    type="password"
                    value={settings.relaySecret || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, relaySecret: e.target.value }))
                    }
                    placeholder="Shared secret sent in X-Aghaniya-SMTP-Secret"
                  />
                </FormField>
              </FormSection>

              <FormActions>
                <Button variant="outline" onClick={() => void loadConfigAndLogs()} disabled={saving}>
                  <RefreshCw className="h-4 w-4" />
                  Reload
                </Button>
                <Button onClick={() => void handleSave()} loading={saving}>
                  <Save className="h-4 w-4" />
                  Save SMTP Settings
                </Button>
              </FormActions>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verify &amp; Test Outbound Email</CardTitle>
              <CardDescription>
                Validate your SMTP parameters or dispatch a test email via your configured relay endpoint.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <FormField label="Test Recipient Email" htmlFor="test-email-recipient" className="flex-1">
                  <Input
                    id="test-email-recipient"
                    type="email"
                    value={testRecipient}
                    onChange={(e) => setTestRecipient(e.target.value)}
                    placeholder="qa@yourdomain.com"
                  />
                </FormField>
                <Button
                  type="button"
                  variant="outline"
                  loading={testing}
                  onClick={() => void handleTest()}
                >
                  <Send className="h-4 w-4" />
                  Test SMTP Config
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Lead Email Activity</CardTitle>
              <CardDescription>
                Latest outbound lead emails and SMTP test attempts for{' '}
                {scopedBrand ? scopedBrand.name : 'Global scope'}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <EmptyState
                  title="No email activity recorded yet"
                  description="Sent or queued lead emails and SMTP test checks will appear here."
                />
              ) : (
                <div className="divide-y divide-border">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {log.status === 'sent' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />
                          ) : log.status === 'failed' ? (
                            <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
                          ) : (
                            <Mail className="h-3.5 w-3.5 text-info shrink-0" />
                          )}
                          <span className="font-medium text-foreground truncate">{log.subject}</span>
                          <Badge
                            variant={
                              log.status === 'sent'
                                ? 'success'
                                : log.status === 'failed'
                                  ? 'destructive'
                                  : 'info'
                            }
                            className="text-[10px] capitalize"
                          >
                            {log.status}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground truncate">
                          To: {log.to} • {log.message}
                        </p>
                      </div>
                      <span className="text-muted-foreground shrink-0">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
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
