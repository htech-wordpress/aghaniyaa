import { Link } from 'react-router-dom';
import { Facebook, Instagram, Linkedin, ShieldCheck, Twitter, Youtube } from 'lucide-react';
import type { CompanyStats } from '@/lib/stats';

const SOCIAL_LINKS = [
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/aghaniyaenterprises',
    icon: Facebook,
  },
  {
    name: 'Twitter',
    href: 'https://twitter.com/aghaniya',
    icon: Twitter,
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/aghaniyaenterprises',
    icon: Instagram,
  },
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/company/aghaniya-enterprises-llp',
    icon: Linkedin,
  },
  {
    name: 'YouTube',
    href: 'https://youtube.com/@aghaniya',
    icon: Youtube,
  },
];

export function FooterBrandColumn({ stats }: { stats: CompanyStats }) {
  return (
    <div className="space-y-5">
      <Link to="/" className="inline-flex items-center gap-3 group">
        <img
          src="/Aghaniya logo.svg"
          alt="Aghaniya Enterprises LLP Logo"
          className="h-12 w-12 rounded-full bg-white p-1 object-contain shadow-sm transition-transform group-hover:scale-105"
        />
        <div className="flex flex-col">
          <span className="text-lg font-bold tracking-tight text-white leading-tight">
            Aghaniya Enterprises LLP
          </span>
          <span className="text-[11px] font-medium italic tracking-wider text-emerald-400">
            Har Deal, Secure &amp; Simple
          </span>
        </div>
      </Link>

      <p className="text-sm leading-relaxed text-slate-400 max-w-sm">
        India&apos;s trusted loan distribution partner connecting individuals and businesses with tailored financing solutions across leading banks and NBFCs.
      </p>

      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-300">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          {stats.experience || '10+'} Yrs Legacy
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-300">
          {stats.partners || '100+'} Bank Partners
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-300">
          {stats.loansDisbursed || '₹100 Cr+'} Disbursed
        </span>
      </div>

      <div className="pt-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
          Connect With Us
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          {SOCIAL_LINKS.map((social) => {
            const Icon = social.icon;
            return (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Follow Aghaniya Enterprises LLP on ${social.name}`}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 transition-colors hover:border-primary/50 hover:bg-primary hover:text-white"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
