import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Handshake,
  HelpCircle,
  IndianRupee,
  Loader2,
  Mail,
  Send,
  UserCheck,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { HostedLeadFormFrame } from '@/components/HostedLeadFormFrame';
import { resolveLeadFormConfig } from '@/lib/brandLinks';
import { saveLeadAsync } from '@/lib/leads';
import type { LoanProduct } from '@/lib/stats';

export interface ContactFormState {
  name: string;
  email: string;
  mobile: string;
  city: string;
  state: string;
  subject: string;
  reason: string;
  message: string;
  monthlyIncome: string;
  loanAmount: string;
  loanType: string;
}

const INITIAL_FORM_STATE: ContactFormState = {
  name: '',
  email: '',
  mobile: '',
  city: '',
  state: '',
  subject: '',
  reason: '',
  message: '',
  monthlyIncome: '',
  loanAmount: '',
  loanType: '',
};

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const INDIAN_CITIES = [
  'Ahmedabad',
  'Bangalore',
  'Bhopal',
  'Chennai',
  'Delhi',
  'Ghaziabad',
  'Hyderabad',
  'Indore',
  'Jaipur',
  'Kanpur',
  'Kolkata',
  'Lucknow',
  'Mumbai',
  'Nagpur',
  'Navi Mumbai',
  'Patna',
  'Pune',
  'Surat',
  'Thane',
  'Vadodara',
  'Visakhapatnam',
];

const REASON_OPTIONS = [
  {
    value: 'loan-inquiry',
    label: 'Loan Inquiry',
    description: 'New loan rates, eligibility & offers',
    icon: Briefcase,
  },
  {
    value: 'existing-customer',
    label: 'Customer Support',
    description: 'Track application or active query',
    icon: UserCheck,
  },
  {
    value: 'partner',
    label: 'Become a Partner',
    description: 'DSA / channel partner onboarding',
    icon: Handshake,
  },
  {
    value: 'other',
    label: 'General Inquiry',
    description: 'Feedback or other questions',
    icon: HelpCircle,
  },
] as const;

const FALLBACK_LOAN_TYPES = [
  { id: 'home-loan', title: 'Home Loan' },
  { id: 'personal-loan', title: 'Personal Loan' },
  { id: 'business-loan', title: 'Business Loan' },
  { id: 'education-loan', title: 'Education Loan' },
  { id: 'car-loan', title: 'Car Loan' },
  { id: 'gold-loan', title: 'Gold Loan' },
  { id: 'loan-against-property', title: 'Loan Against Property' },
];

interface ContactFormCardProps {
  loanProducts?: LoanProduct[];
}

export function ContactFormCard({ loanProducts }: ContactFormCardProps) {
  const [formData, setFormData] = useState<ContactFormState>(INITIAL_FORM_STATE);
  const [customCityMode, setCustomCityMode] = useState(false);

  const contactFormConfig = resolveLeadFormConfig('contacts');
  const showHostedContactForm =
    contactFormConfig.mode === 'iframe' || contactFormConfig.mode === 'link';
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<{ id: string; name: string } | null>(null);

  const loanTypeOptions = useMemo(() => {
    if (!loanProducts || loanProducts.length === 0) {
      return FALLBACK_LOAN_TYPES;
    }
    const seen = new Set<string>();
    const combined: Array<{ id: string; title: string }> = [];
    for (const product of loanProducts) {
      if (product?.id && product?.title && !seen.has(product.id)) {
        seen.add(product.id);
        combined.push({ id: product.id, title: product.title });
      }
    }
    return combined.length > 0 ? combined : FALLBACK_LOAN_TYPES;
  }, [loanProducts]);

  const handleChange = (field: keyof ContactFormState, value: string) => {
    if (submitError) setSubmitError(null);
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleMobileChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 10);
    handleChange('mobile', digitsOnly);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (formData.mobile.length !== 10) {
      setSubmitError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (!formData.reason) {
      setSubmitError('Please select a reason to connect.');
      return;
    }

    if (!formData.city.trim() || !formData.state) {
      setSubmitError('Please provide both your state and city.');
      return;
    }

    if (
      formData.reason === 'loan-inquiry' &&
      (!formData.monthlyIncome || !formData.loanAmount || !formData.loanType)
    ) {
      setSubmitError('Please fill in monthly income, loan amount, and loan type for loan inquiries.');
      return;
    }

    setIsSubmitting(true);
    try {
      const saved = await saveLeadAsync('contact', formData as unknown as Record<string, unknown>);
      setSubmittedRef({
        id: saved.id.slice(-8).toUpperCase(),
        name: formData.name,
      });
      setFormData(INITIAL_FORM_STATE);
      setCustomCityMode(false);
    } catch (error) {
      console.error('Error saving contact form', error);
      setSubmitError('We could not send your inquiry right now. Please try again or call our helpline.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="border border-slate-200/80 shadow-lg shadow-slate-900/5 bg-white overflow-hidden rounded-2xl">
      <CardHeader className="border-b border-slate-100 bg-slate-50/70 px-6 py-5 sm:px-8 sm:py-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-xl font-bold text-slate-900">
                Send Us a Message
              </CardTitle>
              <CardDescription className="text-sm text-slate-500">
                Share your details and our financial advisor will reach out shortly.
              </CardDescription>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Avg. reply in 2 hrs
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-6 sm:p-8">
        {showHostedContactForm ? (
          <HostedLeadFormFrame
            title="Contact Inquiry Form — Aghaniya Enterprises LLP"
            config={contactFormConfig}
          />
        ) : submittedRef ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-8 text-center space-y-4"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-bold text-slate-900">
                Thank you, {submittedRef.name}!
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Your inquiry has been received by our advisory desk. Reference ID:{' '}
                <span className="font-mono font-semibold text-slate-900">#{submittedRef.id}</span>
              </p>
            </div>
            <div className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubmittedRef(null)}
                className="border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100/60"
              >
                Send Another Message
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-7" noValidate>
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Section 1: Personal & Location Details */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  1. Contact &amp; Location Details
                </h3>
                <span className="text-xs text-slate-400">* Required fields</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="name" className="text-sm font-medium text-slate-700">
                    Full Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="name"
                    required
                    className="h-10 bg-slate-50/70 border-slate-200 focus:bg-white transition-colors"
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    placeholder="e.g., Rahul Sharma"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-sm font-medium text-slate-700">
                    Email Address <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    className="h-10 bg-slate-50/70 border-slate-200 focus:bg-white transition-colors"
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    placeholder="name@example.com"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mobile" className="text-sm font-medium text-slate-700">
                    Mobile Number <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-medium text-slate-500">
                      +91
                    </span>
                    <Input
                      id="mobile"
                      type="tel"
                      inputMode="numeric"
                      required
                      className="h-10 pl-11 bg-slate-50/70 border-slate-200 focus:bg-white transition-colors"
                      value={formData.mobile}
                      onChange={(e) => handleMobileChange(e.target.value)}
                      placeholder="10-digit mobile number"
                      maxLength={10}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="state" className="text-sm font-medium text-slate-700">
                    State <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={formData.state}
                    onValueChange={(value) => handleChange('state', value)}
                  >
                    <SelectTrigger
                      id="state"
                      className="h-10 bg-slate-50/70 border-slate-200 focus:bg-white transition-colors"
                    >
                      <SelectValue placeholder="Select your state" />
                    </SelectTrigger>
                    <SelectContent>
                      {INDIAN_STATES.map((state) => (
                        <SelectItem key={state} value={state}>
                          {state}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="city" className="text-sm font-medium text-slate-700">
                      City <span className="text-red-500">*</span>
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomCityMode((prev) => !prev);
                        handleChange('city', '');
                      }}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      {customCityMode ? 'Choose from city list' : 'City not listed? Enter manually'}
                    </button>
                  </div>

                  {customCityMode ? (
                    <Input
                      id="city"
                      required
                      className="h-10 bg-slate-50/70 border-slate-200 focus:bg-white transition-colors"
                      value={formData.city}
                      onChange={(e) => handleChange('city', e.target.value)}
                      placeholder="Enter your city name"
                    />
                  ) : (
                    <Select
                      value={formData.city}
                      onValueChange={(value) => handleChange('city', value)}
                    >
                      <SelectTrigger
                        id="city"
                        className="h-10 bg-slate-50/70 border-slate-200 focus:bg-white transition-colors"
                      >
                        <SelectValue placeholder="Select your city" />
                      </SelectTrigger>
                      <SelectContent>
                        {INDIAN_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Reason to Connect */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  2. Reason to Connect <span className="text-red-500">*</span>
                </h3>
              </div>

              <RadioGroup
                value={formData.reason}
                onValueChange={(value) => handleChange('reason', value)}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
              >
                {REASON_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const isSelected = formData.reason === option.value;
                  return (
                    <label
                      key={option.value}
                      htmlFor={option.value}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-all ${
                        isSelected
                          ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'
                      }`}
                    >
                      <RadioGroupItem value={option.value} id={option.value} className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Icon
                            className={`h-4 w-4 ${isSelected ? 'text-primary' : 'text-slate-500'}`}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-semibold text-slate-900">
                            {option.label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{option.description}</p>
                      </div>
                    </label>
                  );
                })}
              </RadioGroup>

              {formData.reason === 'loan-inquiry' && (
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                    <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Loan Requirement Details</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="loanType" className="text-xs font-medium text-slate-700">
                        Loan Type <span className="text-red-500">*</span>
                      </Label>
                      <Select
                        value={formData.loanType}
                        onValueChange={(value) => handleChange('loanType', value)}
                      >
                        <SelectTrigger id="loanType" className="h-10 bg-white border-slate-200">
                          <SelectValue placeholder="Select loan type" />
                        </SelectTrigger>
                        <SelectContent>
                          {loanTypeOptions.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {item.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="loanAmount" className="text-xs font-medium text-slate-700">
                        Desired Loan Amount (₹) <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="loanAmount"
                        type="number"
                        min={0}
                        className="h-10 bg-white border-slate-200"
                        value={formData.loanAmount}
                        onChange={(e) => handleChange('loanAmount', e.target.value)}
                        placeholder="e.g., 2500000"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="monthlyIncome" className="text-xs font-medium text-slate-700">
                        Monthly Income (₹) <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="monthlyIncome"
                        type="number"
                        min={0}
                        className="h-10 bg-white border-slate-200"
                        value={formData.monthlyIncome}
                        onChange={(e) => handleChange('monthlyIncome', e.target.value)}
                        placeholder="e.g., 75000"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: Subject & Message */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  3. Message Details
                </h3>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="subject" className="text-sm font-medium text-slate-700">
                    Subject <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="subject"
                    required
                    className="h-10 bg-slate-50/70 border-slate-200 focus:bg-white transition-colors"
                    value={formData.subject}
                    onChange={(e) => handleChange('subject', e.target.value)}
                    placeholder="Brief summary of your inquiry"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="message" className="text-sm font-medium text-slate-700">
                    Message <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="message"
                    required
                    className="bg-slate-50/70 border-slate-200 focus:bg-white transition-colors resize-y min-h-[120px]"
                    value={formData.message}
                    onChange={(e) => handleChange('message', e.target.value)}
                    placeholder="Tell us how we can assist you..."
                    rows={4}
                  />
                </div>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 text-base font-semibold shadow-md shadow-primary/20"
              size="lg"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                  Sending Message...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" aria-hidden="true" />
                  Send Message
                </>
              )}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
