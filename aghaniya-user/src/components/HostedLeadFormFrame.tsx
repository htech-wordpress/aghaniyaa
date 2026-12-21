import { useState } from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ResolvedLeadFormConfig } from '@/lib/brandLinks';

interface HostedLeadFormFrameProps {
  title: string;
  config?: ResolvedLeadFormConfig;
  href?: string;
  embedUrl?: string;
  minHeightClassName?: string;
}

export function HostedLeadFormFrame({
  title,
  config,
  href: propHref,
  embedUrl: propEmbedUrl,
  minHeightClassName = 'min-h-[700px] sm:min-h-[760px]',
}: HostedLeadFormFrameProps) {
  const [loaded, setLoaded] = useState(false);

  const mode = config?.mode ?? (propEmbedUrl ? 'iframe' : 'link');
  const href = config?.href || propHref || '';
  const embedUrl = config?.embedUrl || propEmbedUrl || '';
  const iframeTitle = config?.title || title;
  const iframeStyle = config?.height ? { minHeight: config.height } : undefined;
  const linkLabel = config?.label || title;

  if (mode === 'link' && href) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 text-center space-y-5">
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Click below to open our secure application form in a new tab.
          </p>
        </div>

        <Button asChild size="lg" className="h-12 px-8 text-base font-semibold shadow-md shadow-primary/20">
          <a href={href} target="_blank" rel="noopener noreferrer">
            {linkLabel}
            <ArrowUpRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </a>
        </Button>

        <p className="text-xs text-slate-500">Secured by Aghaniya Enterprises LLP</p>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-white">
      {!loaded && (
        <div
          style={iframeStyle}
          className={`flex flex-col items-center justify-center gap-3 bg-slate-50/70 text-slate-500 ${
            iframeStyle ? '' : minHeightClassName
          }`}
        >
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
          <span className="text-sm font-medium">Loading secure application form...</span>
        </div>
      )}
      <iframe
        src={embedUrl}
        title={iframeTitle}
        onLoad={() => setLoaded(true)}
        style={iframeStyle}
        className={`w-full border-0 bg-white ${iframeStyle ? '' : minHeightClassName} ${
          loaded ? 'block' : 'absolute inset-0 opacity-0'
        }`}
        loading="lazy"
        allow="clipboard-write"
      />
    </div>
  );
}
