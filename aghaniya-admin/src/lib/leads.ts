import { getDatabaseInstance, getStorageInstance } from './firebase';
import { dispatchWebhookEvent, resolveLeadWebhookFlow } from './webhooks';
import * as XLSX from 'xlsx';
import type { Lead, LeadCategory, LeadData, LeadDocument, PipelineEntry } from './storage';
import {
  ref,
  push,
  set,
  get,
  child,
  update,
  remove,
  query,
  orderByChild,
  equalTo,
  onValue,
  off,
} from 'firebase/database';
import { getAuth } from 'firebase/auth';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';

function ensureDatabase() {
  const db = getDatabaseInstance();
  if (!db) throw new Error('Database not initialized');
  return db;
}

export interface AgentAssignmentTarget {
  id: string;
  agentId: string;
  name: string;
  email: string;
}

export interface LeadAssignerInfo {
  role?: 'admin' | 'manager' | 'superadmin';
  name?: string;
  email?: string;
}

export type LeadOriginKind = 'self' | 'assigned-manager' | 'assigned-admin' | 'assigned' | 'unassigned';

export interface LeadOriginMeta {
  kind: LeadOriginKind;
  label: string;
  shortLabel: string;
  badgeVariant: 'success' | 'purple' | 'info' | 'neutral';
  detail?: string;
}

export function getLeadOriginMeta(
  lead: Lead,
  agentContext?: { id?: string; agentId?: string; email?: string }
): LeadOriginMeta {
  const data = lead.data || {};
  const assignedId = lead.assignedTo || data.assignedTo;
  const assignedAgentId = lead.assignedToAgentId || data.assignedToAgentId;
  const assignedEmail = data.assignedToEmail;
  const isAssigned = Boolean(assignedId || assignedAgentId || assignedEmail);

  const firstPipeline = Array.isArray(data.pipeline) ? data.pipeline[0] : undefined;
  const isLegacySelfCreated =
    !data.assignedBy &&
    !data.assignedAt &&
    !data.assignedByRole &&
    (firstPipeline?.comment?.toLowerCase().includes('lead created by agent') ||
      (Boolean(agentContext) &&
        data.source === 'Manual Entry' &&
        !data.importedAt &&
        (firstPipeline?.updatedBy === agentContext?.email || assignedId === agentContext?.id)));

  if (
    data.leadOrigin === 'self' ||
    (data.leadOrigin !== 'assigned' &&
      !data.assignedByRole &&
      (data.createdByRole === 'agent' || isLegacySelfCreated))
  ) {
    return {
      kind: 'self',
      label: 'Self-Sourced',
      shortLabel: 'Self',
      badgeVariant: 'success',
      detail: data.createdByName,
    };
  }

  if (isAssigned) {
    const byDetail = data.assignedByName || data.assignedBy;
    if (data.assignedByRole === 'manager') {
      return {
        kind: 'assigned-manager',
        label: 'Assigned by Manager',
        shortLabel: 'Manager',
        badgeVariant: 'purple',
        detail: byDetail,
      };
    }
    if (data.assignedByRole === 'admin' || data.assignedByRole === 'superadmin') {
      return {
        kind: 'assigned-admin',
        label: 'Assigned by Admin',
        shortLabel: 'Admin',
        badgeVariant: 'info',
        detail: byDetail,
      };
    }
    return {
      kind: 'assigned',
      label: 'Admin / Manager',
      shortLabel: 'Admin / Manager',
      badgeVariant: 'info',
      detail: byDetail,
    };
  }

  return {
    kind: 'unassigned',
    label: 'Unassigned',
    shortLabel: 'Unassigned',
    badgeVariant: 'neutral',
  };
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      cleaned[key] = val;
    }
  }
  return cleaned;
}

export async function saveLeadAsync(
  category: LeadCategory,
  data: LeadData,
  assignment?: {
    assignedTo?: string;
    assignedToAgentId?: string;
    brandId?: string;
    brandName?: string;
  }
): Promise<Lead> {
  const db = ensureDatabase();
  const timestamp = new Date().toISOString();
  const resolvedAssignedTo = assignment?.assignedTo ?? data.assignedTo;
  const resolvedAssignedToAgentId = assignment?.assignedToAgentId ?? data.assignedToAgentId;
  const resolvedBrandId = assignment?.brandId ?? data.brandId;
  const resolvedBrandName = assignment?.brandName ?? data.brandName;

  const cleanData = stripUndefined({
    ...data,
    ...(resolvedBrandId ? { brandId: resolvedBrandId } : {}),
    ...(resolvedBrandName ? { brandName: resolvedBrandName } : {}),
  } as Record<string, unknown>) as LeadData;

  const payload: Record<string, unknown> = {
    category,
    data: cleanData,
    timestamp,
    createdAt: timestamp,
  };

  if (resolvedAssignedTo) {
    payload.assignedTo = resolvedAssignedTo;
  }
  if (resolvedAssignedToAgentId) {
    payload.assignedToAgentId = resolvedAssignedToAgentId;
  }
  if (resolvedBrandId) {
    payload.brandId = resolvedBrandId;
  }
  if (resolvedBrandName) {
    payload.brandName = resolvedBrandName;
  }

  const leadsRef = ref(db, 'leads');
  const newLeadRef = push(leadsRef);
  await set(newLeadRef, payload);

  const createdLead: Lead = {
    id: newLeadRef.key as string,
    category,
    timestamp,
    ...(resolvedBrandId ? { brandId: resolvedBrandId } : {}),
    ...(resolvedBrandName ? { brandName: resolvedBrandName } : {}),
    ...(resolvedAssignedTo ? { assignedTo: resolvedAssignedTo } : {}),
    ...(resolvedAssignedToAgentId ? { assignedToAgentId: resolvedAssignedToAgentId } : {}),
    data: cleanData,
  };
  void dispatchWebhookEvent(
    resolveLeadWebhookFlow(category),
    'lead.created',
    createdLead,
    resolvedBrandId ? { brandId: resolvedBrandId, brandName: resolvedBrandName } : undefined
  );
  return createdLead;
}

export async function updateLeadAsync(updated: Lead): Promise<boolean> {
  const db = ensureDatabase();
  const leadsRef = ref(db, `leads/${updated.id}`);

  const snap = await get(leadsRef);
  if (!snap.exists()) return false;

  const resolvedAssignedTo = updated.assignedTo ?? updated.data?.assignedTo ?? null;
  const resolvedAssignedToAgentId = updated.assignedToAgentId ?? updated.data?.assignedToAgentId ?? null;
  const resolvedBrandId = updated.brandId ?? updated.data?.brandId ?? null;
  const resolvedBrandName = updated.brandName ?? updated.data?.brandName ?? null;

  await update(leadsRef, {
    category: updated.category,
    data: stripUndefined(updated.data as Record<string, unknown>),
    timestamp: updated.timestamp,
    assignedTo: resolvedAssignedTo || null,
    assignedToAgentId: resolvedAssignedToAgentId || null,
    brandId: resolvedBrandId || null,
    brandName: resolvedBrandName || null,
  });
  void dispatchWebhookEvent(
    resolveLeadWebhookFlow(updated.category),
    'lead.updated',
    updated,
    resolvedBrandId
      ? { brandId: resolvedBrandId, brandName: resolvedBrandName || undefined }
      : undefined
  );
  return true;
}

export async function assignLeadsToAgentAsync(
  leadIds: string[],
  agent: AgentAssignmentTarget | null,
  assigner?: LeadAssignerInfo
): Promise<number> {
  if (!leadIds.length) return 0;
  const db = ensureDatabase();
  const now = new Date().toISOString();
  const actor = assigner?.email || getAuth().currentUser?.email || 'Admin';
  const assignerRole = assigner?.role || 'admin';
  const assignerName = assigner?.name || actor;
  let updatedCount = 0;

  for (const leadId of leadIds) {
    const leadRef = ref(db, `leads/${leadId}`);
    const snap = await get(leadRef);
    if (!snap.exists()) continue;

    const raw = snap.val() as {
      category?: string;
      brandId?: string;
      brandName?: string;
      data?: LeadData;
      pipeline?: PipelineEntry[];
    };
    const existingData: LeadData = raw.data || {};
    const resolvedBrandId = raw.brandId || existingData.brandId;
    const resolvedBrandName = raw.brandName || existingData.brandName;
    const currentStatus = existingData.status || 'New';
    const existingPipeline = Array.isArray(existingData.pipeline) ? existingData.pipeline : [];

    const comment = agent
      ? `Lead assigned to ${agent.name} (${agent.agentId || agent.email})`
      : 'Lead unassigned back to shared pool';

    const nextData: Record<string, unknown> = stripUndefined({
      ...existingData,
      assignedTo: agent ? agent.id : null,
      assignedToAgentId: agent ? agent.agentId : null,
      assignedToName: agent ? agent.name : null,
      assignedToEmail: agent ? agent.email : null,
      assignedAt: agent ? now : null,
      assignedBy: agent ? actor : null,
      assignedByRole: agent ? assignerRole : null,
      assignedByName: agent ? assignerName : null,
      leadOrigin: agent ? 'assigned' : existingData.leadOrigin === 'assigned' ? 'website' : existingData.leadOrigin,
      updatedBy: actor,
      lastUpdated: now,
      pipeline: [
        ...existingPipeline,
        {
          status: currentStatus,
          date: now,
          comment,
          updatedBy: actor,
        },
      ],
    });

    await update(leadRef, {
      assignedTo: agent ? agent.id : null,
      assignedToAgentId: agent ? agent.agentId : null,
      data: nextData,
    });
    void dispatchWebhookEvent(
      resolveLeadWebhookFlow(raw.category || 'contact'),
      'lead.assigned',
      {
        leadId,
        brandId: resolvedBrandId || null,
        assignedTo: agent ? agent.id : null,
        assignedToAgentId: agent ? agent.agentId : null,
        assignedToName: agent ? agent.name : null,
      },
      resolvedBrandId
        ? { brandId: resolvedBrandId, brandName: resolvedBrandName }
        : undefined
    );
    updatedCount++;
  }

  return updatedCount;
}

export async function deleteLeadAsync(leadId: string): Promise<boolean> {
  const db = ensureDatabase();
  const leadRef = ref(db, `leads/${leadId}`);
  const snap = await get(leadRef);
  if (!snap.exists()) return false;
  await remove(leadRef);
  return true;
}

type RawLeadSnapshot = {
  category: LeadCategory;
  timestamp: string;
  createdAt?: string;
  brandId?: string;
  brandName?: string;
  assignedTo?: string;
  assignedToAgentId?: string;
  data: LeadData;
};

function mapLeadSnapshot(id: string, d: RawLeadSnapshot): Lead {
  const assignedTo = d.assignedTo ?? d.data?.assignedTo;
  const assignedToAgentId = d.assignedToAgentId ?? d.data?.assignedToAgentId;
  const brandId = d.brandId ?? d.data?.brandId;
  const brandName = d.brandName ?? d.data?.brandName;
  return {
    id,
    category: d.category,
    timestamp: d.timestamp || d.createdAt || new Date().toISOString(),
    ...(brandId ? { brandId } : {}),
    ...(brandName ? { brandName } : {}),
    ...(assignedTo ? { assignedTo } : {}),
    ...(assignedToAgentId ? { assignedToAgentId } : {}),
    data: d.data || {},
  };
}

export async function getLeadAsync(leadId: string): Promise<Lead | null> {
  const db = ensureDatabase();
  const snap = await get(child(ref(db), `leads/${leadId}`));
  if (!snap.exists()) return null;
  const d = snap.val() as RawLeadSnapshot;
  return mapLeadSnapshot(snap.key!, d);
}

export async function getAllLeadsAsync(): Promise<Lead[]> {
  const db = ensureDatabase();
  const q = query(ref(db, 'leads'), orderByChild('timestamp'));
  const snap = await get(q);
  const leads: Lead[] = [];
  snap.forEach((childSnap) => {
    const d = childSnap.val() as RawLeadSnapshot;
    leads.push(mapLeadSnapshot(childSnap.key!, d));
  });
  return leads.reverse();
}

export async function getLeadsByCategoryAsync(category: LeadCategory): Promise<Lead[]> {
  const db = ensureDatabase();
  const q = query(ref(db, 'leads'), orderByChild('category'), equalTo(category));
  const snap = await get(q);
  const leads: Lead[] = [];
  snap.forEach((childSnap) => {
    const d = childSnap.val() as RawLeadSnapshot;
    leads.push(mapLeadSnapshot(childSnap.key!, d));
  });
  return leads.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function subscribeToLeads(callback: (leads: Lead[]) => void, category?: LeadCategory) {
  const db = ensureDatabase();
  const leadsRef = ref(db, 'leads');

  const q = category
    ? query(leadsRef, orderByChild('category'), equalTo(category))
    : query(leadsRef, orderByChild('timestamp'));

  const listener = onValue(
    q,
    (snapshot) => {
      const leads: Lead[] = [];
      snapshot.forEach((childSnap) => {
        const d = childSnap.val() as RawLeadSnapshot;
        leads.push(mapLeadSnapshot(childSnap.key!, d));
      });

      if (category) {
        leads.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      } else {
        leads.reverse();
      }

      callback(leads);
    },
    (error) => {
      console.error('subscribeToLeads error', error);
      callback([]);
    }
  );

  return () => off(q, 'value', listener);
}

export async function migrateLocalLeadsToFirestore(): Promise<{ migrated: number; skipped: number }> {
  const db = ensureDatabase();
  const STORAGE_KEY = 'aghaniya_leads';
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return { migrated: 0, skipped: 0 };
  const localLeads: Lead[] = JSON.parse(stored) as Lead[];
  let migrated = 0;
  let skipped = 0;

  for (const l of localLeads) {
    const leadRef = ref(db, `leads/${l.id}`);
    const snap = await get(leadRef);
    if (snap.exists()) {
      skipped++;
      continue;
    }
    await set(leadRef, { category: l.category, data: l.data, timestamp: l.timestamp });
    migrated++;
  }
  return { migrated, skipped };
}

export function exportLeadsToCSV(leads: Lead[]): string {
  if (!leads.length) return '';

  const dynamicKeys: string[] = [];
  const dynamicKeySet = new Set<string>();
  leads.forEach((l) => {
    const cf = l.data?.customFields;
    if (cf && typeof cf === 'object') {
      Object.keys(cf).forEach((k) => {
        if (!dynamicKeySet.has(k)) {
          dynamicKeySet.add(k);
          dynamicKeys.push(k);
        }
      });
    }
  });

  const headers = [
    'ID', 'Category', 'Industry Category', 'Subcategory', 'Primary Offering',
    'Date', 'Status', 'Assigned Agent', 'Assigned Agent ID', 'Updated By', 'Last Updated',
    'Full Name', 'Email', 'Mobile', 'Source', 'Message',
    'Amount / Budget', 'Reason / Notes',
    'Street Address', 'City', 'State', 'Zip Code',
    ...dynamicKeys.map((k) => k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()),
  ];

  const rows = leads.map((l) => {
    const d = l.data || {};
    const cf = (d.customFields && typeof d.customFields === 'object' ? d.customFields : {}) as Record<
      string,
      string | string[]
    >;

    const baseCols = [
      l.id,
      l.category,
      d.industryCategory || '',
      d.industrySubcategory || '',
      `"${String(d.primaryOffering || d.loanType || '').replace(/"/g, '""')}"`,
      new Date(l.timestamp).toLocaleDateString(),
      d.status || 'New',
      `"${String(d.assignedToName || d.assignedToEmail || '').replace(/"/g, '""')}"`,
      l.assignedToAgentId || d.assignedToAgentId || '',
      d.updatedBy || '',
      d.lastUpdated ? new Date(d.lastUpdated).toLocaleString() : '',
      `"${String(d.fullName || d.name || '').replace(/"/g, '""')}"`,
      d.email || '',
      d.mobile || '',
      d.source || '',
      `"${String(d.message || '').replace(/"/g, '""')}"`,
      d.amount || d.loanAmount || '',
      `"${String(d.reason || '').replace(/"/g, '""')}"`,
      `"${String(d.address || '').replace(/"/g, '""')}"`,
      d.city || '',
      d.state || '',
      d.zipCode || '',
    ];

    const dynCols = dynamicKeys.map((k) => {
      const val = cf[k];
      const str = Array.isArray(val) ? val.join('; ') : String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    });

    return [...baseCols, ...dynCols].join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

function parseCSVLine(text: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuote = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuote) {
      if (char === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuote = false;
        }
      } else {
        cur += char;
      }
    } else if (char === '"') {
      inQuote = true;
    } else if (char === ',') {
      result.push(cur);
      cur = '';
    } else {
      cur += char;
    }
  }
  result.push(cur);
  return result;
}

export async function importLeadsFromCSV(csvText: string): Promise<number> {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return 0;

  const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase().trim().replace(/['"]/g, ''));
  const map: Record<string, number> = {};

  const findIndex = (keywords: string[], antiKeywords: string[] = []) => {
    const idx = headers.findIndex((h) => keywords.includes(h));
    if (idx !== -1) return idx;
    return headers.findIndex(
      (h) => keywords.some((k) => h.includes(k)) && !antiKeywords.some((ak) => h.includes(ak))
    );
  };

  map['category'] = findIndex(['category', 'type', 'product']);
  map['fullName'] = findIndex(['name', 'customer', 'full name', 'contact person']);
  map['email'] = findIndex(['email', 'mail']);
  map['mobile'] = findIndex(['mobile', 'phone', 'contact no', 'contact number', 'cell'], ['contact person']);
  map['city'] = findIndex(['city', 'location']);
  map['state'] = findIndex(['state', 'region']);
  map['message'] = findIndex(['message', 'comment', 'query']);
  map['source'] = findIndex(['source', 'referrer']);
  map['loanType'] = findIndex(['loan type', 'loan_type']);
  map['amount'] = findIndex(['amount', 'loan amount', 'value']);
  map['reason'] = findIndex(['reason', 'purpose']);
  map['employmentType'] = findIndex(['employment type', 'employment']);
  map['monthlyIncome'] = findIndex(['monthly income', 'income', 'salary']);
  map['address'] = findIndex(['address', 'street', 'street address'], ['email', 'ip']);
  map['zipCode'] = findIndex(['zip code', 'zip', 'postal code', 'pincode']);
  map['bankName'] = findIndex(['bank name', 'bank']);
  map['accountHolder'] = findIndex(['account holder', 'holder name']);
  map['accountNumber'] = findIndex(['account number', 'account no']);
  map['ifsc'] = findIndex(['ifsc', 'ifsc code']);
  map['existingLoans'] = findIndex(['existing loans', 'current loans']);

  const validCategories: LeadCategory[] = [
    'home-loan',
    'personal-loan',
    'business-loan',
    'education-loan',
    'car-loan',
    'gold-loan',
    'loan-against-property',
    'credit-card',
    'contact',
    'careers',
  ];

  let imported = 0;
  for (let i = 1; i < lines.length; i++) {
    const parts = parseCSVLine(lines[i]);
    if (parts.length < 2) continue;

    const getVal = (key: string) =>
      map[key] !== undefined && map[key] !== -1 && parts[map[key]] ? parts[map[key]].trim() : '';

    const categoryRaw = getVal('category').toLowerCase();
    let category: LeadCategory = 'contact';
    if (validCategories.includes(categoryRaw as LeadCategory)) {
      category = categoryRaw as LeadCategory;
    } else {
      const normalized = categoryRaw.replace(/\s+/g, '-') as LeadCategory;
      if (validCategories.includes(normalized)) category = normalized;
    }

    const auth = getAuth();
    const currentUser = auth.currentUser?.email || 'Import Tool';

    const data: LeadData = {
      fullName: getVal('fullName'),
      email: getVal('email'),
      mobile: getVal('mobile'),
      city: getVal('city'),
      state: getVal('state'),
      address: getVal('address'),
      zipCode: getVal('zipCode'),
      message: getVal('message'),
      loanType: getVal('loanType'),
      amount: getVal('amount'),
      reason: getVal('reason'),
      employmentType: getVal('employmentType'),
      monthlyIncome: getVal('monthlyIncome'),
      bankName: getVal('bankName'),
      accountHolder: getVal('accountHolder'),
      accountNumber: getVal('accountNumber'),
      ifsc: getVal('ifsc'),
      existingLoans: getVal('existingLoans'),
      source: getVal('source') || 'manual-import',
      status: 'New',
      importedAt: new Date().toISOString(),
      updatedBy: currentUser,
      lastUpdated: new Date().toISOString(),
      pipeline: [
        {
          status: 'New',
          date: new Date().toISOString(),
          comment: 'Lead imported via CSV/Excel',
          updatedBy: currentUser,
        },
      ],
    };

    if (data.fullName || data.email || data.mobile) {
      try {
        await saveLeadAsync(category, data);
        imported++;
      } catch (e) {
        console.error('Error importing row', i, e);
      }
    }
  }
  return imported;
}

export async function importLeadsFromExcel(buffer: ArrayBuffer): Promise<number> {
  try {
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    const ws = wb.Sheets[firstSheetName];
    const csv = XLSX.utils.sheet_to_csv(ws);
    return await importLeadsFromCSV(csv);
  } catch (e) {
    console.error('Excel parse error:', e);
    return 0;
  }
}

export async function clearAllLeadsAsync(): Promise<void> {
  const db = ensureDatabase();
  await remove(ref(db, 'leads'));
}

export async function uploadLeadDocument(leadId: string, file: File): Promise<string> {
  const storage = getStorageInstance();
  if (!storage) throw new Error('Storage not initialized');

  const path = `leads/${leadId}/documents/${Date.now()}_${file.name}`;
  const sRef = storageRef(storage, path);

  await uploadBytes(sRef, file);
  return await getDownloadURL(sRef);
}

export async function addDocumentToLeadAsync(
  leadId: string,
  docData: { name: string; url: string; type: string }
): Promise<LeadDocument> {
  const db = ensureDatabase();
  const leadRef = ref(db, `leads/${leadId}`);
  const auth = getAuth();
  const userEmail = auth.currentUser?.email || 'Unknown';

  const newDoc: LeadDocument = {
    id: Date.now().toString(),
    ...docData,
    uploadedAt: new Date().toISOString(),
    uploadedBy: userEmail,
  };

  const docRef = child(leadRef, 'data/documents');
  const snapshot = await get(docRef);

  let currentDocs: LeadDocument[] = [];
  if (snapshot.exists()) {
    const raw = snapshot.val() as LeadDocument[] | Record<string, LeadDocument>;
    currentDocs = Array.isArray(raw) ? raw : Object.values(raw);
  }

  currentDocs.push(newDoc);

  await update(child(leadRef, 'data'), {
    documents: currentDocs,
  });

  return newDoc;
}
