import React from 'react';
import { Filter, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface ActiveFilterChip {
  key: string;
  label: string;
  value: string;
  onRemove?: () => void;
}

export interface FilterBarProps {
  children: React.ReactNode;
  activeFilters?: ActiveFilterChip[];
  onClearAll?: () => void;
  actions?: React.ReactNode;
  className?: string;
}

export function FilterBar({
  children,
  activeFilters = [],
  onClearAll,
  actions,
  className,
}: FilterBarProps) {
  const hasActive = activeFilters.length > 0;

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
          {children}
        </div>

        {(hasActive || actions) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasActive && onClearAll && (
              <Button variant="ghost" size="sm" onClick={onClearAll} className="text-muted-foreground">
                <X className="h-3.5 w-3.5" />
                Clear filters ({activeFilters.length})
              </Button>
            )}
            {actions}
          </div>
        )}
      </div>

      {hasActive && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1 text-muted-foreground mr-1">
            <Filter className="h-3 w-3" />
            Active:
          </span>
          {activeFilters.map((chip) => (
            <Badge key={chip.key} variant="neutral" className="gap-1.5 pr-1.5 font-normal">
              <span className="text-muted-foreground">{chip.label}:</span>
              <span className="font-medium text-foreground">{chip.value}</span>
              {chip.onRemove && (
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Remove ${chip.label} filter`}
                  className="rounded-full p-0.5 hover:bg-background/80"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
