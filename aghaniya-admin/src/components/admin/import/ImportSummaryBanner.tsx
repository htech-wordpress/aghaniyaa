import { CheckCircle2, RotateCcw, TrendingUp, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import type { BatchImportResult } from '@/lib/leadImport';

interface ImportSummaryBannerProps {
  result: BatchImportResult;
  onReset: () => void;
}

export function ImportSummaryBanner({ result, onReset }: ImportSummaryBannerProps) {
  return (
    <Card className="border-success/30 bg-success-subtle/30">
      <CardContent className="p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success/15 text-success">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">
                Import Completed Successfully
              </h2>
              <p className="text-sm text-muted-foreground">
                {result.importedCount} lead{result.importedCount === 1 ? '' : 's'} saved to Firebase RTDB
                {result.skippedCount > 0 ? ` • ${result.skippedCount} invalid skipped` : ''}
                {result.failedCount > 0 ? ` • ${result.failedCount} failed` : ''}
                {result.unassignedCount > 0 ? ` • ${result.unassignedCount} in unassigned pool` : ''}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onReset}>
              <RotateCcw className="h-4 w-4" />
              Import Another File
            </Button>
            <Button size="sm" asChild>
              <Link to="/leads/manual">
                <Users className="h-4 w-4" />
                View Manual Leads
              </Link>
            </Button>
            <Button size="sm" variant="secondary" asChild>
              <Link to="/performance-dashboard">
                <TrendingUp className="h-4 w-4" />
                Performance Dashboard
              </Link>
            </Button>
          </div>
        </div>

        {result.perAgentCounts.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Agent Assignment Summary
            </p>
            <div className="flex flex-wrap gap-2">
              {result.perAgentCounts.map((item) => (
                <Badge key={item.agentId} variant="success" className="py-1 px-3">
                  <span className="font-semibold">{item.name}</span>
                  {item.agentCode && <span className="opacity-80">({item.agentCode})</span>}
                  <span>• {item.count} assigned</span>
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
