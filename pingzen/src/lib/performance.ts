import type { Lead, LeadCategory, LeadData, PipelineEntry } from './storage';

export interface AgentPerformanceRecord {
  id: string;
  agentId: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'manager' | 'agent';
  brandId?: string;
  brandName?: string;
  employmentType?: string;
  managerId?: string;
  managerName?: string;
  department?: string;
  joiningDate?: string;
  status: 'active' | 'inactive';
  createdAt?: string;
}

export interface LeadStateStats {
  total: number;
  today: number;
  thisWeek: number;
  thisMonth: number;
  new: number;
  contacted: number;
  inProgress: number;
  approved: number;
  rejected: number;
  totalAmount: number;
  approvedAmount: number;
}

export type TimeframeGranularity = 'weekly' | 'monthly' | 'yearly';

export interface TimeSeriesStatePoint {
  label: string;
  new: number;
  contacted: number;
  inProgress: number;
  approved: number;
  rejected: number;
  total: number;
  [key: string]: string | number;
}

export interface CategoryDistributionPoint {
  name: string;
  value: number;
  [key: string]: string | number;
}

export interface RawRTDBLead {
  brandId?: string;
  brandName?: string;
  assignedTo?: string;
  assignedToAgentId?: string;
  category?: string;
  timestamp?: string;
  createdAt?: string;
  updatedAt?: string;
  status?: string;
  fullName?: string;
  name?: string;
  email?: string;
  mobile?: string;
  phone?: string;
  loanType?: string;
  loanAmount?: string | number;
  amount?: string | number;
  pipeline?: PipelineEntry[];
  data?: LeadData;
}

export type NormalizedLeadBucket = 'new' | 'contacted' | 'inProgress' | 'approved' | 'rejected';

export function classifyLeadStatus(rawStatus?: string): NormalizedLeadBucket {
  const s = (rawStatus || 'new').trim().toLowerCase();
  if (s === 'new') return 'new';
  if (s === 'contacted') return 'contacted';
  if (s === 'approved') return 'approved';
  if (s === 'rejected') return 'rejected';
  return 'inProgress';
}

export function normalizeLeadRecord(id: string, raw: RawRTDBLead): Lead & {
  assignedTo?: string;
  assignedToAgentId?: string;
} {
  if (raw.data) {
    const brandId = raw.brandId || raw.data.brandId;
    const brandName = raw.brandName || raw.data.brandName;
    return {
      id,
      category: (raw.category as LeadCategory) || 'contact',
      timestamp: raw.timestamp || raw.createdAt || new Date().toISOString(),
      ...(brandId ? { brandId } : {}),
      ...(brandName ? { brandName } : {}),
      data: {
        ...raw.data,
        status: raw.data.status || raw.status || 'New',
      },
      assignedTo: raw.assignedTo,
      assignedToAgentId: raw.assignedToAgentId,
    };
  }

  return {
    id,
    category: (raw.loanType || raw.category || 'contact') as LeadCategory,
    timestamp: raw.createdAt || raw.timestamp || new Date().toISOString(),
    ...(raw.brandId ? { brandId: raw.brandId } : {}),
    ...(raw.brandName ? { brandName: raw.brandName } : {}),
    data: {
      fullName: raw.fullName || raw.name || '',
      name: raw.name || raw.fullName || '',
      email: raw.email || '',
      mobile: raw.mobile || raw.phone || '',
      loanType: raw.loanType || raw.category || '',
      primaryOffering: raw.loanType || raw.category || '',
      amount: raw.amount ?? raw.loanAmount ?? '',
      loanAmount: raw.loanAmount ?? raw.amount ?? '',
      status: raw.status || 'New',
      source: 'Manual Entry',
      pipeline: raw.pipeline || [],
    },
    assignedTo: raw.assignedTo,
    assignedToAgentId: raw.assignedToAgentId,
  };
}

export function createEmptyLeadStats(): LeadStateStats {
  return {
    total: 0,
    today: 0,
    thisWeek: 0,
    thisMonth: 0,
    new: 0,
    contacted: 0,
    inProgress: 0,
    approved: 0,
    rejected: 0,
    totalAmount: 0,
    approvedAmount: 0,
  };
}

export function computeLeadStats(leads: Lead[]): LeadStateStats {
  const stats = createEmptyLeadStats();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  weekStart.setDate(todayStart.getDate() - 6);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  for (const lead of leads) {
    stats.total++;
    const dt = new Date(lead.timestamp);
    if (!Number.isNaN(dt.getTime())) {
      if (dt >= todayStart) stats.today++;
      if (dt >= weekStart) stats.thisWeek++;
      if (dt >= monthStart) stats.thisMonth++;
    }

    const bucket = classifyLeadStatus(lead.data?.status);
    stats[bucket]++;

    const rawAmt = Number(lead.data?.loanAmount ?? lead.data?.amount ?? 0);
    if (!Number.isNaN(rawAmt) && rawAmt > 0) {
      stats.totalAmount += rawAmt;
      if (bucket === 'approved') {
        stats.approvedAmount += rawAmt;
      }
    }
  }

  return stats;
}

export function buildTimeSeriesByState(
  leads: Lead[],
  granularity: TimeframeGranularity
): TimeSeriesStatePoint[] {
  const now = new Date();
  const buckets = new Map<string, TimeSeriesStatePoint>();

  const toDayKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const toMonthKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

  if (granularity === 'weekly') {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toDayKey(d);
      const label = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
      buckets.set(key, {
        label,
        new: 0,
        contacted: 0,
        inProgress: 0,
        approved: 0,
        rejected: 0,
        total: 0,
      });
    }
  } else if (granularity === 'monthly') {
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toDayKey(d);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      buckets.set(key, {
        label,
        new: 0,
        contacted: 0,
        inProgress: 0,
        approved: 0,
        rejected: 0,
        total: 0,
      });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = toMonthKey(d);
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      buckets.set(key, {
        label,
        new: 0,
        contacted: 0,
        inProgress: 0,
        approved: 0,
        rejected: 0,
        total: 0,
      });
    }
  }

  for (const lead of leads) {
    const dt = new Date(lead.timestamp);
    if (Number.isNaN(dt.getTime())) continue;

    const key = granularity === 'yearly' ? toMonthKey(dt) : toDayKey(dt);
    const point = buckets.get(key);
    if (!point) continue;

    const bucket = classifyLeadStatus(lead.data?.status);
    point[bucket]++;
    point.total++;
  }

  return Array.from(buckets.values());
}

export function buildStatePieData(stats: LeadStateStats): CategoryDistributionPoint[] {
  return [
    { name: 'New', value: stats.new },
    { name: 'Contacted', value: stats.contacted },
    { name: 'In Progress', value: stats.inProgress },
    { name: 'Approved', value: stats.approved },
    { name: 'Rejected', value: stats.rejected },
  ].filter((d) => d.value > 0);
}

export function buildCategoryBreakdown(leads: Lead[]): CategoryDistributionPoint[] {
  const counts: Record<string, number> = {};
  for (const lead of leads) {
    const raw = lead.data?.loanType || lead.category || 'Other';
    const formatted = String(raw)
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    counts[formatted] = (counts[formatted] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function formatCurrencyINR(amount: number): string {
  if (!amount) return '₹0';
  return `₹${amount.toLocaleString('en-IN')}`;
}
