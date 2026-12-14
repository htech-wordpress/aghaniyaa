import { child, get, ref, set } from 'firebase/database';
import type { BrandRecord } from './brands';
import { getDatabaseInstance } from './firebase';

export type WebhookFlowKey =
  | 'website'
  | 'job_application'
  | 'contacts';

export interface WebhookFlowConfig {
  enabled: boolean;
  webhookUrl: string;
  corporateEndpointUrl: string;
  method: 'POST' | 'PUT';
  secret: string;
  lastTestedAt?: string;
  lastStatus?: 'idle' | 'success' | 'error';
  lastStatusCode?: number;
  lastMessage?: string;
}

export type WebhookSettings = Record<WebhookFlowKey, WebhookFlowConfig>;

export interface WebhookDeliveryLog {
  id: string;
  brandId?: string;
  flow: WebhookFlowKey;
  event: string;
  targetUrl: string;
  status: 'success' | 'error';
  statusCode?: number;
  message: string;
  durationMs: number;
  timestamp: string;
}

export interface WebhookFlowMeta {
  key: WebhookFlowKey;
  title: string;
  description: string;
  envVarName: string;
  directionLabel: string;
  events: string[];
  samplePayload: Record<string, unknown>;
}

export interface WebhookBrandContext {
  brandId?: string;
  brandName?: string;
  brandCode?: string;
}

export const WEBHOOK_FLOW_METADATA: WebhookFlowMeta[] = [
  {
    key: 'website',
    title: 'Website Leads Webhook',
    description:
      'Connects corporate loan applications, credit card leads, and Become DSA inquiries with the admin pipeline.',
    envVarName: 'VITE_WEBHOOK_WEBSITE_URL',
    directionLabel: 'Corporate Forms ↔ Admin Leads',
    events: ['website.submitted', 'lead.created', 'lead.updated', 'lead.assigned'],
    samplePayload: {
      event: 'website.submitted',
      flow: 'website',
      category: 'home-loan',
      data: { fullName: 'Rahul Sharma', mobile: '9876543210', loanAmount: '2500000' },
    },
  },
  {
    key: 'job_application',
    title: 'Job Applications Webhook',
    description:
      'Connects corporate Careers applications and HR candidate status updates.',
    envVarName: 'VITE_WEBHOOK_JOB_APPLICATION_URL',
    directionLabel: 'Careers Page ↔ Job Applications',
    events: ['job_application.submitted', 'lead.created', 'lead.updated', 'lead.assigned'],
    samplePayload: {
      event: 'job_application.submitted',
      flow: 'job_application',
      category: 'careers',
      data: { fullName: 'Anita Verma', email: 'anita@example.com', department: 'Operations' },
    },
  },
  {
    key: 'contacts',
    title: 'Contacts Webhook',
    description:
      'Connects corporate Contact Us page inquiries, support requests, and status transitions.',
    envVarName: 'VITE_WEBHOOK_CONTACTS_URL',
    directionLabel: 'Contact Page ↔ Contact Inquiries',
    events: ['contacts.submitted', 'lead.created', 'lead.updated', 'lead.assigned'],
    samplePayload: {
      event: 'contacts.submitted',
      flow: 'contacts',
      category: 'contact',
      data: { name: 'Vikram Patel', email: 'vikram@example.com', reason: 'loan-inquiry' },
    },
  },
];

function createEmptyFlowConfig(): WebhookFlowConfig {
  return {
    enabled: false,
    webhookUrl: '',
    corporateEndpointUrl: '',
    method: 'POST',
    secret: '',
    lastStatus: 'idle',
  };
}

export const defaultWebhookSettings: WebhookSettings = {
  website: createEmptyFlowConfig(),
  job_application: createEmptyFlowConfig(),
  contacts: createEmptyFlowConfig(),
};

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function resolveWebhookPaths(brandId?: string) {
  const isScoped = Boolean(brandId && brandId !== 'all' && brandId !== 'global');
  return {
    isScoped,
    settingsPath: isScoped ? `brands/${brandId}/webhooks` : 'settings/webhooks',
    logsPath: isScoped ? `brands/${brandId}/webhookLogs` : 'settings/webhookLogs',
  };
}

export function normalizeWebhookSettings(raw?: Partial<WebhookSettings> | null): WebhookSettings {
  return {
    website: { ...createEmptyFlowConfig(), ...(raw?.website || {}) },
    job_application: { ...createEmptyFlowConfig(), ...(raw?.job_application || {}) },
    contacts: { ...createEmptyFlowConfig(), ...(raw?.contacts || {}) },
  };
}

export async function getWebhookSettings(brandId?: string): Promise<WebhookSettings> {
  const db = getDatabaseInstance();
  if (!db) return defaultWebhookSettings;

  const { settingsPath } = resolveWebhookPaths(brandId);
  const snap = await get(child(ref(db), settingsPath));
  if (!snap.exists()) return defaultWebhookSettings;
  return normalizeWebhookSettings(snap.val() as Partial<WebhookSettings>);
}

export async function getBrandWebhookSettings(brandId: string): Promise<WebhookSettings> {
  return getWebhookSettings(brandId);
}

export async function saveWebhookSettings(settings: WebhookSettings, brandId?: string): Promise<void> {
  const db = getDatabaseInstance();
  if (!db) throw new Error('Database not initialized');

  const { settingsPath } = resolveWebhookPaths(brandId);
  const sanitized: Record<string, unknown> = {};
  for (const key of Object.keys(defaultWebhookSettings) as WebhookFlowKey[]) {
    sanitized[key] = stripUndefined(settings[key] as unknown as Record<string, unknown>);
  }
  await set(child(ref(db), settingsPath), sanitized);
}

export async function getWebhookLogs(brandId?: string): Promise<WebhookDeliveryLog[]> {
  const db = getDatabaseInstance();
  if (!db) return [];

  const { logsPath } = resolveWebhookPaths(brandId);
  try {
    const snap = await get(child(ref(db), logsPath));
    if (!snap.exists()) return [];
    const val = snap.val();
    return Array.isArray(val) ? (val as WebhookDeliveryLog[]) : [];
  } catch {
    return [];
  }
}

async function appendWebhookLog(log: WebhookDeliveryLog, brandId?: string): Promise<void> {
  const db = getDatabaseInstance();
  if (!db) return;

  const { logsPath } = resolveWebhookPaths(brandId);
  try {
    const current = await getWebhookLogs(brandId);
    const next = [log, ...current].slice(0, 25);
    await set(
      child(ref(db), logsPath),
      next.map((item) => stripUndefined(item as unknown as Record<string, unknown>))
    );
  } catch {
    // Logging should never block operational flows
  }
}

export function resolveLeadWebhookFlow(category: string): WebhookFlowKey {
  const normalized = category.trim().toLowerCase();
  if (normalized === 'careers') return 'job_application';
  if (normalized === 'contact') return 'contacts';
  return 'website';
}

export async function sendWebhookRequest(
  flow: WebhookFlowKey,
  config: WebhookFlowConfig,
  event: string,
  data: unknown,
  brandContext?: WebhookBrandContext
): Promise<WebhookDeliveryLog> {
  const startedAt = Date.now();
  const timestamp = new Date().toISOString();
  const targetUrl = config.webhookUrl.trim();
  const brandId = brandContext?.brandId && brandContext.brandId !== 'global' ? brandContext.brandId : undefined;

  if (!targetUrl) {
    return {
      id: `${Date.now()}`,
      ...(brandId ? { brandId } : {}),
      flow,
      event,
      targetUrl: '',
      status: 'error',
      message: 'No webhook URL configured.',
      durationMs: 0,
      timestamp,
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Webhook-Flow': flow,
    'X-Webhook-Event': event,
  };
  if (brandId) headers['X-Brand-Id'] = brandId;
  if (brandContext?.brandCode) headers['X-Brand-Code'] = brandContext.brandCode;
  if (config.secret.trim()) {
    headers['X-Webhook-Secret'] = config.secret.trim();
  }

  try {
    const response = await fetch(targetUrl, {
      method: config.method || 'POST',
      headers,
      body: JSON.stringify({
        event,
        flow,
        timestamp,
        source: 'aghaniya-admin',
        ...(brandId
          ? {
              brandId,
              brandName: brandContext?.brandName || '',
              brandCode: brandContext?.brandCode || '',
            }
          : {}),
        data,
      }),
    });

    const durationMs = Date.now() - startedAt;
    const log: WebhookDeliveryLog = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...(brandId ? { brandId } : {}),
      flow,
      event,
      targetUrl,
      status: response.ok ? 'success' : 'error',
      statusCode: response.status,
      message: response.ok
        ? `HTTP ${response.status} OK`
        : `HTTP ${response.status} ${response.statusText}`,
      durationMs,
      timestamp,
    };

    await appendWebhookLog(log, brandId);
    return log;
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const errMsg = err instanceof Error ? err.message : 'Network or CORS error';
    const log: WebhookDeliveryLog = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...(brandId ? { brandId } : {}),
      flow,
      event,
      targetUrl,
      status: 'error',
      message: `${errMsg} (check endpoint reachability / CORS headers)`,
      durationMs,
      timestamp,
    };

    await appendWebhookLog(log, brandId);
    return log;
  }
}

export async function dispatchWebhookEvent(
  flow: WebhookFlowKey,
  event: string,
  data: unknown,
  brandContext?: WebhookBrandContext
): Promise<void> {
  try {
    const scopedBrandId =
      brandContext?.brandId && brandContext.brandId !== 'all' && brandContext.brandId !== 'global'
        ? brandContext.brandId
        : undefined;

    let targetScopeId = scopedBrandId;
    let settings = scopedBrandId ? await getWebhookSettings(scopedBrandId) : defaultWebhookSettings;
    let config = settings[flow];

    // Fallback to global webhook settings if brand doesn't have an active flow override
    if (!config?.enabled || !config.webhookUrl.trim()) {
      const globalSettings = await getWebhookSettings('global');
      if (globalSettings[flow]?.enabled && globalSettings[flow].webhookUrl.trim()) {
        settings = globalSettings;
        config = globalSettings[flow];
        targetScopeId = undefined;
      } else {
        return;
      }
    }

    const log = await sendWebhookRequest(flow, config, event, data, brandContext);
    const updatedFlow: WebhookFlowConfig = {
      ...config,
      lastTestedAt: log.timestamp,
      lastStatus: log.status,
      ...(log.statusCode !== undefined ? { lastStatusCode: log.statusCode } : {}),
      lastMessage: log.message,
    };

    await saveWebhookSettings(
      {
        ...settings,
        [flow]: updatedFlow,
      },
      targetScopeId
    );
  } catch (err) {
    console.warn(`Webhook dispatch skipped for ${flow}:${event}`, err);
  }
}

export function buildCorporateWebhookEnvSnippet(
  settings: WebhookSettings,
  brand?: BrandRecord | null
): string {
  const lines = WEBHOOK_FLOW_METADATA.map((meta) => {
    const cfg = settings[meta.key];
    const url = (cfg.corporateEndpointUrl || cfg.webhookUrl || '').trim();
    return `${meta.envVarName}=${cfg.enabled ? url : ''}`;
  });
  const sharedSecret =
    settings.website.secret ||
    settings.contacts.secret ||
    settings.job_application.secret ||
    '';

  const brandHeader = brand
    ? [
        `# Corporate Site Webhook Configuration — ${brand.name} (${brand.code})`,
        `VITE_BRAND_ID=${brand.id}`,
        `VITE_BRAND_CODE=${brand.code}`,
      ]
    : ['# Corporate Site (aghaniya-user) Webhook Configuration (Global)'];

  return [...brandHeader, ...lines, `VITE_WEBHOOK_SECRET=${sharedSecret}`].join('\n');
}
