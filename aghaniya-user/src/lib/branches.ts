import { fetchWebhookData } from './webhooks';

export interface Branch {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  mapLink: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export const defaultBranches: Branch[] = [
  {
    id: 'navi-mumbai-branch',
    name: 'Navi Mumbai',
    address: 'Sector 17, Vashi',
    city: 'Mumbai',
    state: 'Maharashtra',
    phone: '+91 81203 63091',
    mapLink: 'https://maps.google.com/?q=Vashi+Navi+Mumbai+Maharashtra',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const subscribeToBranches = (callback: (branches: Branch[]) => void) => {
  let active = true;

  callback(defaultBranches);

  void fetchWebhookData<Branch[]>('branches', defaultBranches).then((items) => {
    if (!active || !Array.isArray(items)) return;
    const activeBranches = items
      .filter((b) => b && b.status === 'active')
      .sort((a, b) => (a.city || '').localeCompare(b.city || '') || (a.name || '').localeCompare(b.name || ''));
    callback(activeBranches.length > 0 ? activeBranches : defaultBranches);
  });

  return () => {
    active = false;
  };
};
