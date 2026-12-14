import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { FormActions, FormField, PageContainer, PageHeader } from '@/components/shared';
import { Button, Card, CardContent, NativeSelect } from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import { exportLeadsToCSV, getAllLeadsAsync, getLeadsByCategoryAsync } from '@/lib/leads';
import type { LeadCategory } from '@/lib/storage';

export function AdminExportLeads() {
  const [category, setCategory] = useState<string>('all');
  const [exporting, setExporting] = useState(false);
  const { currentAgent } = useAgent();
  const { activeBrand } = useBrand();
  const scopedBrandId = activeBrand?.id || currentAgent?.brandId || '';
  const navigate = useNavigate();
  const toast = useToast();

  const handleDownload = async () => {
    setExporting(true);
    try {
      const rawLeads =
        category === 'all'
          ? (await getAllLeadsAsync()).filter(
              (l) => !String(l.data?.source || '').toLowerCase().includes('manual')
            )
          : await getLeadsByCategoryAsync(category as LeadCategory);

      const leads = scopedBrandId
        ? rawLeads.filter((l) => (l.brandId || l.data?.brandId) === scopedBrandId)
        : rawLeads;

      const csv = exportLeadsToCSV(leads);
      if (!csv) {
        toast.warning('No leads to export', 'No records matched the selected category.');
        return;
      }

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `leads_${category === 'all' ? 'website' : category}_${new Date().toISOString().split('T')[0]}.csv`;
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
          subtitle="Download website or category-specific leads in CSV format."
          breadcrumbs={[{ label: 'Leads', to: '/leads/website' }, { label: 'Export Leads' }]}
        />

        <Card>
          <CardContent className="p-6 space-y-6">
            <FormField
              label="Lead Category"
              htmlFor="export-category"
              description="Select All (Website Leads) to exclude manual entries, or choose a specific category."
              className="max-w-sm"
            >
              <NativeSelect
                id="export-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="all">All (Website Leads)</option>
                <option value="home-loan">Home Loan</option>
                <option value="personal-loan">Personal Loan</option>
                <option value="business-loan">Business Loan</option>
                <option value="education-loan">Education Loan</option>
                <option value="car-loan">Car Loan</option>
                <option value="gold-loan">Gold Loan</option>
                <option value="loan-against-property">Loan against Property</option>
                <option value="credit-card">Credit Cards</option>
                <option value="contact">Contact Form</option>
                <option value="careers">Careers</option>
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
