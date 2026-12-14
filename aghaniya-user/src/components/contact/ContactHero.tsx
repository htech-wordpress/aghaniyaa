import { Building2, Clock, Headphones, Mail, Phone, ShieldCheck } from 'lucide-react';
import type { CompanyStats } from '@/lib/stats';

interface ContactHeroProps {
  stats: CompanyStats;
  branchCount: number;
}

export function ContactHero({ stats, branchCount }: ContactHeroProps) {
  const totalOffices = (stats.addresses?.length || 0) + branchCount;

  return (
    <section className="relative overflow-hidden bg-slate-950 text-white border-b border-slate-800/80">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        aria-hidden="true"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 20%, rgba(255, 140, 0, 0.22), transparent 45%), radial-gradient(circle at 82% 15%, rgba(53, 164, 225, 0.22), transparent 45%)',
        }}
      />

      <div className="container relative mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-24 md:pt-16 md:pb-28">
        <div className="mx-auto max-w-3xl text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/80 px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-sm">
            <Headphones className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Dedicated Financial Support • Pan-India Desk</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
            Get in Touch with{' '}
            <span className="text-primary">Aghaniya Enterprises LLP</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto">
            Whether you&apos;re exploring a tailored loan, tracking an existing application, or looking to partner with us, our advisory team responds within 2 business hours.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              {stats.experience || '10+'} Years Legacy
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200">
              {stats.partners || '100+'} Banking Partners
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200">
              {stats.loansDisbursed || '₹100 Cr+'} Disbursed
            </span>
          </div>
        </div>

        {/* Quick Contact Channel Strip */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <a
            href="tel:+917058519247"
            className="group flex items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/80 p-4 transition-all hover:border-primary/50 hover:bg-slate-900"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
              <Phone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Call Helpline
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white truncate">
                +91 70585 19247
              </p>
              <p className="text-xs text-slate-400 truncate">Alt: +91 62033 01532</p>
            </div>
          </a>

          <a
            href="mailto:aghaniyaenterprises@gmail.com"
            className="group flex items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/80 p-4 transition-all hover:border-secondary/50 hover:bg-slate-900"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary/15 text-secondary transition-colors group-hover:bg-secondary group-hover:text-white">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Email Desk
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white truncate">
                aghaniyaenterprises@gmail.com
              </p>
              <p className="text-xs text-slate-400 truncate">support@aghaniyaenterprises.com</p>
            </div>
          </a>

          <div className="flex items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/80 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Working Hours
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">Mon – Sat</p>
              <p className="text-xs text-slate-400">10:00 AM – 07:00 PM IST</p>
            </div>
          </div>

          <a
            href="#branches-network"
            className="group flex items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/80 p-4 transition-all hover:border-primary/50 hover:bg-slate-900"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Branch Network
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">
                {totalOffices} Active {totalOffices === 1 ? 'Location' : 'Locations'}
              </p>
              <p className="text-xs text-primary group-hover:underline">View offices &amp; map ↓</p>
            </div>
          </a>
        </div>
      </div>
    </section>
  );
}
