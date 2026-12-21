import { SEO } from '@/components/SEO';

export function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-slate-50 py-12 md:py-16">
      <SEO
        title="Privacy Policy"
        description="Privacy Policy for Aghaniya Enterprises LLP describing how inquiry data, contact details, and consent preferences are handled."
        ogUrl="https://aghaniyaenterprises.com/privacy-policy"
      />
      <div className="container mx-auto px-4 max-w-4xl">
        <article className="bg-white rounded-2xl border border-slate-200 p-6 md:p-10 shadow-sm space-y-6 text-slate-700">
          <header className="border-b border-slate-200 pb-6">
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900">Privacy Policy</h1>
            <p className="mt-2 text-sm text-slate-500">
              Effective Date: January 1, 2026 &middot; Aghaniya Enterprises LLP
            </p>
          </header>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">1. Information We Collect</h2>
            <p>
              When you submit a loan inquiry, contact request, or career application on{' '}
              <strong>aghaniyaenterprises.com</strong>, we collect only the contact and inquiry details
              you voluntarily provide, such as your full name, email address, phone number, city, state,
              and requested financial product.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">2. How We Use Information</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>To respond to your loan, credit, or advisory inquiries.</li>
              <li>To match your requirements with eligible banks and NBFC partners upon your request.</li>
              <li>To evaluate career or partner advisor applications submitted directly by you.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">3. Data Protection &amp; Sharing</h2>
            <p>
              Aghaniya Enterprises LLP does not sell your personal contact information. Information is shared
              strictly with authorized representatives or partner financial institutions solely when required
              to process an inquiry you initiated.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">4. Contact &amp; Grievance Officer</h2>
            <p>
              For privacy questions, corrections, or data deletion requests, contact us at{' '}
              <a href="mailto:aghaniyaenterprises@gmail.com" className="text-primary underline">
                aghaniyaenterprises@gmail.com
              </a>{' '}
              or call{' '}
              <a href="tel:+917058519247" className="text-primary underline">
                +91 70585 19247
              </a>
              .
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
