import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  FormActions,
  FormField,
  FormSection,
  LoadingState,
  PageContainer,
  PageHeader,
} from '@/components/shared';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useToast } from '@/hooks/useToast';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, get, set, child } from 'firebase/database';
import { Building2, Mail, Save, Settings2, Webhook } from 'lucide-react';
import { SystemSettingsTab } from '@/components/admin/settings/SystemSettingsTab';
import { WebhookSettingsTab } from '@/components/admin/webhooks/WebhookSettingsTab';

interface EmailSettings {
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPassword: string;
  fromEmail: string;
  fromName: string;
  enabled: boolean;
}

interface CompanySettings {
  companyName: string;
  companyLogo: string;
  companyEmail: string;
  companyPhone: string;
  companyAddress: string;
  website: string;
}

export type SuperAdminSection = 'system' | 'webhooks' | 'email' | 'company';

const SECTION_META: Record<SuperAdminSection, { title: string; subtitle: string; breadcrumb: string }> = {
  system: {
    title: 'System Settings',
    subtitle: 'Configure agent creation quotas and operational limits separately for each brand.',
    breadcrumb: 'System',
  },
  webhooks: {
    title: 'Webhooks Configuration',
    subtitle: 'Connect brand-scoped webhooks for Website Leads, Job Applications, Branches, Site Statistics, and Contacts.',
    breadcrumb: 'Webhooks',
  },
  email: {
    title: 'Email Configuration',
    subtitle: 'Configure SMTP server credentials and sender identity for automated emails.',
    breadcrumb: 'Email',
  },
  company: {
    title: 'Company Information',
    subtitle: 'Manage corporate portal branding, fallback identity, logo, and default contact metadata.',
    breadcrumb: 'Company',
  },
};

export function AdminSuperAdminSettings({ section }: { section?: SuperAdminSection }) {
  const { isSuperAdmin, loading: agentLoading } = useAgent();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const initialTab = section || searchParams.get('tab') || 'system';
  const [activeTab, setActiveTab] = useState(
    ['system', 'webhooks', 'email', 'company'].includes(initialTab)
      ? initialTab
      : 'system'
  );

  useEffect(() => {
    if (section) {
      setActiveTab(section);
      return;
    }
    const qTab = searchParams.get('tab');
    if (qTab && ['system', 'webhooks', 'email', 'company'].includes(qTab)) {
      setActiveTab(qTab);
    }
  }, [section, searchParams]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [emailSettings, setEmailSettings] = useState<EmailSettings>({
    smtpHost: '',
    smtpPort: '587',
    smtpUser: '',
    smtpPassword: '',
    fromEmail: '',
    fromName: '',
    enabled: false,
  });

  const [companySettings, setCompanySettings] = useState<CompanySettings>({
    companyName: 'Aghaniya',
    companyLogo: '',
    companyEmail: '',
    companyPhone: '',
    companyAddress: '',
    website: '',
  });

  const loadSettings = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [emailSnap, companySnap] = await Promise.all([
        get(child(ref(db), 'settings/email')),
        get(child(ref(db), 'settings/company')),
      ]);

      if (emailSnap.exists()) setEmailSettings(emailSnap.val() as EmailSettings);
      if (companySnap.exists()) setCompanySettings(companySnap.val() as CompanySettings);
    } catch (error) {
      console.error('Error loading settings:', error);
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (isSuperAdmin) {
      void loadSettings();
    } else if (!agentLoading) {
      setLoading(false);
    }
  }, [isSuperAdmin, agentLoading, loadSettings]);

  const saveSetting = async (
    path: string,
    data: EmailSettings | CompanySettings,
    name: string
  ) => {
    const db = getDatabaseInstance();
    if (!db) return;
    setSaving(true);
    try {
      await set(child(ref(db), path), data);
      toast.success(`${name} settings saved`);
    } catch (error) {
      console.error(`Error saving ${name} settings:`, error);
      toast.error(`Failed to save ${name} settings`);
    } finally {
      setSaving(false);
    }
  };

  if (agentLoading || loading) {
    return (
      <AdminLayout>
        <PageContainer>
          <LoadingState message="Loading SuperAdmin configuration..." />
        </PageContainer>
      </AdminLayout>
    );
  }

  if (!isSuperAdmin) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState description="You must be a SuperAdmin to configure global system settings." />
        </PageContainer>
      </AdminLayout>
    );
  }

  const currentSectionMeta = section ? SECTION_META[section] : null;

  return (
    <AdminLayout>
      <PageContainer maxWidth="lg">
        <PageHeader
          title={currentSectionMeta ? currentSectionMeta.title : 'SuperAdmin Settings'}
          subtitle={
            currentSectionMeta
              ? currentSectionMeta.subtitle
              : 'Configure global platform limits, SMTP email, branding, and corporate site webhooks.'
          }
          breadcrumbs={[
            { label: 'Configuration' },
            { label: currentSectionMeta ? currentSectionMeta.breadcrumb : 'SuperAdmin Settings' },
          ]}
        />

        <Tabs
          value={section || activeTab}
          onValueChange={(val) => {
            if (section) return;
            setActiveTab(val);
            const next = new URLSearchParams(searchParams);
            next.set('tab', val);
            setSearchParams(next, { replace: true });
          }}
          className="w-full space-y-4"
        >
          {!section && (
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto">
              <TabsTrigger value="system" className="gap-2 py-2">
                <Settings2 className="h-4 w-4" />
                System
              </TabsTrigger>
              <TabsTrigger value="webhooks" className="gap-2 py-2">
                <Webhook className="h-4 w-4" />
                Webhooks
              </TabsTrigger>
              <TabsTrigger value="email" className="gap-2 py-2">
                <Mail className="h-4 w-4" />
                Email
              </TabsTrigger>
              <TabsTrigger value="company" className="gap-2 py-2">
                <Building2 className="h-4 w-4" />
                Company
              </TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="webhooks">
            <WebhookSettingsTab />
          </TabsContent>

          <TabsContent value="system">
            <SystemSettingsTab />
          </TabsContent>

          <TabsContent value="email">
            <Card>
              <CardHeader>
                <CardTitle>Email Configuration</CardTitle>
                <CardDescription>Configure SMTP server details for outbound notifications.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="email-enabled">Enable Email Notifications</Label>
                    <p className="text-xs text-muted-foreground">Send automated transactional email alerts.</p>
                  </div>
                  <Switch
                    id="email-enabled"
                    checked={emailSettings.enabled}
                    onCheckedChange={(checked) =>
                      setEmailSettings({ ...emailSettings, enabled: checked })
                    }
                  />
                </div>

                <FormSection title="SMTP Server">
                  <FormField label="SMTP Host" htmlFor="smtp-host">
                    <Input
                      id="smtp-host"
                      value={emailSettings.smtpHost}
                      onChange={(e) => setEmailSettings({ ...emailSettings, smtpHost: e.target.value })}
                    />
                  </FormField>
                  <FormField label="SMTP Port" htmlFor="smtp-port">
                    <Input
                      id="smtp-port"
                      value={emailSettings.smtpPort}
                      onChange={(e) => setEmailSettings({ ...emailSettings, smtpPort: e.target.value })}
                    />
                  </FormField>
                  <FormField label="SMTP Username" htmlFor="smtp-user">
                    <Input
                      id="smtp-user"
                      value={emailSettings.smtpUser}
                      onChange={(e) => setEmailSettings({ ...emailSettings, smtpUser: e.target.value })}
                    />
                  </FormField>
                  <FormField label="SMTP Password" htmlFor="smtp-password">
                    <Input
                      id="smtp-password"
                      type="password"
                      value={emailSettings.smtpPassword}
                      onChange={(e) => setEmailSettings({ ...emailSettings, smtpPassword: e.target.value })}
                    />
                  </FormField>
                  <FormField label="From Email" htmlFor="from-email">
                    <Input
                      id="from-email"
                      type="email"
                      value={emailSettings.fromEmail}
                      onChange={(e) => setEmailSettings({ ...emailSettings, fromEmail: e.target.value })}
                    />
                  </FormField>
                  <FormField label="From Name" htmlFor="from-name">
                    <Input
                      id="from-name"
                      value={emailSettings.fromName}
                      onChange={(e) => setEmailSettings({ ...emailSettings, fromName: e.target.value })}
                    />
                  </FormField>
                </FormSection>

                <FormActions>
                  <Button
                    loading={saving}
                    onClick={() => void saveSetting('settings/email', emailSettings, 'Email')}
                  >
                    <Save className="h-4 w-4" />
                    Save Email Settings
                  </Button>
                </FormActions>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="company">
            <Card>
              <CardHeader>
                <CardTitle>Company Information</CardTitle>
                <CardDescription>Configure company identity and portal branding.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <FormSection title="Brand & Contact">
                  <FormField label="Company Name" htmlFor="company-name">
                    <Input
                      id="company-name"
                      value={companySettings.companyName}
                      onChange={(e) =>
                        setCompanySettings({ ...companySettings, companyName: e.target.value })
                      }
                    />
                  </FormField>
                  <FormField label="Company Logo URL" htmlFor="company-logo">
                    <Input
                      id="company-logo"
                      value={companySettings.companyLogo}
                      onChange={(e) =>
                        setCompanySettings({ ...companySettings, companyLogo: e.target.value })
                      }
                    />
                  </FormField>
                  <FormField label="Contact Email" htmlFor="company-email">
                    <Input
                      id="company-email"
                      type="email"
                      value={companySettings.companyEmail}
                      onChange={(e) =>
                        setCompanySettings({ ...companySettings, companyEmail: e.target.value })
                      }
                    />
                  </FormField>
                  <FormField label="Contact Phone" htmlFor="company-phone">
                    <Input
                      id="company-phone"
                      type="tel"
                      value={companySettings.companyPhone}
                      onChange={(e) =>
                        setCompanySettings({ ...companySettings, companyPhone: e.target.value })
                      }
                    />
                  </FormField>
                  <FormField label="Website" htmlFor="company-website">
                    <Input
                      id="company-website"
                      type="url"
                      value={companySettings.website}
                      onChange={(e) =>
                        setCompanySettings({ ...companySettings, website: e.target.value })
                      }
                    />
                  </FormField>
                  <FormField label="Address" htmlFor="company-address" className="sm:col-span-2">
                    <Textarea
                      id="company-address"
                      rows={3}
                      value={companySettings.companyAddress}
                      onChange={(e) =>
                        setCompanySettings({ ...companySettings, companyAddress: e.target.value })
                      }
                    />
                  </FormField>
                </FormSection>

                <FormActions>
                  <Button
                    loading={saving}
                    onClick={() => void saveSetting('settings/company', companySettings, 'Company')}
                  >
                    <Save className="h-4 w-4" />
                    Save Company Settings
                  </Button>
                </FormActions>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </PageContainer>
    </AdminLayout>
  );
}
