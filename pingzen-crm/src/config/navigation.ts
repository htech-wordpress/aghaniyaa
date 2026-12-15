import {
  Briefcase,
  Building2,
  Database,
  FileSearch,
  Home,
  Layers,
  Link2,
  Mail,
  MessageCircle,
  Settings,
  Settings2,
  SlidersHorizontal,
  Upload,
  User,
  Users,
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
  '/leads/website': { title: 'Website Leads & Inquiries', group: 'Leads' },
  '/leads/manual': { title: 'Leads', group: 'Leads' },
  '/leads/careers': { title: 'Job Applications', group: 'Leads' },
  '/my-leads': { title: 'Leads', group: 'Workspace' },
  '/export': { title: 'Export Leads', group: 'Leads' },
  '/import': { title: 'Import Leads', group: 'Leads' },
  '/agents': { title: 'Agent Management', group: 'Organization' },
  '/brands': { title: 'Brand Management', group: 'Administration' },
  '/users': { title: 'Admin Users', group: 'Organization' },
  '/contact-manager': { title: 'Contact Manager', group: 'Team' },
  '/user-profile': { title: 'User Profile', group: 'Account' },
  '/superadmin': { title: 'SuperAdmin Settings', group: 'Configuration' },
  '/superadmin/system': { title: 'System Settings', group: 'Configuration' },
  '/superadmin/links': { title: 'Website Links (href)', group: 'Configuration' },
  '/superadmin/industries': { title: 'Lead Fields & Options', group: 'Configuration' },
  '/superadmin/email': { title: 'Email Settings', group: 'Configuration' },
  '/email-settings': { title: 'Email SMTP Configuration', group: 'Workspace' },
  '/superadmin/company': { title: 'Company Settings', group: 'Configuration' },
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
        items: [{ id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: Home }],
      },
      {
        label: 'Administration',
        items: [
          { id: 'brands', label: 'Brands', path: '/brands', icon: Layers },
          { id: 'users', label: 'Admin Users', path: '/users', icon: Settings },
        ],
      },
      {
        label: 'Configuration',
        items: [
          { id: 'superadmin-system', label: 'System', path: '/superadmin/system', icon: Settings2 },
          { id: 'superadmin-industries', label: 'Industry Config', path: '/superadmin/industries', icon: SlidersHorizontal },
          { id: 'superadmin-links', label: 'Website Links', path: '/superadmin/links', icon: Link2 },
          { id: 'superadmin-email', label: 'Email', path: '/superadmin/email', icon: Mail },
          { id: 'superadmin-company', label: 'Company', path: '/superadmin/company', icon: Building2 },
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
          { id: 'my_leads', label: 'Leads', path: '/my-leads', icon: Database },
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
          { id: 'leads_manual', label: 'Leads', path: '/leads/manual', icon: Database },
          { id: 'import', label: 'Import & Assign', path: '/import', icon: Upload },
          { id: 'leads_website', label: 'Website Leads & Inquiries', path: '/leads/website', icon: FileSearch },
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

  // Dynamic Menu for Brand Admins based on assigned permissions
  const permitted = ADMIN_MODULES.filter(
    (module) => module.id !== 'superadmin' && accessibleModules.includes(module.id)
  );

  if (permitted.length === 0) return [];

  const leadIds = new Set(['leads_website', 'leads_manual', 'leads_import', 'leads_careers']);

  const generalItems = permitted
    .filter((m) => !leadIds.has(m.id))
    .map((m) => ({ id: m.id, label: m.label, path: m.path, icon: m.icon }));

  const leadItems = permitted
    .filter((m) => leadIds.has(m.id))
    .map((m) => ({ id: m.id, label: m.label, path: m.path, icon: m.icon }));

  const groups: NavGroup[] = [];
  if (generalItems.length > 0) groups.push({ label: 'Workspace', items: generalItems });
  if (leadItems.length > 0) groups.push({ label: 'Leads', items: leadItems });

  return groups;
}
