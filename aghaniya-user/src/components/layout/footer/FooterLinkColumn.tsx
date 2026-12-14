import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface FooterNavLink {
  label: string;
  to: string;
}

interface FooterLinkColumnProps {
  title: string;
  links: FooterNavLink[];
  footerLink?: FooterNavLink;
}

export function FooterLinkColumn({ title, links, footerLink }: FooterLinkColumnProps) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
        {title}
      </h3>
      <ul className="space-y-2.5 text-sm">
        {links.map((item) => (
          <li key={`${item.to}-${item.label}`}>
            <Link
              to={item.to}
              className="group inline-flex items-center gap-1.5 text-slate-400 transition-colors hover:text-white"
            >
              <ChevronRight
                className="h-3.5 w-3.5 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
        {footerLink && (
          <li className="pt-1">
            <Link
              to={footerLink.to}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>{footerLink.label}</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}
