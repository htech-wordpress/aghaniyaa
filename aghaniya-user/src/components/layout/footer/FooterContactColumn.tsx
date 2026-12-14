import { ArrowRight, Calculator, Clock, Mail, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';

export function FooterContactColumn() {
  return (
    <div className="space-y-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
        Customer Support
      </h3>

      <ul className="space-y-3 text-sm">
        <li className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-primary">
            <Phone className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs text-slate-500">Helpline Numbers</p>
            <a
              href="tel:+917058519247"
              className="block text-slate-300 hover:text-white transition-colors"
            >
              +91 70585 19247
            </a>
            <a
              href="tel:+916203301532"
              className="block text-slate-300 hover:text-white transition-colors"
            >
              +91 62033 01532
            </a>
          </div>
        </li>

        <li className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-primary">
            <Mail className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs text-slate-500">Email Support</p>
            <a
              href="mailto:aghaniyaenterprises@gmail.com"
              className="block truncate text-slate-300 hover:text-white transition-colors"
            >
              aghaniyaenterprises@gmail.com
            </a>
          </div>
        </li>

        <li className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-primary">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs text-slate-500">Working Hours</p>
            <p className="text-slate-300">Mon – Sat: 10:00 AM – 07:00 PM</p>
          </div>
        </li>
      </ul>

      <div className="flex flex-wrap gap-2 pt-2">
        <Link
          to="/contact"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-primary/90"
        >
          <span>Get in Touch</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          to="/emi-calculator"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800"
        >
          <Calculator className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
          <span>EMI Calculator</span>
        </Link>
      </div>
    </div>
  );
}
