import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { FormActions, FormField, PageContainer, PageHeader } from '@/components/shared';
import { Button, Card, CardContent, NativeSelect } from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useBrandIndustryConfig } from '@/hooks/useBrandIndustryConfig';
import { useToast } from '@/hooks/useToast';
import { getLeadPrimaryOfferingDisplay } from '@/lib/industryConfig';
import { exportLeadsToCSV, getAllLeadsAsync } from '@/lib/leads';

export function AdminExportLeads() {
  const [category, setCategory] = useState<string>('all');
  const [exporting, setExporting] = useState(false);
  const { currentAgent } = useAgent();
  const { activeBrand } = useBrand();
  const { config, hasBrandCategory, categoryLabel, primaryTypeField } = useBrandIndustryConfig();
  const scopedBrandId = activeBrand?.id || currentAgent?.brandId || '';
  const navigate = useNavigate();
  const toast = useToast();

  const optionChoices = hasBrandCategory && primaryTypeField?.options
    ? primaryTypeField.options.filter((o) => o.isActive !== false)
    : [];

  const handleDownload = async () => {
    setExporting(true);
    try {
      const rawLeads = await getAllLeadsAsync();
      const brandScoped = scopedBrandId
        ? rawLeads.filter((l) => (l.brandId || l.data?.brandId) === scopedBrandId)
        : rawLeads;

      const leads =
        category === 'all'
          ? brandScoped
          : brandScoped.filter((l) => {
              if (category === 'contact' || category === 'careers') {
                return l.category === category;
              }
              const disp = getLeadPrimaryOfferingDisplay(l, config);
              return (
                l.category === category ||
                disp.raw.toLowerCase() === category.toLowerCase()
              );
            });

      const csv = exportLeadsToCSV(leads);
      if (!csv) {
        toast.warning('No leads to export', 'No records matched the selected filter.');
        return;
      }

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `leads_${category === 'all' ? 'all' : category}_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success(`Exported ${leads.length} leads`);
    } catch (err) {
      console.error('Export failed:', err);
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AdminLayout>
      <PageContainer maxWidth="lg">
        <PageHeader
          title="Export Leads (CSV)"
          subtitle={
            hasBrandCategory
              ? `Download ${categoryLabel} or inquiry leads in CSV format.`
              : 'Download brand leads in CSV format.'
          }
          breadcrumbs={[{ label: 'Leads', to: '/leads/website' }, { label: 'Export Leads' }]}
        />

        <Card>
          <CardContent className="p-6 space-y-6">
            <FormField
              label={primaryTypeField?.label || 'Lead Filter'}
              htmlFor="export-category"
              description={
                hasBrandCategory
                  ? `Options shown match ${categoryLabel} configuration.`
                  : 'Filter by lead type before downloading CSV.'
              }
              className="max-w-sm"
            >
              <NativeSelect
                id="export-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="all">All Brand Leads</option>
                {optionChoices.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value="contact">Contact Inquiries</option>
                <option value="careers">Job Applications</option>
              </NativeSelect>
            </FormField>

            <FormActions>
              <Button variant="outline" onClick={() => navigate('/leads/website')}>
                Back to Leads
              </Button>
              <Button onClick={() => void handleDownload()} loading={exporting}>
                <Download className="h-4 w-4" />
                Download CSV
              </Button>
            </FormActions>
          </CardContent>
        </Card>
      </PageContainer>
    </AdminLayout>
  );
}
