export type LeadFormHrefFlow = 'website' | 'meta_ads' | 'job_application' | 'contacts';

export type LeadFormMode = 'iframe' | 'link' | 'webhook' | 'standalone';

export type LeadFormPrefill = Partial<
  Record<
    | 'fullName'
    | 'email'
    | 'mobile'
    | 'address'
    | 'country'
    | 'state'
    | 'city'
    | 'reason'
    | 'subject'
    | 'position'
    | 'experience'
    | 'portfolioUrl',
    string
  >
>;

export interface ResolvedLeadFormConfig {
  flow: LeadFormHrefFlow;
  mode: LeadFormMode;
  href: string;
  embedUrl: string;
  webhookUrl: string;
  label?: string;
  title?: string;
  height?: string;
}

const LEAD_FORM_INPUTS: Record<LeadFormHrefFlow, string> = {
  website: String(import.meta.env.VITE_WEBSITE_LEAD_HREF || '').trim(),
  meta_ads: String(import.meta.env.VITE_META_ADS_LEAD_HREF || '').trim(),
  job_application: String(import.meta.env.VITE_CAREERS_HREF || '').trim(),
  contacts: String(import.meta.env.VITE_CONTACT_HREF || '').trim(),
};

const WEBHOOK_INPUTS: Record<LeadFormHrefFlow, string> = {
  website: String(
    import.meta.env.VITE_WEBHOOK_WEBSITE_URL || import.meta.env.VITE_WEBSITE_WEBHOOK_URL || ''
  ).trim(),
  meta_ads: String(
    import.meta.env.VITE_WEBHOOK_META_ADS_URL || import.meta.env.VITE_META_ADS_WEBHOOK_URL || ''
  ).trim(),
  job_application: String(
    import.meta.env.VITE_WEBHOOK_JOB_APPLICATION_URL || import.meta.env.VITE_CAREERS_WEBHOOK_URL || ''
  ).trim(),
  contacts: String(
    import.meta.env.VITE_WEBHOOK_CONTACTS_URL || import.meta.env.VITE_CONTACT_WEBHOOK_URL || ''
  ).trim(),
};

export const WEBHOOK_SECRET = String(import.meta.env.VITE_WEBHOOK_SECRET || '').trim();

const STANDALONE_STORAGE_KEY = 'aghaniya_standalone_submissions';

const DEFAULT_LINK_LABELS: Record<LeadFormHrefFlow, string> = {
  website: 'Apply Now',
  meta_ads: 'Get Quick Callback',
  contacts: 'Open Contact Form',
  job_application: 'Apply for Careers',
};

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/');
}

function getHtmlAttribute(tag: string, attr: string): string {
  const match = tag.match(new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim();
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function looksLikeWebhookUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (lower.startsWith('webhook:')) return true;
  if (lower.includes('/apply/')) return false;

  return (
    lower.includes('webhook') ||
    lower.includes('/hooks/') ||
    lower.includes('hooks.zapier.com') ||
    lower.includes('hook.') && lower.includes('make.com') ||
    lower.includes('script.google.com/macros') ||
    lower.includes('formspree.io/f/') ||
    lower.includes('api.web3forms.com') ||
    lower.includes('cloudfunctions.net') ||
    lower.includes('/api/leads') ||
    lower.includes('/api/contact')
  );
}

function appendQueryParams(
  rawUrl: string,
  extraParams: Record<string, string | undefined>,
  overrideKeys: string[] = ['embed']
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || !isSafeUrl(trimmed)) return '';

  try {
    const isAbsolute = /^https?:\/\//i.test(trimmed);
    const parsed = isAbsolute
      ? new URL(trimmed)
      : new URL(trimmed, 'https://aghaniyaenterprises.com');

    Object.entries(extraParams).forEach(([key, value]) => {
      const normalized = typeof value === 'string' ? value.trim() : '';
      if (!normalized) return;
      if (!parsed.searchParams.has(key) || overrideKeys.includes(key)) {
        parsed.searchParams.set(key, normalized);
      }
    });

    if (isAbsolute) {
      return parsed.toString();
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return trimmed;
  }
}

function stripEmbedParam(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || !isSafeUrl(trimmed)) return '';

  try {
    const isAbsolute = /^https?:\/\//i.test(trimmed);
    const parsed = isAbsolute
      ? new URL(trimmed)
      : new URL(trimmed, 'https://aghaniyaenterprises.com');
    parsed.searchParams.delete('embed');

    if (isAbsolute) {
      return parsed.toString();
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return trimmed;
  }
}

function normalizeIframeHeight(rawHeight: string): string | undefined {
  const trimmed = rawHeight.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) return `${trimmed}px`;
  if (/^\d+(px|rem|vh)$/.test(trimmed)) return trimmed;
  return undefined;
}

export function resolveLeadFormConfig(
  flow: LeadFormHrefFlow = 'website',
  prefill?: LeadFormPrefill
): ResolvedLeadFormConfig {
  const rawInput =
    LEAD_FORM_INPUTS[flow] || (flow === 'website' ? LEAD_FORM_INPUTS.meta_ads : '');
  const explicitWebhook =
    WEBHOOK_INPUTS[flow] || (flow === 'website' ? WEBHOOK_INPUTS.meta_ads : '');

  // 1. HTML <iframe> snippet pasted directly into env
  if (/<iframe\b/i.test(rawInput)) {
    const rawSrc = getHtmlAttribute(rawInput, 'src');
    if (isSafeUrl(rawSrc)) {
      const embedUrl = appendQueryParams(rawSrc, prefill || {}, []);
      const href = stripEmbedParam(embedUrl) || embedUrl;
      return {
        flow,
        mode: 'iframe',
        href,
        embedUrl,
        webhookUrl: '',
        title: getHtmlAttribute(rawInput, 'title') || undefined,
        height: normalizeIframeHeight(getHtmlAttribute(rawInput, 'height')),
      };
    }
  }

  // 2. HTML <a href="...">Label</a> snippet pasted directly into env
  const anchorMatch = rawInput.match(/<a\b([^>]*)>([\s\S]*?)<\/a>/i);
  if (anchorMatch) {
    const rawHref = getHtmlAttribute(anchorMatch[0], 'href');
    if (isSafeUrl(rawHref)) {
      const href = appendQueryParams(rawHref, prefill || {}, []);
      const label = stripTags(anchorMatch[2]) || DEFAULT_LINK_LABELS[flow];
      return {
        flow,
        mode: 'link',
        href,
        embedUrl: '',
        webhookUrl: '',
        label,
      };
    }
  }

  // 3. Explicit link: prefix for plain URLs intended as external CTA links
  if (rawInput.toLowerCase().startsWith('link:')) {
    const rawHref = rawInput.slice('link:'.length).trim();
    if (isSafeUrl(rawHref)) {
      return {
        flow,
        mode: 'link',
        href: appendQueryParams(rawHref, prefill || {}, []),
        embedUrl: '',
        webhookUrl: '',
        label: DEFAULT_LINK_LABELS[flow],
      };
    }
  }

  // 4. Webhook URL (via webhook: prefix, heuristic match, or dedicated VITE_WEBHOOK_*_URL)
  if (rawInput.toLowerCase().startsWith('webhook:')) {
    const webhookUrl = rawInput.slice('webhook:'.length).trim();
    if (isSafeUrl(webhookUrl)) {
      return { flow, mode: 'webhook', href: '', embedUrl: '', webhookUrl };
    }
  }

  if (rawInput && isSafeUrl(rawInput) && looksLikeWebhookUrl(rawInput)) {
    return { flow, mode: 'webhook', href: '', embedUrl: '', webhookUrl: rawInput };
  }

  // 5. Plain hosted form URL (e.g. https://app.pingzen.in/apply/TEN-AEL-004?flow=contacts)
  if (rawInput && isSafeUrl(rawInput)) {
    const href = appendQueryParams(stripEmbedParam(rawInput) || rawInput, prefill || {}, []);
    const embedUrl = appendQueryParams(href, { embed: '1' });
    return {
      flow,
      mode: 'iframe',
      href,
      embedUrl,
      webhookUrl: '',
    };
  }

  // 6. Dedicated webhook env fallback when no HREF/HTML form is set
  if (explicitWebhook && isSafeUrl(explicitWebhook)) {
    return {
      flow,
      mode: 'webhook',
      href: '',
      embedUrl: '',
      webhookUrl: explicitWebhook,
    };
  }

  return {
    flow,
    mode: 'standalone',
    href: '',
    embedUrl: '',
    webhookUrl: '',
  };
}

export function resolveWebhookFlow(category: string): LeadFormHrefFlow {
  const normalized = category.trim().toLowerCase();
  if (normalized === 'careers' || normalized === 'job_application') {
    return 'job_application';
  }
  if (normalized === 'contact' || normalized === 'contacts') {
    return 'contacts';
  }
  if (normalized === 'meta_ads' || normalized === 'meta') {
    return 'meta_ads';
  }
  return 'website';
}

export function getLeadFormHref(
  flow: LeadFormHrefFlow = 'website',
  prefill?: LeadFormPrefill
): string {
  return resolveLeadFormConfig(flow, prefill).href;
}

export function getLeadFormEmbedUrl(
  flow: LeadFormHrefFlow = 'website',
  prefill?: LeadFormPrefill
): string {
  return resolveLeadFormConfig(flow, prefill).embedUrl;
}

function generateReferenceId(): string {
  const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AGY-${Date.now().toString(36).toUpperCase()}-${randomPart}`;
}

export function recordStandaloneSubmission(
  category: string,
  data: Record<string, unknown>
): { id: string; timestamp: string } {
  const id = generateReferenceId();
  const timestamp = new Date().toISOString();

  try {
    const existingRaw = localStorage.getItem(STANDALONE_STORAGE_KEY);
    const existing: unknown[] = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
    const next = [{ id, category, timestamp, data }, ...existing].slice(0, 50);
    localStorage.setItem(STANDALONE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable in restricted browsing contexts; safe to ignore
  }

  return { id, timestamp };
}
