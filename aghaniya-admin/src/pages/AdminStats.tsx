import { useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  EmptyState,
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
  IconButton,
  Input,
} from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { getCompanyStats, updateCompanyStats, type CompanyStats, defaultStats, type Address } from '@/lib/stats';
import { BarChart3, MapPin, Plus, Save, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

export function AdminStats() {
  const toast = useToast();
  const [stats, setStats] = useState<CompanyStats>(defaultStats);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCompanyStats();
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
      toast.error('Failed to load website statistics');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateCompanyStats(stats);
      toast.success('Website statistics updated');
    } catch (error) {
      console.error('Failed to save stats:', error);
      toast.error('Failed to save website statistics');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setStats((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddAddress = () => {
    setStats((prev) => ({
      ...prev,
      addresses: [...(prev.addresses || []), { id: uuidv4(), label: '', value: '', mapLink: '', phone: '' }],
    }));
  };

  const handleRemoveAddress = (id: string) => {
    setStats((prev) => ({
      ...prev,
      addresses: (prev.addresses || []).filter((a) => a.id !== id),
    }));
  };

  const handleAddressChange = (id: string, field: keyof Address, value: string) => {
    setStats((prev) => ({
      ...prev,
      addresses: (prev.addresses || []).map((a) => (a.id === id ? { ...a, [field]: value } : a)),
    }));
  };

  if (loading) {
    return (
      <AdminLayout>
        <PageContainer>
          <LoadingState message="Loading website statistics..." />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer maxWidth="lg">
        <PageHeader
          title="Website Statistics"
          subtitle="Manage key metrics and office addresses displayed on the public website."
          breadcrumbs={[{ label: 'Configuration' }, { label: 'Site Statistics' }]}
        />

        <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                Key Metrics
              </CardTitle>
              <CardDescription>Displayed on the public home and about pages</CardDescription>
            </CardHeader>
            <CardContent>
              <FormSection title="Headline Counters">
                <FormField
                  label="Years of Experience"
                  htmlFor="experience"
                  description='Displayed as "Years of Experience"'
                >
                  <Input
                    id="experience"
                    name="experience"
                    value={stats.experience}
                    onChange={handleChange}
                    placeholder="e.g. 10+"
                  />
                </FormField>

                <FormField
                  label="Partner Institutions"
                  htmlFor="partners"
                  description='Displayed as "Financial Institution Partners"'
                >
                  <Input
                    id="partners"
                    name="partners"
                    value={stats.partners}
                    onChange={handleChange}
                    placeholder="e.g. 10+"
                  />
                </FormField>

                <FormField
                  label="Cities Covered"
                  htmlFor="cities"
                  description='Displayed as "Cities Through A Wide Branch Network"'
                >
                  <Input
                    id="cities"
                    name="cities"
                    value={stats.cities}
                    onChange={handleChange}
                    placeholder="e.g. 10+"
                  />
                </FormField>

                <FormField
                  label="Loans Disbursed"
                  htmlFor="loansDisbursed"
                  description='Displayed as "In Loans Disbursed"'
                >
                  <Input
                    id="loansDisbursed"
                    name="loansDisbursed"
                    value={stats.loansDisbursed}
                    onChange={handleChange}
                    placeholder="e.g. ₹100 Cr+"
                  />
                </FormField>
              </FormSection>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  Office Addresses
                </CardTitle>
                <CardDescription>Locations shown in website contact and footer sections</CardDescription>
              </div>
              <Button type="button" onClick={handleAddAddress} variant="outline" size="sm">
                <Plus className="h-4 w-4" />
                Add Address
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {!stats.addresses || stats.addresses.length === 0 ? (
                <EmptyState
                  title="No addresses added"
                  description="Add at least one office address to display on the website."
                />
              ) : (
                stats.addresses.map((address, index) => (
                  <div
                    key={address.id || index}
                    className="relative rounded-lg border border-border bg-muted/20 p-4 pr-12"
                  >
                    <IconButton
                      type="button"
                      aria-label={`Remove address ${address.label || index + 1}`}
                      size="sm"
                      className="absolute right-3 top-3 text-destructive hover:bg-destructive/10"
                      onClick={() => handleRemoveAddress(address.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconButton>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField label="Label">
                        <Input
                          value={address.label}
                          onChange={(e) => handleAddressChange(address.id, 'label', e.target.value)}
                          placeholder="e.g. Head Office"
                        />
                      </FormField>
                      <FormField label="Address">
                        <Input
                          value={address.value}
                          onChange={(e) => handleAddressChange(address.id, 'value', e.target.value)}
                          placeholder="Full address string"
                        />
                      </FormField>
                      <FormField label="Map Link (Optional)">
                        <Input
                          value={address.mapLink || ''}
                          onChange={(e) => handleAddressChange(address.id, 'mapLink', e.target.value)}
                          placeholder="Google Maps URL"
                        />
                      </FormField>
                      <FormField label="Phone (Optional)">
                        <Input
                          value={address.phone || ''}
                          onChange={(e) => handleAddressChange(address.id, 'phone', e.target.value)}
                          placeholder="+91..."
                        />
                      </FormField>
                    </div>
                  </div>
                ))
              )}

              <FormActions>
                <Button type="submit" loading={saving}>
                  <Save className="h-4 w-4" />
                  Save Changes
                </Button>
              </FormActions>
            </CardContent>
          </Card>
        </form>
      </PageContainer>
    </AdminLayout>
  );
}
