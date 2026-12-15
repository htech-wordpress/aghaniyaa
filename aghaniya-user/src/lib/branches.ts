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
  callback(defaultBranches);
  return () => {};
};
