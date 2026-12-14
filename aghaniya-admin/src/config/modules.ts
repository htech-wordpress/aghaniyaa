import {
  Home,
  Database,
  Briefcase,
  FileSearch,
  Mail,
  Settings,
  Users,
  Shield,
  TrendingUp,
  Upload,
  type LucideIcon,
} from 'lucide-react';

export interface AdminModule {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  description?: string;
}

export const ADMIN_MODULES: AdminModule[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: Home,
    description: 'Overview of system performance and quick stats',
  },
  {
    id: 'performance',
    label: 'Performance Dashboard',
    path: '/performance-dashboard',
    icon: TrendingUp,
    description: 'Detailed analytics and performance metrics',
  },
  {
    id: 'leads_manual',
    label: 'Leads',
    path: '/leads/manual',
    icon: Database,
    description: 'Manage manually added and imported leads',
  },
  {
    id: 'leads_website',
    label: 'Website Leads & Inquiries',
    path: '/leads/website',
    icon: FileSearch,
    description: 'Leads and contact inquiries captured from website forms',
  },
  {
    id: 'leads_import',
    label: 'Import & Assign',
    path: '/import',
    icon: Upload,
    description: 'Bulk import CSV/Excel leads and assign to agents',
  },
  {
    id: 'leads_careers',
    label: 'Job Applications',
    path: '/leads/careers',
    icon: Briefcase,
    description: 'Applications from careers page',
  },
  {
    id: 'agents',
    label: 'Agent Management',
    path: '/agents',
    icon: Users,
    description: 'Manage agents and their commissions',
  },
  {
    id: 'users',
    label: 'Admin Users',
    path: '/users',
    icon: Settings,
    description: 'Manage admin accounts and permissions',
  },
  {
    id: 'email_smtp',
    label: 'Email SMTP Configuration',
    path: '/email-settings',
    icon: Mail,
    description: 'Configure SMTP server settings for sending email to leads',
  },
  {
    id: 'superadmin',
    label: 'Super Admin Settings',
    path: '/superadmin',
    icon: Shield,
    description: 'Global system configuration',
  },
];
