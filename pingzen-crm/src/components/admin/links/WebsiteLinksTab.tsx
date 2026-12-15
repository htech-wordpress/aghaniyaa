import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  Link2,
  Mail,
  Megaphone,
} from 'lucide-react';
import { FormField } from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  NativeSelect,
} from '@/components/ui';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import { syncAllPublicBrandsAsync } from '@/lib/brands';
import { syncPublicBrandConfigAsync } from '@/lib/industryConfig';
import {
  BRAND_HREF_FLOW_METADATA,
  buildBrandFormHref,
  buildBrandFormHtmlLink,
  buildBrandFormIframeSnippet,
  buildCorporateLinksEnvSnippet,
  type BrandFormHrefFlow,
} from '@/lib/brandLinks';

const HREF_FLOW_ICONS: Record<BrandFormHrefFlow, typeof Globe> = {
  website: Globe,
  meta_ads: Megaphone,
  job_application: Briefcase,
  contacts: Mail,
};

export function WebsiteLinksTab() {
  const toast = useToast();
  const { brands, activeBrandId } = useBrand();
  const [searchParams] = useSearchParams();

  const queryBrandId = searchParams.get('brandId') || '';
  const [manualBrandId, setManualBrandId] = useState<string>('');

  const selectedBrandId = useMemo(() => {
    if (manualBrandId && brands.some((b) => b.id === manualBrandId)) {
      return manualBrandId;
    }
    if (queryBrandId && brands.some((b) => b.id === queryBrandId)) {
      return queryBrandId;
    }
    if (activeBrandId !== 'all' && brands.some((b) => b.id === activeBrandId)) {
      return activeBrandId;
    }
    return brands[0]?.id || '';
  }, [activeBrandId, brands, manualBrandId, queryBrandId]);

  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  const [copiedEnv, setCopiedEnv] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [metaStepsOverrideByBrand, setMetaStepsOverrideByBrand] = useState<Record<string, 2 | 3>>({});

  const metaStepsChoice: 2 | 3 = selectedBrand
    ? (metaStepsOverrideByBrand[selectedBrand.id] ?? (selectedBrand.metaFormSteps === 3 ? 3 : 2))
    : 2;

  // Ensure existing brands & category configs have sanitized public snapshots synced for /apply/:brandKey
  useEffect(() => {
    if (brands.length === 0) return;
    void syncAllPublicBrandsAsync(brands);
    void Promise.all(
      brands.map((b) =>
        b.category ? syncPublicBrandConfigAsync(b.id, b.category) : Promise.resolve()
      )
    );
  }, [brands]);

  const handleCopySnippet = async (key: string, value: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`Copied ${label}`);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000);
    } catch {
      toast.error('Clipboard access unavailable');
    }
  };

  const handleCopyEnv = async () => {
    const snippet = buildCorporateLinksEnvSnippet(selectedBrand);
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedEnv(true);
      toast.success(
        selectedBrand
          ? `Copied .env form links for ${selectedBrand.name}`
          : 'Copied .env form link template'
      );
      setTimeout(() => setCopiedEnv(false), 2000);
    } catch {
      toast.error('Clipboard access unavailable');
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-primary" />
              Website &amp; Ad Lead Form Links (href)
            </CardTitle>
            <CardDescription>
              Share direct links or paste an HTML &lt;a href="..."&gt; tag into any brand&apos;s website index.html or Meta Ads CTA to collect leads directly into this CRM.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedBrand && <Badge variant="success">Ready for {selectedBrand.code}</Badge>}
            <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyEnv()}>
              {copiedEnv ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              Copy Corporate .env
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between rounded-lg border border-border bg-muted/30 p-4">
            <FormField
              label="Target Brand"
              htmlFor="links-brand-select"
              description="Form links and embed snippets below apply to this brand workspace."
              className="w-full sm:max-w-md"
            >
              <NativeSelect
                id="links-brand-select"
                value={selectedBrandId}
                onChange={(e) => setManualBrandId(e.target.value)}
              >
                {brands.length === 0 && <option value="">No brands configured</option>}
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code}) — {b.status}
                  </option>
                ))}
              </NativeSelect>
            </FormField>

            <Button variant="outline" size="sm" asChild>
              <Link to="/brands">
                <Layers className="h-4 w-4" />
                Manage Brands
              </Link>
            </Button>
          </div>

          {brands.length === 0 && (
            <div className="rounded-lg border border-warning/30 bg-warning-subtle/40 px-4 py-3 text-xs text-foreground">
              No brands created yet.{' '}
              <Link to="/brands" className="font-semibold text-primary underline">
                Create your first brand
              </Link>{' '}
              to generate a brand-specific website lead form href link.
            </div>
          )}

          {selectedBrand ? (
            <div className="space-y-3">
              {BRAND_HREF_FLOW_METADATA.map((meta) => {
                const Icon = HREF_FLOW_ICONS[meta.key];
                const isMeta = meta.key === 'meta_ads';
                const hrefUrl = buildBrandFormHref(
                  selectedBrand,
                  meta.key,
                  undefined,
                  false,
                  isMeta ? metaStepsChoice : undefined
                );
                const htmlTag = buildBrandFormHtmlLink(
                  selectedBrand,
                  meta.key,
                  undefined,
                  isMeta ? metaStepsChoice : undefined
                );
                const iframeTag = buildBrandFormIframeSnippet(
                  selectedBrand,
                  meta.key,
                  undefined,
                  isMeta ? metaStepsChoice : undefined
                );

                return (
                  <div
                    key={meta.key}
                    className={`rounded-xl border p-4 space-y-3 ${
                      isMeta ? 'border-primary/30 bg-primary/[0.02]' : 'border-border bg-card'
                    }`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">{meta.title}</span>
                            <Badge variant="info" className="text-[11px]">
                              {selectedBrand.code}
                            </Badge>
                            {isMeta && (
                              <Badge variant="success" className="text-[11px]">
                                {metaStepsChoice}-Step Ads Funnel
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">{meta.description}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
                        {isMeta && (
                          <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                setMetaStepsOverrideByBrand((prev) => ({
                                  ...prev,
                                  [selectedBrand.id]: 2,
                                }))
                              }
                              className={`rounded px-2 py-1 font-medium transition-colors ${
                                metaStepsChoice === 2
                                  ? 'bg-background text-foreground shadow-sm'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              2 Steps
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setMetaStepsOverrideByBrand((prev) => ({
                                  ...prev,
                                  [selectedBrand.id]: 3,
                                }))
                              }
                              className={`rounded px-2 py-1 font-medium transition-colors ${
                                metaStepsChoice === 3
                                  ? 'bg-background text-foreground shadow-sm'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              3 Steps
                            </button>
                          </div>
                        )}
                        <Button variant="outline" size="sm" asChild>
                          <a href={hrefUrl} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3.5 w-3.5" />
                            Open Live Form
                          </a>
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                      <FormField label="Direct Form Link (href URL)" htmlFor={`href-${meta.key}`}>
                        <div className="flex gap-2">
                          <Input
                            id={`href-${meta.key}`}
                            readOnly
                            value={hrefUrl}
                            className="font-mono text-xs"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void handleCopySnippet(`href-${meta.key}`, hrefUrl, `${meta.title} URL`)
                            }
                          >
                            {copiedKey === `href-${meta.key}` ? (
                              <Check className="h-3.5 w-3.5 text-success" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            Copy
                          </Button>
                        </div>
                      </FormField>

                      <FormField
                        label="HTML Anchor Snippet (for brand index.html)"
                        htmlFor={`html-${meta.key}`}
                      >
                        <div className="flex gap-2">
                          <Input
                            id={`html-${meta.key}`}
                            readOnly
                            value={htmlTag}
                            className="font-mono text-xs"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void handleCopySnippet(
                                `html-${meta.key}`,
                                htmlTag,
                                `${meta.title} HTML tag`
                              )
                            }
                          >
                            {copiedKey === `html-${meta.key}` ? (
                              <Check className="h-3.5 w-3.5 text-success" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            Copy
                          </Button>
                        </div>
                      </FormField>
                    </div>

                    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs">
                      <code className="truncate font-mono text-[11px] text-muted-foreground">
                        {iframeTag}
                      </code>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="shrink-0 self-end sm:self-center"
                        onClick={() =>
                          void handleCopySnippet(
                            `iframe-${meta.key}`,
                            iframeTag,
                            `${meta.title} iframe`
                          )
                        }
                      >
                        {copiedKey === `iframe-${meta.key}` ? (
                          <Check className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <Code2 className="h-3.5 w-3.5" />
                        )}
                        Copy &lt;iframe&gt;
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Select a specific brand above to generate its Website &amp; Meta Ads Lead Form href links.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
