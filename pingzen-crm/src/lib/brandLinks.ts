import type { BrandRecord } from './brands';

export type BrandFormHrefFlow = 'website' | 'meta_ads' | 'contacts' | 'job_application';

export interface BrandHrefFlowMeta {
  key: BrandFormHrefFlow;
  title: string;
  description: string;
  envVarName: string;
}

export const BRAND_HREF_FLOW_METADATA: BrandHrefFlowMeta[] = [
  {
    key: 'website',
    title: 'Website Lead Form',
    description:
      'Full brand lead capture with mandatory basic contact/address details and brand category fields.',
    envVarName: 'VITE_WEBSITE_LEAD_HREF',
  },
  {
    key: 'meta_ads',
    title: 'Meta Ads Short Form (2–3 Steps)',
    description:
      'High-converting mobile-first Meta/Instagram Ads form capturing Name, Mobile Number, and category questions in 2 or 3 quick steps.',
    envVarName: 'VITE_META_ADS_LEAD_HREF',
  },
  {
    key: 'contacts',
    title: 'Contact Inquiry Form',
    description:
      'Public Contact Us page form capturing mandatory contact & address details plus inquiry message.',
    envVarName: 'VITE_CONTACT_HREF',
  },
  {
    key: 'job_application',
    title: 'Careers / Job Application Form',
    description:
      'Public Careers application form capturing mandatory contact & address details plus role/experience.',
    envVarName: 'VITE_CAREERS_HREF',
  },
];

export function buildBrandFormHref(
  brand: { id?: string; code?: string; metaFormSteps?: 2 | 3 } | null | undefined,
  flow: BrandFormHrefFlow = 'website',
  baseOrigin?: string,
  embed = false,
  metaStepsOverride?: 2 | 3
): string {
  const key = (brand?.code || brand?.id || '').trim();
  if (!key) return '';
  const origin = (
    baseOrigin ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://aghaniya.web.app')
  ).replace(/\/+$/, '');

  const params = new URLSearchParams();
  if (flow === 'meta_ads') {
    params.set('flow', 'meta');
    const steps = metaStepsOverride ?? brand?.metaFormSteps;
    if (steps === 2 || steps === 3) {
      params.set('steps', String(steps));
    }
  } else if (flow !== 'website') {
    params.set('flow', flow);
  }
  if (embed) params.set('embed', '1');
  const query = params.toString();
  return `${origin}/apply/${encodeURIComponent(key)}${query ? `?${query}` : ''}`;
}

export function buildBrandFormHtmlLink(
  brand: { id?: string; code?: string; name?: string; metaFormSteps?: 2 | 3 } | null | undefined,
  flow: BrandFormHrefFlow = 'website',
  baseOrigin?: string,
  metaStepsOverride?: 2 | 3
): string {
  const href = buildBrandFormHref(brand, flow, baseOrigin, false, metaStepsOverride);
  if (!href) return '';
  const label =
    flow === 'meta_ads'
      ? `Get Quick Callback${brand?.name ? ` — ${brand.name}` : ''}`
      : flow === 'contacts'
        ? `Contact ${brand?.name || 'Us'}`
        : flow === 'job_application'
          ? `Apply for Careers at ${brand?.name || 'Us'}`
          : `Apply Now${brand?.name ? ` — ${brand.name}` : ''}`;
  return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

export function buildBrandFormIframeSnippet(
  brand: { id?: string; code?: string; metaFormSteps?: 2 | 3 } | null | undefined,
  flow: BrandFormHrefFlow = 'website',
  baseOrigin?: string,
  metaStepsOverride?: 2 | 3
): string {
  const embedSrc = buildBrandFormHref(brand, flow, baseOrigin, true, metaStepsOverride);
  if (!embedSrc) return '';
  const height = flow === 'meta_ads' ? 620 : 780;
  return `<iframe src="${embedSrc}" title="Lead Inquiry Form" width="100%" height="${height}" style="border:0;border-radius:12px;" loading="lazy"></iframe>`;
}

export function buildCorporateLinksEnvSnippet(brand?: BrandRecord | null): string {
  if (!brand) {
    return [
      '# Corporate Site Hosted Lead Form Links (href)',
      'VITE_WEBSITE_LEAD_HREF=',
      'VITE_META_ADS_LEAD_HREF=',
      'VITE_CONTACT_HREF=',
      'VITE_CAREERS_HREF=',
    ].join('\n');
  }

  return [
    `# Corporate Site Hosted Lead Form Links — ${brand.name} (${brand.code})`,
    `VITE_BRAND_ID=${brand.id}`,
    `VITE_BRAND_CODE=${brand.code}`,
    `VITE_WEBSITE_LEAD_HREF=${buildBrandFormHref(brand, 'website')}`,
    `VITE_META_ADS_LEAD_HREF=${buildBrandFormHref(brand, 'meta_ads')}`,
    `VITE_CONTACT_HREF=${buildBrandFormHref(brand, 'contacts')}`,
    `VITE_CAREERS_HREF=${buildBrandFormHref(brand, 'job_application')}`,
  ].join('\n');
}
