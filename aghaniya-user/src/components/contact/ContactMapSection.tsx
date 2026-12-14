import { ExternalLink, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { Address } from '@/lib/stats';

interface ContactMapSectionProps {
  headOffice?: Address;
}

export function ContactMapSection({ headOffice }: ContactMapSectionProps) {
  const directionsUrl =
    headOffice?.mapLink ||
    'https://www.google.com/maps/dir//Sohrab+Hall,+Tadiwala+Rd,+Sangamvadi,+Pune,+Maharashtra+411001';

  return (
    <section className="pt-8" aria-label="Office Location Map">
      <Card className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {headOffice?.label || 'Head Office'} — Pune Location Map
              </h3>
              <p className="text-xs text-slate-500">
                {headOffice?.value ||
                  'Sohrab Hall, 2nd Floor, Near Pune Station, Pune - 411001, India'}
              </p>
            </div>
          </div>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-primary/40 hover:text-primary transition-colors"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <iframe
          title="Aghaniya Enterprises LLP Head Office Location Map"
          src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3783.141872851493!2d73.87327347602334!3d18.527632982567285!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bc2c0587747e4eb%3A0xc3bba5b8b6c4eb82!2sSohrab%20Hall!5e0!3m2!1sen!2sin!4v1709548000000!5m2!1sen!2sin"
          width="100%"
          height="420"
          style={{ border: 0 }}
          allowFullScreen
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </Card>
    </section>
  );
}
