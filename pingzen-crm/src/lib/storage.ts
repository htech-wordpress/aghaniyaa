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

export type LeadCommentType = 'follow_up' | 'update_details' | 'general';

export interface LeadComment {
  id: string;
  commentType: LeadCommentType;
  message: string;
  createdAt: string;
  authorId?: string;
  authorName: string;
  authorRole?: string;
  authorEmail?: string;
  notifiedAgentId?: string;
  notifiedAgentName?: string;
}

export interface LeadEmailEntry {
  id: string;
  to: string;
  cc?: string;
  subject: string;
  body: string;
  status: 'sent' | 'queued' | 'failed';
  sentAt: string;
  sentByName: string;
  sentByEmail?: string;
  sentByRole?: string;
  deliveryMessage?: string;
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
  country?: string;
  zipCode?: string;
  assignedTo?: string;
  assignedToAgentId?: string;
  assignedToName?: string;
  assignedToEmail?: string;
  assignedAt?: string;
  assignedBy?: string;
  leadOrigin?: 'self' | 'assigned' | 'website' | 'import';
  createdByRole?: 'admin' | 'manager' | 'agent' | 'superadmin' | 'website';
  createdById?: string;
  createdByName?: string;
  assignedByRole?: 'admin' | 'manager' | 'superadmin';
  assignedByName?: string;
  industryCategory?: string;
  industrySubcategory?: string;
  primaryOffering?: string;
  customFields?: Record<string, string | string[]>;
  configVersion?: number;
  brandId?: string;
  brandName?: string;
  updatedBy?: string;
  lastUpdated?: string;
  importedAt?: string;
  pipeline?: PipelineEntry[];
  comments?: LeadComment[];
  emailHistory?: LeadEmailEntry[];
  documents?: LeadDocument[];
  [key: string]: unknown;
}

export interface Lead {
  id: string;
  category: LeadCategory;
  timestamp: string;
  brandId?: string;
  brandName?: string;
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
