import { Building2, ExternalLink, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Branch } from '@/lib/branches';
import type { Address } from '@/lib/stats';

interface FooterBranchesBarProps {
  branches: Branch[];
  addresses?: Address[];
}

export function FooterBranchesBar({ branches, addresses = [] }: FooterBranchesBarProps) {
  const hasBranches = branches.length > 0;
  const hasAddresses = addresses.length > 0;

  if (!hasBranches && !hasAddresses) {
    return null;
  }

  const totalCount = branches.length + addresses.length;

  return (
    <section
      aria-label="Our Branch Network"
      className="border-b border-slate-800/80 bg-slate-900/50"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pan-India Presence</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Our Branches &amp; Offices
            </h2>
            <p className="text-sm text-slate-400">
              Visit any of our {totalCount} active {totalCount === 1 ? 'location' : 'locations'} for personalized loan assistance.
            </p>
          </div>

          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80 transition-colors self-start sm:self-auto"
          >
            <span>Schedule a Branch Visit</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {addresses.map((address) => (
            <article
              key={`addr-${address.id}`}
              className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-4 transition-all hover:border-primary/40 hover:bg-slate-900"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold text-white truncate">
                      {address.label || 'Head Office'}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                    Head Office
                  </span>
                </div>

                <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-400">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500 mt-0.5" aria-hidden="true" />
                  <span>{address.value}</span>
                </p>
              </div>

              {(address.phone || address.mapLink) && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs">
                  {address.phone ? (
                    <a
                      href={`tel:${address.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 text-slate-300 hover:text-primary transition-colors"
                    >
                      <Phone className="h-3 w-3 text-primary" aria-hidden="true" />
                      <span>{address.phone}</span>
                    </a>
                  ) : (
                    <span />
                  )}

                  {address.mapLink && (
                    <a
                      href={address.mapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      <span>Directions</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}

          {branches.map((branch) => (
            <article
              key={branch.id}
              className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-4 transition-all hover:border-secondary/40 hover:bg-slate-900"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">{branch.name}</h3>
                      <p className="text-[11px] text-slate-400 truncate">
                        {[branch.city, branch.state].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-400">
                    Branch
                  </span>
                </div>

                {branch.address && (
                  <p className="text-xs leading-relaxed text-slate-400 line-clamp-2">
                    {branch.address}
                  </p>
                )}
              </div>

              {(branch.phone || branch.mapLink) && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs">
                  {branch.phone ? (
                    <a
                      href={`tel:${branch.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 text-slate-300 hover:text-primary transition-colors"
                    >
                      <Phone className="h-3 w-3 text-primary" aria-hidden="true" />
                      <span>{branch.phone}</span>
                    </a>
                  ) : (
                    <span />
                  )}

                  {branch.mapLink && (
                    <a
                      href={branch.mapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-secondary hover:underline"
                    >
                      <span>View Map</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
