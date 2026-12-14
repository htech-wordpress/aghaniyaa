export type CorporateWebhookFlow =
  | 'website'
  | 'job_application'
  | 'branches'
  | 'site_statistics'
  | 'contacts';

export interface WebhookDispatchResult {
  id: string;
  timestamp: string;
  mode: 'webhook' | 'standalone';
  delivered: boolean;
}

const WEBHOOK_URLS: Record<CorporateWebhookFlow, string> = {
  website: String(import.meta.env.VITE_WEBHOOK_WEBSITE_URL || '').trim(),
  job_application: String(import.meta.env.VITE_WEBHOOK_JOB_APPLICATION_URL || '').trim(),
  contacts: String(import.meta.env.VITE_WEBHOOK_CONTACTS_URL || '').trim(),
  branches: String(import.meta.env.VITE_WEBHOOK_BRANCHES_URL || '').trim(),
  site_statistics: String(import.meta.env.VITE_WEBHOOK_SITE_STATS_URL || '').trim(),
};

const WEBHOOK_SECRET = String(import.meta.env.VITE_WEBHOOK_SECRET || '').trim();
const STANDALONE_STORAGE_KEY = 'aghaniya_standalone_submissions';

export function resolveWebhookFlow(category: string): CorporateWebhookFlow {
  const normalized = category.trim().toLowerCase();
  if (normalized === 'careers' || normalized === 'job_application') {
    return 'job_application';
  }
  if (normalized === 'contact' || normalized === 'contacts') {
    return 'contacts';
  }
  return 'website';
}

export function getWebhookUrl(flow: CorporateWebhookFlow): string {
  return WEBHOOK_URLS[flow];
}

function generateReferenceId(): string {
  const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AGY-${Date.now().toString(36).toUpperCase()}-${randomPart}`;
}

function saveStandaloneRecord(record: Record<string, unknown>) {
  try {
    const existingRaw = localStorage.getItem(STANDALONE_STORAGE_KEY);
    const existing: unknown[] = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
    const next = [record, ...existing].slice(0, 50);
    localStorage.setItem(STANDALONE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable (e.g. private browsing quota); safe to ignore in fallback mode
  }
}

export async function sendWebhookSubmission(
  category: string,
  data: Record<string, unknown>
): Promise<WebhookDispatchResult> {
  const flow = resolveWebhookFlow(category);
  const url = getWebhookUrl(flow);
  const id = generateReferenceId();
  const timestamp = new Date().toISOString();

  const payload = {
    id,
    event: `${flow}.submitted`,
    flow,
    category,
    timestamp,
    source: 'aghaniya-corporate-site',
    data,
  };

  if (!url) {
    // Graceful standalone fallback when no webhook endpoint is connected
    saveStandaloneRecord(payload);
    return {
      id,
      timestamp,
      mode: 'standalone',
      delivered: false,
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Webhook-Flow': flow,
    'X-Webhook-Event': `${flow}.submitted`,
  };
  if (WEBHOOK_SECRET) {
    headers['X-Webhook-Secret'] = WEBHOOK_SECRET;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Webhook delivery failed (${response.status} ${response.statusText})`);
  }

  return {
    id,
    timestamp,
    mode: 'webhook',
    delivered: true,
  };
}

export async function fetchWebhookData<T>(
  flow: Extract<CorporateWebhookFlow, 'branches' | 'site_statistics'>,
  fallback: T
): Promise<T> {
  const url = getWebhookUrl(flow);
  if (!url) {
    return fallback;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Webhook-Flow': flow,
    };
    if (WEBHOOK_SECRET) {
      headers['X-Webhook-Secret'] = WEBHOOK_SECRET;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      return fallback;
    }

    const json = (await response.json()) as { data?: T } | T;
    if (json && typeof json === 'object' && 'data' in json && json.data !== undefined) {
      return json.data;
    }
    return (json as T) ?? fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
