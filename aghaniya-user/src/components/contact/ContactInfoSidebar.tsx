import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Facebook,
  Handshake,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Twitter,
  Youtube,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Address } from '@/lib/stats';

const SOCIAL_LINKS = [
  { name: 'Facebook', href: 'https://www.facebook.com/aghaniyaenterprises', icon: Facebook },
  { name: 'Twitter', href: 'https://twitter.com/aghaniya', icon: Twitter },
  { name: 'Instagram', href: 'https://www.instagram.com/aghaniyaenterprises', icon: Instagram },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/aghaniya-enterprises-llp', icon: Linkedin },
  { name: 'YouTube', href: 'https://youtube.com/@aghaniya', icon: Youtube },
];

interface ContactInfoSidebarProps {
  addresses?: Address[];
}

export function ContactInfoSidebar({ addresses = [] }: ContactInfoSidebarProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard API unavailable; ignore gracefully
    }
  };

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-xl">
        <div
          className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-primary/10 blur-2xl"
          aria-hidden="true"
        />

        <CardHeader className="border-b border-slate-800/80 px-6 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Direct Channels
          </p>
          <CardTitle className="text-xl font-bold text-white">
            Contact Information
          </CardTitle>
        </CardHeader>

        <CardContent className="relative z-10 space-y-6 p-6">
          {/* Working Hours */}
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-primary">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Working Hours</h3>
              <p className="mt-1 text-sm text-slate-300">Monday – Saturday</p>
              <p className="text-xs text-slate-400">10:00 AM – 07:00 PM IST</p>
            </div>
          </div>

          {/* Helpline Numbers */}
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-primary">
              <Phone className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="text-sm font-semibold text-white">Helpline Numbers</h3>
              {[
                { label: '+91 70585 19247', href: 'tel:+917058519247' },
                { label: '+91 62033 01532', href: 'tel:+916203301532' },
              ].map((phone) => (
                <div key={phone.label} className="flex items-center justify-between gap-2">
                  <a
                    href={phone.href}
                    className="text-sm text-slate-300 hover:text-primary transition-colors"
                  >
                    {phone.label}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(phone.label, phone.label)}
                    aria-label={`Copy ${phone.label}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-400 hover:border-slate-700 hover:text-white transition-colors"
                  >
                    {copiedKey === phone.label ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Email */}
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-secondary">
              <Mail className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="text-sm font-semibold text-white">Email Support</h3>
              {[
                'aghaniyaenterprises@gmail.com',
                'support@aghaniyaenterprises.com',
              ].map((email) => (
                <div key={email} className="flex items-center justify-between gap-2">
                  <a
                    href={`mailto:${email}`}
                    className="truncate text-sm text-slate-300 hover:text-secondary transition-colors"
                  >
                    {email}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(email, email)}
                    aria-label={`Copy ${email}`}
                    className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-400 hover:border-slate-700 hover:text-white transition-colors"
                  >
                    {copiedKey === email ? (
                      <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Head Office Addresses */}
          {addresses.map((address) => (
            <div key={address.id} className="flex items-start gap-3.5 pt-2 border-t border-slate-800/80">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-primary">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-white">{address.label}</h3>
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                    Primary
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-400">{address.value}</p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {address.mapLink && (
                    <a
                      href={address.mapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-primary/50 hover:text-white transition-colors"
                    >
                      <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>Get Directions</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  {address.phone && (
                    <a
                      href={`tel:${address.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-primary transition-colors"
                    >
                      <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{address.phone}</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Social Links */}
          <div className="pt-4 border-t border-slate-800/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Connect With Us
            </h3>
            <div className="flex flex-wrap gap-2.5">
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
        </CardContent>
      </Card>

      {/* Self-Service Tools Card */}
      <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <CardContent className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Quick Self-Service Tools</h3>
          <div className="space-y-2.5">
            <Link
              to="/emi-calculator"
              className="group flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                  <Calculator className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">EMI Calculator</p>
                  <p className="text-xs text-slate-500">Estimate monthly repayments</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
            </Link>

            <Link
              to="/partners"
              className="group flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Handshake className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">Our Banking Partners</p>
                  <p className="text-xs text-slate-500">Explore banks &amp; NBFC tie-ups</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
