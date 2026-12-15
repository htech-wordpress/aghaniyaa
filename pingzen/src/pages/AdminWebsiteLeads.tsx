import { LeadsPage } from '@/components/admin/LeadsPage';
import { AdminLayout } from '@/components/admin/AdminLayout';

export function AdminWebsiteLeads() {
  return (
    <AdminLayout>
      <LeadsPage category="website_and_contacts" title="Website Leads & Inquiries" />
    </AdminLayout>
  );
}
