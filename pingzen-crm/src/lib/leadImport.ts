import { getAuth } from 'firebase/auth';
import * as XLSX from 'xlsx';
import { saveLeadAsync, type AgentAssignmentTarget } from './leads';
import {
  buildLeadIndustryStoragePayload,
  type IndustryCategoryConfig,
} from './industryConfig';
import type { LeadCategory, LeadData } from './storage';

export type ImportFieldKey =
  | 'category'
  | 'fullName'
  | 'email'
  | 'mobile'
  | 'source'
  | 'message'
  | 'loanType'
  | 'amount'
  | 'reason'
  | 'employmentType'
  | 'monthlyIncome'
  | 'address'
  | 'city'
  | 'state'
  | 'zipCode'
  | 'bankName'
  | 'accountHolder'
  | 'accountNumber'
  | 'ifsc'
  | 'existingLoans'
  | 'assignedAgent';

export type ColumnMapping = Partial<Record<ImportFieldKey, number>>;

export type AssignmentStrategy = 'single' | 'round-robin' | 'column' | 'manual' | 'unassigned';

export interface ImportFieldMeta {
  key: ImportFieldKey;
  label: string;
  required?: boolean;
  keywords: string[];
  antiKeywords?: string[];
}

export const IMPORT_FIELD_DEFINITIONS: ImportFieldMeta[] = [
  { key: 'fullName', label: 'Full Name', required: true, keywords: ['full name', 'name', 'customer', 'contact person'] },
  { key: 'mobile', label: 'Mobile / Phone', required: true, keywords: ['mobile', 'phone', 'contact no', 'contact number', 'cell'], antiKeywords: ['contact person'] },
  { key: 'email', label: 'Email', keywords: ['email', 'mail'] },
  { key: 'category', label: 'Lead Category', keywords: ['category', 'product'] },
  { key: 'loanType', label: 'Loan Type', keywords: ['loan type', 'loan_type', 'type'] },
  { key: 'amount', label: 'Loan Amount', keywords: ['amount', 'loan amount', 'value'] },
  { key: 'source', label: 'Source', keywords: ['source', 'referrer'] },
  { key: 'assignedAgent', label: 'Assigned Agent (ID / Email / Name)', keywords: ['assigned agent', 'agent id', 'agent email', 'assigned to', 'assignee', 'agent'] },
  { key: 'city', label: 'City', keywords: ['city', 'location'] },
  { key: 'state', label: 'State', keywords: ['state', 'region'] },
  { key: 'employmentType', label: 'Employment Type', keywords: ['employment type', 'employment'] },
  { key: 'monthlyIncome', label: 'Monthly Income', keywords: ['monthly income', 'income', 'salary'] },
  { key: 'reason', label: 'Purpose / Reason', keywords: ['reason', 'purpose'] },
  { key: 'message', label: 'Notes / Message', keywords: ['message', 'comment', 'query', 'notes'] },
  { key: 'address', label: 'Street Address', keywords: ['street address', 'address', 'street'], antiKeywords: ['email', 'ip'] },
  { key: 'zipCode', label: 'Zip / Pincode', keywords: ['zip code', 'zip', 'postal code', 'pincode'] },
  { key: 'bankName', label: 'Bank Name', keywords: ['bank name', 'bank'] },
  { key: 'accountHolder', label: 'Account Holder', keywords: ['account holder', 'holder name'] },
  { key: 'accountNumber', label: 'Account Number', keywords: ['account number', 'account no'] },
  { key: 'ifsc', label: 'IFSC Code', keywords: ['ifsc', 'ifsc code'] },
  { key: 'existingLoans', label: 'Existing Loans', keywords: ['existing loans', 'current loans'] },
];

export const VALID_LEAD_CATEGORIES: LeadCategory[] = [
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

export interface ParsedSpreadsheet {
  fileName: string;
  fileType: 'csv' | 'excel';
  headers: string[];
  rows: string[][];
}

export interface AgentOption extends AgentAssignmentTarget {
  role: 'admin' | 'manager' | 'agent';
  department?: string;
  status: 'active' | 'inactive';
  currentLeadCount: number;
}

export interface PreparedImportRow {
  rowNumber: number;
  raw: string[];
  category: LeadCategory;
  fullName: string;
  email: string;
  mobile: string;
  loanType: string;
  amount: string;
  city: string;
  state: string;
  source: string;
  csvAgentHint: string;
  assignedAgentKey: string; // agents RTDB push id, or '' if unassigned
  isValid: boolean;
  errors: string[];
  warnings: string[];
  data: LeadData;
}

export interface BatchImportResult {
  importedCount: number;
  skippedCount: number;
  failedCount: number;
  unassignedCount: number;
  perAgentCounts: Array<{ agentId: string; agentCode: string; name: string; count: number }>;
}

function parseCSVTextToMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cur.trim());
      cur = '';
    } else if (ch === '\r') {
      if (csvText[i + 1] === '\n') i++;
      row.push(cur.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      cur = '';
    } else if (ch === '\n') {
      row.push(cur.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += ch;
    }
  }

  row.push(cur.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheet> {
  const lowerName = file.name.toLowerCase();
  const isExcel = lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls');

  if (isExcel) {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The Excel workbook contains no sheets.');
    }
    const ws = wb.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const stringMatrix = matrix
      .map((r) => (Array.isArray(r) ? r.map((cell) => String(cell ?? '').trim()) : []))
      .filter((r) => r.some((cell) => cell.length > 0));

    if (stringMatrix.length < 2) {
      throw new Error('Spreadsheet must have a header row and at least one data row.');
    }

    return {
      fileName: file.name,
      fileType: 'excel',
      headers: stringMatrix[0],
      rows: stringMatrix.slice(1),
    };
  }

  const text = await file.text();
  const matrix = parseCSVTextToMatrix(text);
  if (matrix.length < 2) {
    throw new Error('CSV must include a header row and at least one lead row.');
  }

  return {
    fileName: file.name,
    fileType: 'csv',
    headers: matrix[0],
    rows: matrix.slice(1),
  };
}

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map((h) => h.toLowerCase().trim().replace(/['"]/g, ''));
  const usedIndices = new Set<number>();
  const mapping: ColumnMapping = {};

  for (const field of IMPORT_FIELD_DEFINITIONS) {
    let idx = normalized.findIndex((h, i) => !usedIndices.has(i) && field.keywords.includes(h));
    if (idx === -1) {
      idx = normalized.findIndex(
        (h, i) =>
          !usedIndices.has(i) &&
          field.keywords.some((k) => h.includes(k)) &&
          !(field.antiKeywords || []).some((ak) => h.includes(ak))
      );
    }
    if (idx !== -1) {
      mapping[field.key] = idx;
      usedIndices.add(idx);
    }
  }

  return mapping;
}

function normalizeCategory(rawCategory: string, fallbackCategory: LeadCategory): LeadCategory {
  const raw = rawCategory.trim().toLowerCase();
  if (!raw) return fallbackCategory;
  if (VALID_LEAD_CATEGORIES.includes(raw as LeadCategory)) return raw as LeadCategory;
  const hyphenated = raw.replace(/\s+/g, '-') as LeadCategory;
  if (VALID_LEAD_CATEGORIES.includes(hyphenated)) return hyphenated;
  return fallbackCategory;
}

export function resolveAgentFromHint(hint: string, agents: AgentOption[]): AgentOption | undefined {
  const normalized = hint.trim().toLowerCase();
  if (!normalized) return undefined;
  return agents.find(
    (a) =>
      a.agentId.toLowerCase() === normalized ||
      a.email.toLowerCase() === normalized ||
      a.name.toLowerCase() === normalized ||
      a.id.toLowerCase() === normalized
  );
}

export function buildPreparedRows(params: {
  rows: string[][];
  headers?: string[];
  mapping: ColumnMapping;
  defaultCategory: LeadCategory;
  defaultSource: string;
  agents: AgentOption[];
  manualOverrides: Record<number, string>;
  industryConfig?: IndustryCategoryConfig | null;
}): PreparedImportRow[] {
  const {
    rows,
    headers = [],
    mapping,
    defaultCategory,
    defaultSource,
    agents,
    manualOverrides,
    industryConfig,
  } = params;

  const normalizedHeaders = headers.map((h) => h.trim().toLowerCase());

  return rows.map((parts, idx) => {
    const rowNumber = idx + 1;
    const getVal = (key: ImportFieldKey): string => {
      const colIdx = mapping[key];
      if (colIdx === undefined || colIdx < 0) return '';
      return String(parts[colIdx] ?? '').trim();
    };

    const fullName = getVal('fullName');
    const email = getVal('email');
    const mobile = getVal('mobile');
    const loanType = getVal('loanType');
    const amount = getVal('amount');
    const city = getVal('city');
    const state = getVal('state');
    const source = getVal('source') || defaultSource;
    const category = normalizeCategory(getVal('category'), defaultCategory);
    const csvAgentHint = getVal('assignedAgent');

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!fullName && !email && !mobile) {
      errors.push('Missing Full Name, Email, and Mobile');
    } else if (!fullName) {
      warnings.push('No name provided');
    }

    if (mobile) {
      const digits = mobile.replace(/\D/g, '');
      if (digits.length > 0 && digits.length < 10) {
        warnings.push('Mobile has fewer than 10 digits');
      }
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      warnings.push('Invalid email format');
    }

    const matchedCsvAgent = csvAgentHint ? resolveAgentFromHint(csvAgentHint, agents) : undefined;
    if (csvAgentHint && !matchedCsvAgent) {
      warnings.push(`Agent "${csvAgentHint}" not found`);
    }

    const assignedAgentKey =
      manualOverrides[rowNumber] !== undefined
        ? manualOverrides[rowNumber]
        : matchedCsvAgent?.id || '';

    let dynamicPayload: ReturnType<typeof buildLeadIndustryStoragePayload> | null = null;
    if (industryConfig) {
      const customValues: Record<string, string | string[]> = {};
      let rowSubcategory = '';
      const subIdx = normalizedHeaders.findIndex((h) => h === 'subcategory' || h === 'industry subcategory');
      if (subIdx >= 0 && parts[subIdx]) {
        const rawSub = String(parts[subIdx]).trim().toLowerCase();
        const matchedSub = industryConfig.subcategories.find(
          (s) => s.id.toLowerCase() === rawSub || s.label.toLowerCase() === rawSub
        );
        rowSubcategory = matchedSub ? matchedSub.id : rawSub;
      }

      industryConfig.fields.forEach((f) => {
        const colIdx = normalizedHeaders.findIndex(
          (h) => h === f.label.toLowerCase() || h === f.fieldKey.toLowerCase()
        );
        let rawStr = colIdx >= 0 ? String(parts[colIdx] ?? '').trim() : '';
        if (!rawStr && f.fieldKey === industryConfig.primaryTypeFieldKey && loanType) {
          rawStr = loanType;
        }
        if (!rawStr && f.fieldKey === industryConfig.primaryValueFieldKey && amount) {
          rawStr = amount;
        }
        if (!rawStr) return;

        if (f.fieldType === 'multiselect') {
          customValues[f.fieldKey] = rawStr
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        } else if (f.fieldType === 'select' && f.options) {
          const matchedOpt = f.options.find(
            (o) => o.value.toLowerCase() === rawStr.toLowerCase() || o.label.toLowerCase() === rawStr.toLowerCase()
          );
          customValues[f.fieldKey] = matchedOpt ? matchedOpt.value : rawStr;
        } else {
          customValues[f.fieldKey] = rawStr;
        }
      });

      dynamicPayload = buildLeadIndustryStoragePayload({
        config: industryConfig,
        subcategory: rowSubcategory,
        customValues,
      });
    }

    const effectiveOffering =
      dynamicPayload?.primaryOffering ||
      loanType ||
      (industryConfig?.categoryId === 'banking-finance' ? category : '');
    const effectiveAmount = dynamicPayload?.amount || amount;

    const data: LeadData = {
      fullName,
      name: fullName,
      email,
      mobile,
      city,
      state,
      address: getVal('address'),
      zipCode: getVal('zipCode'),
      message: getVal('message'),
      reason: getVal('reason'),
      ...(industryConfig
        ? Object.fromEntries(
            Object.entries(dynamicPayload || {}).filter(([, v]) => v !== undefined)
          )
        : {
            loanType,
            amount,
            loanAmount: amount,
            employmentType: getVal('employmentType'),
            monthlyIncome: getVal('monthlyIncome'),
            bankName: getVal('bankName'),
            accountHolder: getVal('accountHolder'),
            accountNumber: getVal('accountNumber'),
            ifsc: getVal('ifsc'),
            existingLoans: getVal('existingLoans'),
          }),
      source,
      status: 'New',
    };

    const resolvedRowCategory =
      (dynamicPayload?.primaryOffering as LeadCategory) ||
      (industryConfig?.categoryId as LeadCategory) ||
      category;

    return {
      rowNumber,
      raw: parts,
      category: resolvedRowCategory,
      fullName,
      email,
      mobile,
      loanType: effectiveOffering,
      amount: effectiveAmount,
      city,
      state,
      source,
      csvAgentHint,
      assignedAgentKey,
      isValid: errors.length === 0,
      errors,
      warnings,
      data,
    };
  });
}

export function applyAssignmentStrategy(params: {
  rows: PreparedImportRow[];
  strategy: AssignmentStrategy;
  singleAgentId: string;
  roundRobinAgentIds: string[];
  columnFallbackAgentId: string;
  agents: AgentOption[];
  manualOverrides: Record<number, string>;
}): PreparedImportRow[] {
  const {
    rows,
    strategy,
    singleAgentId,
    roundRobinAgentIds,
    columnFallbackAgentId,
    agents,
    manualOverrides,
  } = params;

  let rrCursor = 0;

  return rows.map((row) => {
    if (!row.isValid) {
      return { ...row, assignedAgentKey: '' };
    }

    let resolvedKey = '';
    if (strategy === 'single') {
      resolvedKey = singleAgentId;
    } else if (strategy === 'round-robin') {
      if (roundRobinAgentIds.length > 0) {
        resolvedKey = roundRobinAgentIds[rrCursor % roundRobinAgentIds.length];
        rrCursor++;
      }
    } else if (strategy === 'column') {
      const matched = row.csvAgentHint ? resolveAgentFromHint(row.csvAgentHint, agents) : undefined;
      resolvedKey = matched?.id || columnFallbackAgentId || '';
    } else if (strategy === 'manual') {
      resolvedKey = manualOverrides[row.rowNumber] ?? row.assignedAgentKey ?? '';
    } else if (strategy === 'unassigned') {
      resolvedKey = '';
    }

    return {
      ...row,
      assignedAgentKey: resolvedKey,
    };
  });
}

export async function executeBatchImportWithAssignment(params: {
  rows: PreparedImportRow[];
  agents: AgentOption[];
  brandContext?: { brandId: string; brandName: string };
  assigner?: { role?: 'admin' | 'manager' | 'superadmin'; name?: string; email?: string };
  skipInvalid?: boolean;
  onProgress?: (processed: number, total: number) => void;
}): Promise<BatchImportResult> {
  const { rows, agents, brandContext, assigner, skipInvalid = true, onProgress } = params;
  const auth = getAuth();
  const actor = assigner?.email || auth.currentUser?.email || 'Import Tool';
  const assignerRole = assigner?.role || 'admin';
  const assignerName = assigner?.name || actor;
  const agentMap = new Map(agents.map((a) => [a.id, a]));

  const targetRows = skipInvalid ? rows.filter((r) => r.isValid) : rows;
  const skippedCount = rows.length - targetRows.length;

  let importedCount = 0;
  let failedCount = 0;
  let unassignedCount = 0;
  const perAgentCounter = new Map<string, number>();

  for (let i = 0; i < targetRows.length; i++) {
    const row = targetRows[i];
    const now = new Date().toISOString();
    const agent = row.assignedAgentKey ? agentMap.get(row.assignedAgentKey) : undefined;

    const pipelineComment = agent
      ? `Lead imported and assigned to ${agent.name} (${agent.agentId})`
      : 'Lead imported via bulk import tool';

    const leadData: LeadData = {
      ...row.data,
      status: 'New',
      importedAt: now,
      leadOrigin: agent ? 'assigned' : 'import',
      createdByRole: assignerRole,
      createdByName: assignerName,
      updatedBy: actor,
      lastUpdated: now,
      ...(agent
        ? {
            assignedTo: agent.id,
            assignedToAgentId: agent.agentId,
            assignedToName: agent.name,
            assignedToEmail: agent.email,
            assignedAt: now,
            assignedBy: actor,
            assignedByRole: assignerRole,
            assignedByName: assignerName,
          }
        : {}),
      pipeline: [
        {
          status: 'New',
          date: now,
          comment: pipelineComment,
          updatedBy: actor,
        },
      ],
    };

    try {
      await saveLeadAsync(
        row.category,
        leadData,
        agent || brandContext
          ? {
              ...(agent ? { assignedTo: agent.id, assignedToAgentId: agent.agentId } : {}),
              ...(brandContext ? { brandId: brandContext.brandId, brandName: brandContext.brandName } : {}),
            }
          : undefined
      );
      importedCount++;
      if (agent) {
        perAgentCounter.set(agent.id, (perAgentCounter.get(agent.id) || 0) + 1);
      } else {
        unassignedCount++;
      }
    } catch (err) {
      console.error(`Failed importing row ${row.rowNumber}`, err);
      failedCount++;
    }

    onProgress?.(i + 1, targetRows.length);
  }

  const perAgentCounts = Array.from(perAgentCounter.entries())
    .map(([id, count]) => {
      const a = agentMap.get(id);
      return {
        agentId: id,
        agentCode: a?.agentId || '',
        name: a?.name || 'Unknown Agent',
        count,
      };
    })
    .sort((a, b) => b.count - a.count);

  return {
    importedCount,
    skippedCount,
    failedCount,
    unassignedCount,
    perAgentCounts,
  };
}
