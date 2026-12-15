import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { push, ref } from 'firebase/database';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Globe,
  Mail,
  Megaphone,
  Phone,
  Send,
} from 'lucide-react';
import { BrandLogo, DynamicLeadFields, FormField, FormSection, LoadingState } from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Textarea,
} from '@/components/ui';
import { getBrandCategoryLabel, resolvePublicBrandAsync, type PublicBrandProfile } from '@/lib/brands';
import { getDatabaseInstance } from '@/lib/firebase';
import {
  buildLeadIndustryStoragePayload,
  getPublicBrandIndustryConfigAsync,
  validateDynamicLeadFields,
  type IndustryCategoryConfig,
} from '@/lib/industryConfig';
import type { LeadCategory } from '@/lib/storage';

type PublicFormFlow = 'website' | 'meta_ads' | 'contacts' | 'job_application';

function normalizeFlow(raw?: string | null): PublicFormFlow {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'meta' || val === 'meta_ads' || val === 'ads') return 'meta_ads';
  if (val === 'contacts' || val === 'contact') return 'contacts';
  if (val === 'job_application' || val === 'careers' || val === 'job') return 'job_application';
  return 'website';
}

const COUNTRY_SUGGESTIONS = [
  'India',
  'United Arab Emirates',
  'United States',
  'United Kingdom',
  'Singapore',
  'Saudi Arabia',
  'Canada',
  'Australia',
  'Germany',
];

export function PublicBrandLeadForm() {
  const { brandKey = '' } = useParams<{ brandKey: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const flow = normalizeFlow(searchParams.get('flow'));
  const isEmbed = searchParams.get('embed') === '1';

  const [loading, setLoading] = useState(true);
  const [brand, setBrand] = useState<PublicBrandProfile | null>(null);
  const [industryConfig, setIndustryConfig] = useState<IndustryCategoryConfig | null>(null);
  const [loadError, setLoadError] = useState('');

  const [commonForm, setCommonForm] = useState({
    fullName: searchParams.get('fullName') || '',
    email: searchParams.get('email') || '',
    mobile: searchParams.get('mobile') || '',
    address: searchParams.get('address') || '',
    country: searchParams.get('country') || 'India',
    state: searchParams.get('state') || '',
    city: searchParams.get('city') || '',
    reason: searchParams.get('reason') || '',
    subject: '',
    position: '',
    experience: '',
    portfolioUrl: '',
  });
  const [metaStep, setMetaStep] = useState<1 | 2 | 3>(1);
  const [subcategory, setSubcategory] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string | string[]>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedRefId, setSubmittedRefId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const resolved = await resolvePublicBrandAsync(brandKey);
        if (!active) return;
        if (!resolved) {
          setBrand(null);
          setIndustryConfig(null);
          setLoadError('This brand lead form link could not be found or has been removed.');
          return;
        }
        setBrand(resolved);
        if (resolved.category) {
          const cfg = await getPublicBrandIndustryConfigAsync(resolved.id, resolved.category);
          if (active) setIndustryConfig(cfg);
        } else {
          setIndustryConfig(null);
        }
      } catch (err) {
        console.error('Failed loading public brand form:', err);
        if (active) setLoadError('Unable to load the form right now. Please try again later.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [brandKey]);

  const totalMetaSteps: 2 | 3 = useMemo(() => {
    const querySteps = Number(searchParams.get('steps'));
    if (querySteps === 2 || querySteps === 3) return querySteps;
    return brand?.metaFormSteps === 3 ? 3 : 2;
  }, [brand?.metaFormSteps, searchParams]);

  const flowMeta = useMemo(() => {
    if (flow === 'meta_ads') {
      return {
        title: brand?.category
          ? `Quick ${getBrandCategoryLabel(brand.category)} Inquiry`
          : 'Quick Callback Form',
        description: `Answer ${totalMetaSteps} quick steps for ${brand?.name || 'our team'} and get a callback shortly.`,
        source: 'Meta Ads Form',
        badge: `Meta Ads · ${totalMetaSteps}-Step`,
      };
    }
    if (flow === 'contacts') {
      return {
        title: 'Contact Inquiry Form',
        description: `Send a direct inquiry or support message to ${brand?.name || 'our team'}.`,
        source: 'Website Contact Form',
        badge: 'Contact Inquiry',
      };
    }
    if (flow === 'job_application') {
      return {
        title: 'Careers & Job Application',
        description: `Apply for open roles or submit your profile to ${brand?.name || 'our team'}.`,
        source: 'Website Careers Form',
        badge: 'Job Application',
      };
    }
    return {
      title: brand?.category
        ? `${getBrandCategoryLabel(brand.category)} Lead Inquiry`
        : 'Request a Callback / Inquiry',
      description: `Share your details with ${brand?.name || 'our team'} and a specialist will follow up shortly.`,
      source: 'Website Form',
      badge: brand?.category ? getBrandCategoryLabel(brand.category) : 'Website Lead',
    };
  }, [brand?.category, brand?.name, flow, totalMetaSteps]);

  const handleFlowSwitch = (nextFlow: PublicFormFlow) => {
    const next = new URLSearchParams(searchParams);
    if (nextFlow === 'website') {
      next.delete('flow');
      next.delete('steps');
    } else if (nextFlow === 'meta_ads') {
      next.set('flow', 'meta');
    } else {
      next.set('flow', nextFlow);
      next.delete('steps');
    }
    setSearchParams(next, { replace: true });
    setMetaStep(1);
    setErrors({});
    setSubmitError('');
  };

  const handleMetaNextStep = () => {
    const nextErrors: Record<string, string> = {};
    if (metaStep === 1) {
      if (!commonForm.fullName.trim()) nextErrors.fullName = 'Full name is required';
      if (!commonForm.mobile.trim()) nextErrors.mobile = 'Mobile number is required';
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) return;
      setMetaStep(2);
      return;
    }
    if (metaStep === 2 && totalMetaSteps === 3) {
      if (brand?.category && industryConfig) {
        Object.assign(
          nextErrors,
          validateDynamicLeadFields({
            config: industryConfig,
            subcategory,
            values: customValues,
          })
        );
      }
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) return;
      setMetaStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand) return;
    if (flow === 'meta_ads' && metaStep < totalMetaSteps) {
      handleMetaNextStep();
      return;
    }

    const nextErrors: Record<string, string> = {};
    if (!commonForm.fullName.trim()) nextErrors.fullName = 'Full name is required';
    if (!commonForm.mobile.trim()) nextErrors.mobile = 'Mobile number is required';

    if (flow !== 'meta_ads') {
      if (!commonForm.email.trim()) nextErrors.email = 'Email address is required';
      if (!commonForm.address.trim()) nextErrors.address = 'Address is required';
      if (!commonForm.country.trim()) nextErrors.country = 'Country is required';
      if (!commonForm.state.trim()) nextErrors.state = 'State is required';
    }

    if (flow === 'contacts' && !commonForm.reason.trim()) {
      nextErrors.reason = 'Please enter your inquiry message';
    }
    if (flow === 'job_application' && !commonForm.position.trim()) {
      nextErrors.position = 'Please specify the position or role';
    }
    if ((flow === 'website' || flow === 'meta_ads') && brand.category && industryConfig) {
      Object.assign(
        nextErrors,
        validateDynamicLeadFields({
          config: industryConfig,
          subcategory,
          values: customValues,
        })
      );
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const db = getDatabaseInstance();
    if (!db) {
      setSubmitError('Service unavailable right now. Please try again shortly.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const now = new Date().toISOString();
      let dynamicPayload: Record<string, unknown> = {};
      let resolvedCategory: LeadCategory = 'contact';

      if (flow === 'contacts') {
        resolvedCategory = 'contact';
      } else if (flow === 'job_application') {
        resolvedCategory = 'careers';
      } else if (brand.category && industryConfig) {
        const built = buildLeadIndustryStoragePayload({
          config: industryConfig,
          subcategory,
          customValues,
        });
        dynamicPayload = Object.fromEntries(
          Object.entries(built).filter(([, v]) => v !== undefined)
        );
        resolvedCategory =
          (built.primaryOffering as LeadCategory) ||
          (brand.category as LeadCategory) ||
          'contact';
      } else if (brand.category) {
        resolvedCategory = brand.category as LeadCategory;
      }

      const leadData: Record<string, unknown> = {
        fullName: commonForm.fullName.trim(),
        name: commonForm.fullName.trim(),
        email: commonForm.email.trim(),
        mobile: commonForm.mobile.trim(),
        address: flow === 'meta_ads' ? commonForm.address.trim() : commonForm.address.trim(),
        country: flow === 'meta_ads' && !commonForm.address.trim() && !commonForm.state.trim() ? '' : commonForm.country.trim(),
        city: commonForm.city.trim(),
        state: commonForm.state.trim(),
        reason:
          flow === 'contacts' && commonForm.subject.trim()
            ? `${commonForm.subject.trim()} — ${commonForm.reason.trim()}`
            : commonForm.reason.trim(),
        ...(flow === 'meta_ads' ? { metaFormSteps: totalMetaSteps } : {}),
        ...(flow === 'contacts'
          ? { subject: commonForm.subject.trim(), message: commonForm.reason.trim() }
          : {}),
        ...(flow === 'job_application'
          ? {
              position: commonForm.position.trim(),
              experience: commonForm.experience.trim(),
              portfolioUrl: commonForm.portfolioUrl.trim(),
            }
          : {}),
        ...dynamicPayload,
        brandId: brand.id,
        brandName: brand.name,
        source: flowMeta.source,
        status: 'New',
        submittedVia: flow === 'meta_ads' ? 'public-meta-href-form' : 'public-href-form',
        pipeline: [
          {
            status: 'New',
            date: now,
            comment: `Lead submitted via ${flowMeta.source} (${brand.code})`,
            updatedBy: flow === 'meta_ads' ? 'Meta Ads Lead' : 'Website Visitor',
          },
        ],
      };

      const pushedRef = await push(ref(db, 'leads'), {
        category: resolvedCategory,
        brandId: brand.id,
        brandName: brand.name,
        timestamp: now,
        createdAt: now,
        data: leadData,
      });

      setSubmittedRefId(pushedRef.key || `AGY-${Date.now()}`);
    } catch (err) {
      console.error('Failed submitting public brand form:', err);
      setSubmitError('Unable to submit your request right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setSubmittedRefId(null);
    setMetaStep(1);
    setCommonForm((prev) => ({
      ...prev,
      fullName: '',
      email: '',
      mobile: '',
      address: '',
      country: 'India',
      city: '',
      state: '',
      reason: '',
      subject: '',
      position: '',
      experience: '',
      portfolioUrl: '',
    }));
    setSubcategory('');
    setCustomValues({});
    setErrors({});
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <LoadingState message="Loading form..." />
      </div>
    );
  }

  if (loadError || !brand) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
            <h1 className="text-lg font-semibold text-foreground">Form Link Unavailable</h1>
            <p className="text-sm text-muted-foreground">
              {loadError || 'No active brand was found for this link.'}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (brand.status !== 'active') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center space-y-3">
            <BrandLogo src={brand.logoUrl} name={brand.name} size="lg" className="mx-auto" />
            <h1 className="text-lg font-semibold text-foreground">{brand.name}</h1>
            <p className="text-sm text-muted-foreground">
              This brand inquiry portal is currently inactive.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-muted/30 ${isEmbed ? 'p-3' : 'px-4 py-8 sm:py-12'}`}>
      <div className={`mx-auto w-full ${flow === 'meta_ads' ? 'max-w-lg' : 'max-w-3xl'} space-y-5`}>
        {!isEmbed && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <BrandLogo src={brand.logoUrl} name={brand.name} size="lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-foreground truncate">{brand.name}</h1>
                  <Badge variant="info">{flowMeta.badge}</Badge>
                </div>
                {brand.description && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{brand.description}</p>
                )}
              </div>
            </div>

            {brand.websiteUrl && (
              <Button variant="outline" size="sm" asChild className="self-start sm:self-auto">
                <a href={brand.websiteUrl} target="_blank" rel="noopener noreferrer">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Website
                  <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
            )}
          </div>
        )}

        {submittedRefId ? (
          <Card>
            <CardContent className="p-8 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-semibold text-foreground">Thank you, {commonForm.fullName}!</h2>
                <p className="text-sm text-muted-foreground">
                  Your submission has been received by <strong>{brand.name}</strong>. Our team will reach out shortly.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs font-mono text-muted-foreground">
                Reference ID: {submittedRefId}
              </div>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button variant="outline" onClick={resetForAnother}>
                  Submit Another Request
                </Button>
                {brand.websiteUrl && (
                  <Button asChild>
                    <a href={brand.websiteUrl}>Visit {brand.name} Website</a>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="border-b border-border pb-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>{flowMeta.title}</CardTitle>
                  <CardDescription className="mt-1">{flowMeta.description}</CardDescription>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={flow === 'website' ? 'default' : 'outline'}
                    onClick={() => handleFlowSwitch('website')}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Lead Inquiry
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={flow === 'meta_ads' ? 'default' : 'outline'}
                    onClick={() => handleFlowSwitch('meta_ads')}
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    Meta Ads ({totalMetaSteps}-Step)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={flow === 'contacts' ? 'default' : 'outline'}
                    onClick={() => handleFlowSwitch('contacts')}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Contact Us
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={flow === 'job_application' ? 'default' : 'outline'}
                    onClick={() => handleFlowSwitch('job_application')}
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    Careers
                  </Button>
                </div>
              </div>
              {flow === 'meta_ads' && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>
                      Step {metaStep} of {totalMetaSteps}
                    </span>
                    <span>
                      {metaStep === 1
                        ? 'Contact Info'
                        : metaStep === 2
                          ? `${getBrandCategoryLabel(brand.category) || 'Category'} Details`
                          : 'Confirm & Submit'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${(metaStep / totalMetaSteps) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </CardHeader>

            <CardContent className="p-6">
              {flow === 'meta_ads' ? (
                <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                      {submitError}
                    </div>
                  )}

                  {metaStep === 1 && (
                    <div className="space-y-4">
                      <FormField label="Full Name" htmlFor="meta-name" required error={errors.fullName}>
                        <Input
                          id="meta-name"
                          value={commonForm.fullName}
                          error={Boolean(errors.fullName)}
                          onChange={(e) => {
                            setCommonForm({ ...commonForm, fullName: e.target.value });
                            if (errors.fullName) setErrors((p) => ({ ...p, fullName: '' }));
                          }}
                          placeholder="Enter your full name"
                        />
                      </FormField>
                      <FormField label="Mobile Number" htmlFor="meta-mobile" required error={errors.mobile}>
                        <Input
                          id="meta-mobile"
                          type="tel"
                          value={commonForm.mobile}
                          error={Boolean(errors.mobile)}
                          onChange={(e) => {
                            setCommonForm({ ...commonForm, mobile: e.target.value });
                            if (errors.mobile) setErrors((p) => ({ ...p, mobile: '' }));
                          }}
                          placeholder="+91 98765 43210"
                        />
                      </FormField>
                      <div className="flex justify-end pt-2">
                        <Button type="button" onClick={handleMetaNextStep} className="w-full sm:w-auto">
                          Continue
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {metaStep === 2 && (
                    <div className="space-y-5">
                      {brand.category && industryConfig ? (
                        <DynamicLeadFields
                          config={industryConfig}
                          subcategory={subcategory}
                          onSubcategoryChange={setSubcategory}
                          values={customValues}
                          onChange={(key, val) => {
                            setCustomValues((prev) => ({ ...prev, [key]: val }));
                            if (errors[key]) setErrors((p) => ({ ...p, [key]: '' }));
                          }}
                          errors={errors}
                          idPrefix="meta-dyn"
                        />
                      ) : (
                        <FormField label="Requirement / Interest" htmlFor="meta-reason">
                          <Textarea
                            id="meta-reason"
                            rows={3}
                            value={commonForm.reason}
                            onChange={(e) => setCommonForm({ ...commonForm, reason: e.target.value })}
                            placeholder="Tell us briefly what you are looking for..."
                          />
                        </FormField>
                      )}

                      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                        <Button type="button" variant="outline" onClick={() => setMetaStep(1)}>
                          <ArrowLeft className="h-4 w-4" />
                          Back
                        </Button>
                        {totalMetaSteps === 3 ? (
                          <Button type="button" onClick={handleMetaNextStep}>
                            Next Step
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button type="submit" loading={submitting}>
                            <Send className="h-4 w-4" />
                            Submit Request
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {metaStep === 3 && totalMetaSteps === 3 && (
                    <div className="space-y-4">
                      <div className="rounded-lg border border-border bg-muted/30 p-3.5 text-xs space-y-1">
                        <p className="font-semibold text-foreground">Quick Summary</p>
                        <p className="text-muted-foreground">
                          {commonForm.fullName} · {commonForm.mobile}
                        </p>
                      </div>
                      <FormField label="Email (Optional)" htmlFor="meta-email">
                        <Input
                          id="meta-email"
                          type="email"
                          value={commonForm.email}
                          onChange={(e) => setCommonForm({ ...commonForm, email: e.target.value })}
                          placeholder="you@example.com"
                        />
                      </FormField>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <FormField label="City (Optional)" htmlFor="meta-city">
                          <Input
                            id="meta-city"
                            value={commonForm.city}
                            onChange={(e) => setCommonForm({ ...commonForm, city: e.target.value })}
                            placeholder="Mumbai"
                          />
                        </FormField>
                        <FormField label="State (Optional)" htmlFor="meta-state">
                          <Input
                            id="meta-state"
                            value={commonForm.state}
                            onChange={(e) => setCommonForm({ ...commonForm, state: e.target.value })}
                            placeholder="Maharashtra"
                          />
                        </FormField>
                      </div>
                      <FormField label="Additional Note (Optional)" htmlFor="meta-note">
                        <Textarea
                          id="meta-note"
                          rows={2}
                          value={commonForm.reason}
                          onChange={(e) => setCommonForm({ ...commonForm, reason: e.target.value })}
                          placeholder="Preferred callback time or questions..."
                        />
                      </FormField>

                      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                        <Button type="button" variant="outline" onClick={() => setMetaStep(2)}>
                          <ArrowLeft className="h-4 w-4" />
                          Back
                        </Button>
                        <Button type="submit" loading={submitting}>
                          <Send className="h-4 w-4" />
                          Complete Submission
                        </Button>
                      </div>
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                  >
                    {submitError}
                  </div>
                )}

                <FormSection title="Contact & Address Details">
                  <FormField label="Full Name" htmlFor="pub-name" required error={errors.fullName}>
                    <Input
                      id="pub-name"
                      value={commonForm.fullName}
                      error={Boolean(errors.fullName)}
                      onChange={(e) => {
                        setCommonForm({ ...commonForm, fullName: e.target.value });
                        if (errors.fullName) setErrors((p) => ({ ...p, fullName: '' }));
                      }}
                      placeholder="Your full name"
                    />
                  </FormField>
                  <FormField label="Email Address" htmlFor="pub-email" required error={errors.email}>
                    <Input
                      id="pub-email"
                      type="email"
                      value={commonForm.email}
                      error={Boolean(errors.email)}
                      onChange={(e) => {
                        setCommonForm({ ...commonForm, email: e.target.value });
                        if (errors.email) setErrors((p) => ({ ...p, email: '' }));
                      }}
                      placeholder="you@example.com"
                    />
                  </FormField>
                  <FormField label="Mobile Number" htmlFor="pub-mobile" required error={errors.mobile}>
                    <Input
                      id="pub-mobile"
                      type="tel"
                      value={commonForm.mobile}
                      error={Boolean(errors.mobile)}
                      onChange={(e) => {
                        setCommonForm({ ...commonForm, mobile: e.target.value });
                        if (errors.mobile) setErrors((p) => ({ ...p, mobile: '' }));
                      }}
                      placeholder="+91 98765 43210"
                    />
                  </FormField>
                  <FormField label="Address" htmlFor="pub-address" required error={errors.address} className="sm:col-span-2">
                    <Input
                      id="pub-address"
                      value={commonForm.address}
                      error={Boolean(errors.address)}
                      onChange={(e) => {
                        setCommonForm({ ...commonForm, address: e.target.value });
                        if (errors.address) setErrors((p) => ({ ...p, address: '' }));
                      }}
                      placeholder="Street / Building / Locality"
                    />
                  </FormField>
                  <FormField label="Country" htmlFor="pub-country" required error={errors.country}>
                    <Input
                      id="pub-country"
                      list="pub-country-suggestions"
                      value={commonForm.country}
                      error={Boolean(errors.country)}
                      onChange={(e) => {
                        setCommonForm({ ...commonForm, country: e.target.value });
                        if (errors.country) setErrors((p) => ({ ...p, country: '' }));
                      }}
                      placeholder="India"
                    />
                    <datalist id="pub-country-suggestions">
                      {COUNTRY_SUGGESTIONS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </FormField>
                  <FormField label="State" htmlFor="pub-state" required error={errors.state}>
                    <Input
                      id="pub-state"
                      value={commonForm.state}
                      error={Boolean(errors.state)}
                      onChange={(e) => {
                        setCommonForm({ ...commonForm, state: e.target.value });
                        if (errors.state) setErrors((p) => ({ ...p, state: '' }));
                      }}
                      placeholder="Maharashtra"
                    />
                  </FormField>
                  <FormField label="City" htmlFor="pub-city">
                    <Input
                      id="pub-city"
                      value={commonForm.city}
                      onChange={(e) => setCommonForm({ ...commonForm, city: e.target.value })}
                      placeholder="Mumbai"
                    />
                  </FormField>
                </FormSection>

                {flow === 'website' && brand.category && industryConfig && (
                  <DynamicLeadFields
                    config={industryConfig}
                    subcategory={subcategory}
                    onSubcategoryChange={setSubcategory}
                    values={customValues}
                    onChange={(key, val) => {
                      setCustomValues((prev) => ({ ...prev, [key]: val }));
                      if (errors[key]) setErrors((p) => ({ ...p, [key]: '' }));
                    }}
                    errors={errors}
                    idPrefix="pub-dyn"
                  />
                )}

                {flow === 'job_application' && (
                  <FormSection title="Application Details">
                    <FormField
                      label="Position / Role Applied For"
                      htmlFor="pub-position"
                      required
                      error={errors.position}
                    >
                      <Input
                        id="pub-position"
                        value={commonForm.position}
                        error={Boolean(errors.position)}
                        onChange={(e) => {
                          setCommonForm({ ...commonForm, position: e.target.value });
                          if (errors.position) setErrors((p) => ({ ...p, position: '' }));
                        }}
                        placeholder="e.g., Relationship Manager, Software Engineer"
                      />
                    </FormField>
                    <FormField label="Total Experience" htmlFor="pub-experience">
                      <Input
                        id="pub-experience"
                        value={commonForm.experience}
                        onChange={(e) => setCommonForm({ ...commonForm, experience: e.target.value })}
                        placeholder="e.g., 3 years"
                      />
                    </FormField>
                    <FormField label="Resume / LinkedIn URL" htmlFor="pub-portfolio" className="sm:col-span-2">
                      <Input
                        id="pub-portfolio"
                        value={commonForm.portfolioUrl}
                        onChange={(e) => setCommonForm({ ...commonForm, portfolioUrl: e.target.value })}
                        placeholder="https://..."
                      />
                    </FormField>
                  </FormSection>
                )}

                {flow === 'contacts' && (
                  <FormSection title="Inquiry Subject">
                    <FormField label="Subject" htmlFor="pub-subject" className="sm:col-span-2">
                      <Input
                        id="pub-subject"
                        value={commonForm.subject}
                        onChange={(e) => setCommonForm({ ...commonForm, subject: e.target.value })}
                        placeholder="How can we help you?"
                      />
                    </FormField>
                  </FormSection>
                )}

                <FormField
                  label={flow === 'contacts' ? 'Message' : 'Additional Notes / Requirement'}
                  htmlFor="pub-reason"
                  required={flow === 'contacts'}
                  error={errors.reason}
                >
                  <Textarea
                    id="pub-reason"
                    rows={3}
                    value={commonForm.reason}
                    error={Boolean(errors.reason)}
                    onChange={(e) => {
                      setCommonForm({ ...commonForm, reason: e.target.value });
                      if (errors.reason) setErrors((p) => ({ ...p, reason: '' }));
                    }}
                    placeholder="Share any details you'd like our team to know..."
                  />
                </FormField>

                <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {brand.supportEmail && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5" />
                        {brand.supportEmail}
                      </span>
                    )}
                    {brand.supportPhone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" />
                        {brand.supportPhone}
                      </span>
                    )}
                  </div>
                  <Button type="submit" loading={submitting}>
                    <Send className="h-4 w-4" />
                    Submit {flow === 'contacts' ? 'Inquiry' : flow === 'job_application' ? 'Application' : 'Lead Request'}
                  </Button>
                </div>
              </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
