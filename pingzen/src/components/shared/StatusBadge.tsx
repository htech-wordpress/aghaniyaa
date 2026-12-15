import { Badge, type BadgeProps } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const STATUS_MAP: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  new: { label: 'New', variant: 'info' },
  contacted: { label: 'Contacted', variant: 'warning' },
  qualified: { label: 'Qualified', variant: 'purple' },
  proposal: { label: 'Proposal', variant: 'indigo' },
  negotiation: { label: 'Negotiation', variant: 'warning' },
  'in progress': { label: 'In Progress', variant: 'purple' },
  'in-progress': { label: 'In Progress', variant: 'purple' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'destructive' },
  active: { label: 'Active', variant: 'success' },
  inactive: { label: 'Inactive', variant: 'neutral' },
};

export interface StatusBadgeProps {
  status?: string | null;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const raw = (status || 'New').trim();
  const normalized = raw.toLowerCase();
  const mapped = STATUS_MAP[normalized];

  return (
    <Badge
      variant={mapped?.variant ?? 'neutral'}
      className={cn('whitespace-nowrap capitalize', className)}
    >
      {mapped?.label ?? raw}
    </Badge>
  );
}
