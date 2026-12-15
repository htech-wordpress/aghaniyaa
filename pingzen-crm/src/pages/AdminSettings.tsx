import { useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { FormActions, FormField, FormSection, PageContainer, PageHeader } from '@/components/shared';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { getAdminProfile, setAdminProfile } from '@/lib/storage';
import { Save } from 'lucide-react';

export function AdminSettings() {
  const toast = useToast();
  const [name, setName] = useState<string>(() => getAdminProfile().name || '');
  const [email, setEmail] = useState<string>(() => getAdminProfile().email || '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminProfile({ name, email });
    toast.success('Admin settings saved');
  };

  return (
    <AdminLayout>
      <PageContainer maxWidth="lg">
        <PageHeader
          title="Admin Settings"
          subtitle="Manage local administrator profile preferences."
          breadcrumbs={[{ label: 'Configuration' }, { label: 'Admin Settings' }]}
        />

        <Card>
          <CardHeader>
            <CardTitle>Profile Preferences</CardTitle>
            <CardDescription>Stored locally in your browser session</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-6">
              <FormSection title="Administrator Identity">
                <FormField label="Display Name" htmlFor="settings-name">
                  <Input
                    id="settings-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Admin"
                  />
                </FormField>
                <FormField label="Email Address" htmlFor="settings-email">
                  <Input
                    id="settings-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@aghaniya.com"
                  />
                </FormField>
              </FormSection>

              <FormActions>
                <Button type="submit">
                  <Save className="h-4 w-4" />
                  Save Settings
                </Button>
              </FormActions>
            </form>
          </CardContent>
        </Card>
      </PageContainer>
    </AdminLayout>
  );
}
