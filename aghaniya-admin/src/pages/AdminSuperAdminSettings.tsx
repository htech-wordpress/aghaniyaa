import { useCallback, useEffect, useState } from 'react';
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
import { Building2, CreditCard, Mail, Save, Settings2 } from 'lucide-react';

interface PaymentSettings {
  razorpayKeyId: string;
  razorpayKeySecret: string;
  enabled: boolean;
}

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

interface SystemSettings {
  maxAgents: number;
  enableAgentLimit: boolean;
}

export function AdminSuperAdminSettings() {
  const { isSuperAdmin, loading: agentLoading } = useAgent();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({
    razorpayKeyId: '',
    razorpayKeySecret: '',
    enabled: false,
  });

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

  const [systemSettings, setSystemSettings] = useState<SystemSettings>({
    maxAgents: 100,
    enableAgentLimit: true,
  });

  const loadSettings = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [paymentSnap, emailSnap, companySnap, systemSnap] = await Promise.all([
        get(child(ref(db), 'settings/payment')),
        get(child(ref(db), 'settings/email')),
        get(child(ref(db), 'settings/company')),
        get(child(ref(db), 'settings/system')),
      ]);

      if (paymentSnap.exists()) setPaymentSettings(paymentSnap.val() as PaymentSettings);
      if (emailSnap.exists()) setEmailSettings(emailSnap.val() as EmailSettings);
      if (companySnap.exists()) setCompanySettings(companySnap.val() as CompanySettings);
      if (systemSnap.exists()) setSystemSettings(systemSnap.val() as SystemSettings);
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
    data: PaymentSettings | EmailSettings | CompanySettings | SystemSettings,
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

  return (
    <AdminLayout>
      <PageContainer maxWidth="lg">
        <PageHeader
          title="SuperAdmin Settings"
          subtitle="Configure global platform limits, payment gateway, SMTP email, and branding."
          breadcrumbs={[{ label: 'Configuration' }, { label: 'SuperAdmin Settings' }]}
        />

        <Tabs defaultValue="system" className="w-full space-y-4">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto">
            <TabsTrigger value="system" className="gap-2 py-2">
              <Settings2 className="h-4 w-4" />
              System
            </TabsTrigger>
            <TabsTrigger value="payment" className="gap-2 py-2">
              <CreditCard className="h-4 w-4" />
              Payment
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

          <TabsContent value="system">
            <Card>
              <CardHeader>
                <CardTitle>System Configuration</CardTitle>
                <CardDescription>Control organization-wide quotas and operational limits.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="enable-agent-limit">Enable Agent Creation Limit</Label>
                    <p className="text-xs text-muted-foreground">
                      Prevent non-SuperAdmin users from creating agents beyond the cap.
                    </p>
                  </div>
                  <Switch
                    id="enable-agent-limit"
                    checked={systemSettings.enableAgentLimit}
                    onCheckedChange={(checked) =>
                      setSystemSettings({ ...systemSettings, enableAgentLimit: checked })
                    }
                  />
                </div>

                <FormField
                  label="Maximum Number of Agents"
                  htmlFor="max-agents"
                  description="Admins will not be able to create more than this number of agents."
                  className="max-w-sm"
                >
                  <Input
                    id="max-agents"
                    type="number"
                    min={1}
                    max={10000}
                    value={systemSettings.maxAgents}
                    disabled={!systemSettings.enableAgentLimit}
                    onChange={(e) =>
                      setSystemSettings({
                        ...systemSettings,
                        maxAgents: parseInt(e.target.value, 10) || 0,
                      })
                    }
                  />
                </FormField>

                <FormActions>
                  <Button
                    loading={saving}
                    onClick={() => void saveSetting('settings/system', systemSettings, 'System')}
                  >
                    <Save className="h-4 w-4" />
                    Save System Settings
                  </Button>
                </FormActions>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payment">
            <Card>
              <CardHeader>
                <CardTitle>Payment Gateway Settings</CardTitle>
                <CardDescription>Configure Razorpay integration credentials.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="payment-enabled">Enable Payment Gateway</Label>
                    <p className="text-xs text-muted-foreground">Allow online payment collection via Razorpay.</p>
                  </div>
                  <Switch
                    id="payment-enabled"
                    checked={paymentSettings.enabled}
                    onCheckedChange={(checked) =>
                      setPaymentSettings({ ...paymentSettings, enabled: checked })
                    }
                  />
                </div>

                <FormSection title="Razorpay Credentials">
                  <FormField label="Razorpay Key ID" htmlFor="razorpay-key-id">
                    <Input
                      id="razorpay-key-id"
                      value={paymentSettings.razorpayKeyId}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, razorpayKeyId: e.target.value })
                      }
                    />
                  </FormField>
                  <FormField label="Razorpay Key Secret" htmlFor="razorpay-key-secret">
                    <Input
                      id="razorpay-key-secret"
                      type="password"
                      value={paymentSettings.razorpayKeySecret}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, razorpayKeySecret: e.target.value })
                      }
                    />
                  </FormField>
                </FormSection>

                <FormActions>
                  <Button
                    loading={saving}
                    onClick={() => void saveSetting('settings/payment', paymentSettings, 'Payment')}
                  >
                    <Save className="h-4 w-4" />
                    Save Payment Settings
                  </Button>
                </FormActions>
              </CardContent>
            </Card>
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
