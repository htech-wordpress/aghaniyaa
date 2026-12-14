export type LeadCategory =
  | 'home-loan'
  | 'personal-loan'
  | 'business-loan'
  | 'education-loan'
  | 'car-loan'
  | 'gold-loan'
  | 'loan-against-property'
  | 'credit-card'
  | 'contact'
  | 'careers';

export interface PipelineEntry {
  status: string;
  date: string;
  comment: string;
  updatedBy?: string;
}

export interface ExistingLoanItem {
  bank: string;
  amount: string;
  emi: string;
}

export interface LeadDocument {
  id?: string;
  name: string;
  url: string;
  type: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface LeadData {
  fullName?: string;
  name?: string;
  email?: string;
  mobile?: string;
  phone?: string;
  loanType?: string;
  amount?: string | number;
  loanAmount?: string | number;
  reason?: string;
  message?: string;
  source?: string;
  status?: string;
  employmentType?: string;
  monthlyIncome?: string | number;
  existingLoans?: ExistingLoanItem[] | string;
  accountHolder?: string;
  accountNumber?: string;
  ifsc?: string;
  bankName?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  assignedTo?: string;
  assignedToAgentId?: string;
  assignedToName?: string;
  assignedToEmail?: string;
  assignedAt?: string;
  assignedBy?: string;
  updatedBy?: string;
  lastUpdated?: string;
  importedAt?: string;
  pipeline?: PipelineEntry[];
  documents?: LeadDocument[];
  [key: string]: unknown;
}

export interface Lead {
  id: string;
  category: LeadCategory;
  timestamp: string;
  assignedTo?: string;
  assignedToAgentId?: string;
  data: LeadData;
}

export interface AdminProfile {
  name: string;
  email: string;
}

export function getAdminProfile(): AdminProfile {
  const stored = localStorage.getItem('aghaniya_admin_profile');
  return stored ? (JSON.parse(stored) as AdminProfile) : { name: 'Admin', email: 'admin@aghaniya.com' };
}

export function setAdminProfile(profile: AdminProfile) {
  localStorage.setItem('aghaniya_admin_profile', JSON.stringify(profile));
}
