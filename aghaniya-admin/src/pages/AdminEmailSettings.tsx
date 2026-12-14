import { AdminLayout } from '@/components/admin/AdminLayout';
import { EmailSmtpSettingsPanel } from '@/components/admin/settings/EmailSmtpSettingsPanel';
import { AccessDeniedState, PageContainer, PageHeader } from '@/components/shared';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';

export function AdminEmailSettings() {
  const { currentAgent, isSuperAdmin, accessibleModules, loading } = useAgent();
  const { activeBrand } = useBrand();

  const canConfigureEmail = isSuperAdmin || accessibleModules.includes('email_smtp');

  if (!loading && !canConfigureEmail) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState description="You do not have the Email SMTP Configuration permission assigned to access this page." />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer maxWidth="lg">
        <PageHeader
          title="Email SMTP Configuration"
          subtitle={`Configure SMTP credentials and outbound email settings for sending emails to ${activeBrand?.name || currentAgent?.brandName || 'brand'} leads.`}
          breadcrumbs={[{ label: 'Configuration' }, { label: 'Email SMTP Settings' }]}
        />
        <EmailSmtpSettingsPanel />
      </PageContainer>
    </AdminLayout>
  );
}
