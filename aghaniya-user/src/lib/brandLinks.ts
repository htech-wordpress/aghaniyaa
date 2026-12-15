export type LeadFormHrefFlow = 'website' | 'meta_ads' | 'job_application' | 'contacts';

const LEAD_FORM_HREFS: Record<LeadFormHrefFlow, string> = {
  website: String(import.meta.env.VITE_WEBSITE_LEAD_HREF || '').trim(),
  meta_ads: String(import.meta.env.VITE_META_ADS_LEAD_HREF || '').trim(),
  job_application: String(import.meta.env.VITE_CAREERS_HREF || '').trim(),
  contacts: String(import.meta.env.VITE_CONTACT_HREF || '').trim(),
};

const STANDALONE_STORAGE_KEY = 'aghaniya_standalone_submissions';

export function getLeadFormHref(flow: LeadFormHrefFlow = 'website'): string {
  return LEAD_FORM_HREFS[flow];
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
