import {
  Briefcase,
  Building,
  Database,
  FileSearch,
  Home,
  Mail,
  MessageCircle,
  Settings,
  Shield,
  TrendingUp,
  Upload,
  User,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { ADMIN_MODULES } from './modules';
import type { AgentProfile } from '@/contexts/agent-context';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const ROUTE_TITLES: Record<string, { title: string; group?: string }> = {
  '/dashboard': { title: 'Dashboard', group: 'Overview' },
  '/performance-dashboard': { title: 'Performance Dashboard', group: 'Analytics' },
  '/team-dashboard': { title: 'Team Dashboard', group: 'Overview' },
  '/leads/website': { title: 'Website Leads', group: 'Leads' },
  '/leads/manual': { title: 'Manual Leads', group: 'Leads' },
  '/leads/contacts': { title: 'Contact Inquiries', group: 'Leads' },
  '/leads/careers': { title: 'Job Applications', group: 'Leads' },
  '/my-leads': { title: 'Self Leads', group: 'Leads' },
  '/export': { title: 'Export Leads', group: 'Leads' },
  '/import': { title: 'Import Leads', group: 'Leads' },
  '/agents': { title: 'Agent Management', group: 'Organization' },
  '/users': { title: 'Admin Users', group: 'Organization' },
  '/branches': { title: 'Branch Management', group: 'Organization' },
  '/contact-manager': { title: 'Contact Manager', group: 'Team' },
  '/user-profile': { title: 'User Profile', group: 'Account' },
  '/superadmin': { title: 'SuperAdmin Settings', group: 'Configuration' },
  '/site-stats': { title: 'Site Statistics', group: 'Configuration' },
  '/loans': { title: 'Loan Products', group: 'Configuration' },
  '/settings': { title: 'Admin Settings', group: 'Configuration' },
};

export function getNavigationGroups(params: {
  isSuperAdmin: boolean;
  currentAgent: AgentProfile | null;
  accessibleModules: string[];
}): NavGroup[] {
  const { isSuperAdmin, currentAgent, accessibleModules } = params;

  if (isSuperAdmin) {
    return [
      {
        label: 'Overview',
        items: [
          { id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: Home },
          { id: 'performance', label: 'Performance', path: '/performance-dashboard', icon: TrendingUp },
        ],
      },
      {
        label: 'Administration',
        items: [
          { id: 'superadmin', label: 'SuperAdmin Settings', path: '/superadmin', icon: Shield },
          { id: 'users', label: 'Admin Users', path: '/users', icon: Settings },
          { id: 'agents', label: 'Agents', path: '/agents', icon: Users },
          { id: 'branches', label: 'Branches', path: '/branches', icon: Building },
        ],
      },
      {
        label: 'Website & Products',
        items: [
          { id: 'site-stats', label: 'Site Statistics', path: '/site-stats', icon: Zap },
          { id: 'loans', label: 'Loan Products', path: '/loans', icon: Briefcase },
        ],
      },
      {
        label: 'Leads',
        items: [
          { id: 'leads_website', label: 'Website Leads', path: '/leads/website', icon: FileSearch },
          { id: 'leads_manual', label: 'Manual Leads', path: '/leads/manual', icon: Database },
          { id: 'import', label: 'Import & Assign', path: '/import', icon: Upload },
          { id: 'leads_contacts', label: 'Contact Inquiries', path: '/leads/contacts', icon: Mail },
          { id: 'leads_careers', label: 'Job Applications', path: '/leads/careers', icon: Briefcase },
        ],
      },
    ];
  }

  if (currentAgent?.role === 'agent') {
    return [
      {
        label: 'Workspace',
        items: [
          { id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: Home },
          { id: 'my_leads', label: 'Self Leads', path: '/my-leads', icon: Database },
        ],
      },
      {
        label: 'Support & Account',
        items: [
          { id: 'contact_manager', label: 'Contact Manager', path: '/contact-manager', icon: MessageCircle },
          { id: 'user_profile', label: 'User Profile', path: '/user-profile', icon: User },
        ],
      },
    ];
  }

  if (currentAgent?.role === 'manager') {
    return [
      {
        label: 'Overview',
        items: [
          { id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: Home },
          { id: 'team_dashboard', label: 'Team Dashboard', path: '/team-dashboard', icon: Users },
        ],
      },
      {
        label: 'Leads',
        items: [
          { id: 'leads_manual', label: 'Manual Leads', path: '/leads/manual', icon: Database },
          { id: 'import', label: 'Import & Assign', path: '/import', icon: Upload },
          { id: 'leads_website', label: 'Website Leads', path: '/leads/website', icon: FileSearch },
          { id: 'leads_contacts', label: 'Contact Inquiries', path: '/leads/contacts', icon: Mail },
          { id: 'leads_careers', label: 'Job Applications', path: '/leads/careers', icon: Briefcase },
        ],
      },
      {
        label: 'Team',
        items: [
          { id: 'agents', label: 'Agents', path: '/agents', icon: Users },
          { id: 'contact_manager', label: 'Contact Manager', path: '/contact-manager', icon: MessageCircle },
        ],
      },
    ];
  }

  // Dynamic Menu for Admins based on assigned modules
  const permitted = ADMIN_MODULES.filter(
    (module) => accessibleModules.includes(module.id) || accessibleModules.includes('*')
  ).map((module) => ({
    id: module.id,
    label: module.label,
    path: module.path,
    icon: module.icon,
  }));

  return permitted.length > 0
    ? [{ label: 'Workspace', items: permitted }]
    : [];
}
