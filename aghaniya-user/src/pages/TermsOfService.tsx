import { SEO } from '@/components/SEO';

export function TermsOfService() {
  return (
    <div className="min-h-screen bg-slate-50 py-12 md:py-16">
      <SEO
        title="Terms of Service"
        description="Terms of Service and disclaimers for using Aghaniya Enterprises LLP website tools, EMI calculators, and loan distribution services."
        ogUrl="https://aghaniyaenterprises.com/terms"
      />
      <div className="container mx-auto px-4 max-w-4xl">
        <article className="bg-white rounded-2xl border border-slate-200 p-6 md:p-10 shadow-sm space-y-6 text-slate-700">
          <header className="border-b border-slate-200 pb-6">
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900">Terms of Service</h1>
            <p className="mt-2 text-sm text-slate-500">
              Effective Date: January 1, 2026 &middot; Aghaniya Enterprises LLP
            </p>
          </header>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">1. Scope of Services</h2>
            <p>
              Aghaniya Enterprises LLP acts as a loan distribution and financial advisory facilitator
              connecting applicants with partner banks and NBFCs across India. Final loan sanction,
              interest rates, processing fees, and disbursement decisions rest exclusively with the
              respective lending institution.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">2. Indicative Tools &amp; Information</h2>
            <p>
              Figures displayed by our EMI Calculator and product pages (including indicative interest
              rates and eligibility criteria) are for informational and planning purposes only and do not
              constitute a binding loan offer.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">3. User Responsibilities</h2>
            <p>
              Visitors agree to provide accurate contact and inquiry information when requesting callbacks
              and not to misuse automated tools or attempt unauthorized access to website infrastructure.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">4. Contact Information</h2>
            <p>
              Aghaniya Enterprises LLP &middot; Sohrab Hall, 2nd Floor, Near Pune Station, Pune - 411001,
              Maharashtra, India &middot;{' '}
              <a href="mailto:aghaniyaenterprises@gmail.com" className="text-primary underline">
                aghaniyaenterprises@gmail.com
              </a>
              .
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
