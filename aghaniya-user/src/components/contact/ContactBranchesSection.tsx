import { useMemo, useState } from 'react';
import { Building2, ExternalLink, MapPin, Phone, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { Branch } from '@/lib/branches';
import type { Address } from '@/lib/stats';

interface ContactBranchesSectionProps {
  branches: Branch[];
  addresses?: Address[];
}

export function ContactBranchesSection({
  branches,
  addresses = [],
}: ContactBranchesSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.state.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q)
    );
  }, [branches, searchQuery]);

  const totalCount = addresses.length + branches.length;
  if (totalCount === 0) return null;

  return (
    <section id="branches-network" className="pt-14 pb-6 scroll-mt-24">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-8">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Offices &amp; Branches</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Our Active Branch Network
          </h2>
          <p className="text-sm text-slate-600">
            Visit our Head Office or any of our {branches.length} active regional{' '}
            {branches.length === 1 ? 'branch' : 'branches'} for in-person assistance.
          </p>
        </div>

        {branches.length > 3 && (
          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by city, state, or branch..."
              aria-label="Filter branches"
              className="pl-9 h-10 bg-white border-slate-200"
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {!searchQuery.trim() &&
          addresses.map((address) => (
            <Card
              key={`ho-${address.id}`}
              className="flex flex-col justify-between rounded-2xl border border-primary/25 bg-white shadow-sm hover:shadow-md transition-shadow overflow-hidden"
            >
              <div>
                <CardHeader className="border-b border-slate-100 bg-primary/5 pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                        <Building2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="text-base font-bold text-slate-900 truncate">
                          {address.label || 'Head Office'}
                        </CardTitle>
                        <p className="text-xs text-slate-500">Corporate Headquarters</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                      Head Office
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start gap-2.5 text-sm text-slate-600">
                    <MapPin className="h-4 w-4 shrink-0 text-primary mt-0.5" aria-hidden="true" />
                    <span className="leading-relaxed">{address.value}</span>
                  </div>

                  {address.phone && (
                    <div className="flex items-center gap-2.5 text-sm">
                      <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <a
                        href={`tel:${address.phone.replace(/\s+/g, '')}`}
                        className="font-medium text-slate-700 hover:text-primary transition-colors"
                      >
                        {address.phone}
                      </a>
                    </div>
                  )}
                </CardContent>
              </div>

              {address.mapLink && (
                <div className="px-5 pb-5 pt-2 mt-auto">
                  <a
                    href={address.mapLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-primary/40 hover:bg-primary hover:text-white"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Get Directions</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              )}
            </Card>
          ))}

        {filteredBranches.map((branch) => (
          <Card
            key={branch.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-shadow overflow-hidden"
          >
            <div>
              <CardHeader className="border-b border-slate-100 bg-slate-50/70 pb-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/15 text-secondary">
                      <MapPin className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="text-base font-bold text-slate-900 truncate">
                        {branch.name}
                      </CardTitle>
                      <p className="text-xs text-slate-500 truncate">
                        {branch.city}, {branch.state}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                    Active
                  </span>
                </div>
              </CardHeader>

              <CardContent className="p-5 space-y-3">
                <div className="flex items-start gap-2.5 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 shrink-0 text-secondary mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    {branch.address}
                    <br />
                    <span className="text-slate-500">
                      {branch.city}, {branch.state}
                    </span>
                  </p>
                </div>

                {branch.phone && (
                  <div className="flex items-center gap-2.5 text-sm">
                    <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <a
                      href={`tel:${branch.phone.replace(/\s+/g, '')}`}
                      className="font-medium text-slate-700 hover:text-primary transition-colors"
                    >
                      {branch.phone}
                    </a>
                  </div>
                )}
              </CardContent>
            </div>

            {branch.mapLink && (
              <div className="px-5 pb-5 pt-2 mt-auto">
                <a
                  href={branch.mapLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-secondary/40 hover:bg-secondary hover:text-white"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View on Map</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            )}
          </Card>
        ))}
      </div>

      {searchQuery.trim() && filteredBranches.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No branches found matching &ldquo;{searchQuery}&rdquo;.
        </div>
      )}
    </section>
  );
}
