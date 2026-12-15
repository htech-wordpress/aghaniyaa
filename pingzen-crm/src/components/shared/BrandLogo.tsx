import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface BrandLogoProps {
  src?: string | null;
  fallbackSrc?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeClasses: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-7 w-7 rounded-md text-[11px]',
  md: 'h-8 w-8 rounded-lg text-xs',
  lg: 'h-11 w-11 rounded-xl text-sm',
};

function getBrandInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'BR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function BrandLogo({
  src,
  fallbackSrc,
  name,
  size = 'md',
  className,
}: BrandLogoProps) {
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const primary = src?.trim() || '';
  const secondary = fallbackSrc?.trim() || '';

  const resolvedSrc =
    primary && !failedSrcs[primary]
      ? primary
      : secondary && secondary !== primary && !failedSrcs[secondary]
        ? secondary
        : '';

  if (resolvedSrc) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden border border-border/70 bg-white p-0.5 shadow-2xs',
          sizeClasses[size],
          className
        )}
      >
        <img
          src={resolvedSrc}
          alt={name}
          onError={() =>
            setFailedSrcs((prev) =>
              prev[resolvedSrc] ? prev : { ...prev, [resolvedSrc]: true }
            )
          }
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center bg-primary font-semibold tracking-tight text-primary-foreground shadow-2xs',
        sizeClasses[size],
        className
      )}
    >
      {getBrandInitials(name)}
    </div>
  );
}
