import { useMemo } from 'react';
import {
  FileSpreadsheet,
  Inbox,
  MousePointerClick,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  NativeSelect,
} from '@/components/ui';
import { FormField } from '@/components/shared';
import type { AgentOption, AssignmentStrategy, PreparedImportRow } from '@/lib/leadImport';
import { cn } from '@/lib/utils';

interface AgentAssignmentPanelProps {
  agents: AgentOption[];
  loadingAgents: boolean;
  strategy: AssignmentStrategy;
  singleAgentId: string;
  roundRobinAgentIds: string[];
  columnFallbackAgentId: string;
  preparedRows: PreparedImportRow[];
  onStrategyChange: (strategy: AssignmentStrategy) => void;
  onSingleAgentChange: (agentId: string) => void;
  onRoundRobinToggle: (agentId: string) => void;
  onRoundRobinBulkSelect: (agentIds: string[]) => void;
  onColumnFallbackChange: (agentId: string) => void;
}

const STRATEGIES: Array<{
  id: AssignmentStrategy;
  title: string;
  description: string;
  icon: typeof RefreshCw;
}> = [
  {
    id: 'round-robin',
    title: 'Round-Robin Distribution',
    description: 'Auto-split valid leads evenly across selected active agents.',
    icon: RefreshCw,
  },
  {
    id: 'single',
    title: 'Assign All to One Agent',
    description: 'Route every valid lead in this import to a single assignee.',
    icon: UserCheck,
  },
  {
    id: 'column',
    title: 'Match Spreadsheet Column',
    description: 'Use the Assigned Agent column (ID, Email, or Name) in your file.',
    icon: FileSpreadsheet,
  },
  {
    id: 'manual',
    title: 'Manual / Bulk Table Pick',
    description: 'Select rows or edit assignees individually in the table below.',
    icon: MousePointerClick,
  },
  {
    id: 'unassigned',
    title: 'Unassigned Pool',
    description: 'Import without assigning now; assign later from Leads tables.',
    icon: Inbox,
  },
];

export function AgentAssignmentPanel({
  agents,
  loadingAgents,
  strategy,
  singleAgentId,
  roundRobinAgentIds,
  columnFallbackAgentId,
  preparedRows,
  onStrategyChange,
  onSingleAgentChange,
  onRoundRobinToggle,
  onRoundRobinBulkSelect,
  onColumnFallbackChange,
}: AgentAssignmentPanelProps) {
  const activeAgents = useMemo(
    () => agents.filter((a) => a.status === 'active'),
    [agents]
  );

  const assignmentBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    let unassigned = 0;

    for (const row of preparedRows) {
      if (!row.isValid) continue;
      if (row.assignedAgentKey) {
        counts.set(row.assignedAgentKey, (counts.get(row.assignedAgentKey) || 0) + 1);
      } else {
        unassigned++;
      }
    }

    const perAgent = Array.from(counts.entries())
      .map(([id, count]) => ({
        agent: agents.find((a) => a.id === id),
        id,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return { perAgent, unassigned };
  }, [preparedRows, agents]);

  const roleOnlyAgents = useMemo(
    () => activeAgents.filter((a) => a.role === 'agent').map((a) => a.id),
    [activeAgents]
  );

  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">2. Agent Assignment Strategy</CardTitle>
            <CardDescription>
              Choose how imported leads are routed to your team. Assigned leads appear immediately in each agent&apos;s workspace and performance metrics.
            </CardDescription>
          </div>
          <Badge variant="neutral" className="self-start sm:self-auto">
            <Users className="h-3.5 w-3.5" />
            {loadingAgents ? 'Loading team...' : `${activeAgents.length} Active Team Members`}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STRATEGIES.map((item) => {
            const Icon = item.icon;
            const active = strategy === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onStrategyChange(item.id)}
                className={cn(
                  'flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-all',
                  active
                    ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                    : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40'
                )}
              >
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg',
                    active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground leading-tight">{item.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground leading-snug">{item.description}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Strategy-specific configuration */}
        {strategy === 'single' && (
          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <FormField
              label="Select Target Agent / Manager"
              htmlFor="single-agent-select"
              description="All valid imported rows will be assigned directly to this team member."
              className="max-w-md"
            >
              <NativeSelect
                id="single-agent-select"
                value={singleAgentId}
                onChange={(e) => onSingleAgentChange(e.target.value)}
              >
                <option value="">— Select an active agent —</option>
                {activeAgents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name} ({agent.agentId || agent.role}) — {agent.currentLeadCount} existing leads
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
        )}

        {strategy === 'round-robin' && (
          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Select Agents for Round-Robin Pool ({roundRobinAgentIds.length} selected)
                </p>
                <p className="text-xs text-muted-foreground">
                  Valid rows are distributed evenly in rotation across checked team members.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onRoundRobinBulkSelect(roleOnlyAgents)}
                  disabled={roleOnlyAgents.length === 0}
                >
                  Agents Only ({roleOnlyAgents.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onRoundRobinBulkSelect(activeAgents.map((a) => a.id))}
                  disabled={activeAgents.length === 0}
                >
                  Select All ({activeAgents.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onRoundRobinBulkSelect([])}
                  disabled={roundRobinAgentIds.length === 0}
                >
                  Clear
                </Button>
              </div>
            </div>

            {activeAgents.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active agents found in the system. Add agents in Agent Management first.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {activeAgents.map((agent) => {
                  const checked = roundRobinAgentIds.includes(agent.id);
                  return (
                    <label
                      key={agent.id}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg border p-3 cursor-pointer transition-colors',
                        checked
                          ? 'border-primary/50 bg-primary/5'
                          : 'border-border bg-background hover:bg-muted/40'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => onRoundRobinToggle(agent.id)}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{agent.name}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {agent.agentId || agent.email} • {agent.role}
                          </p>
                        </div>
                      </div>
                      <Badge variant="neutral" className="shrink-0 tabular-nums">
                        {agent.currentLeadCount} leads
                      </Badge>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {strategy === 'column' && (
          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
            <FormField
              label="Fallback Assignee (for unmatched or blank rows)"
              htmlFor="column-fallback-select"
              description="Rows with a matching Agent ID, Email, or Name are automatically linked; all others go here."
              className="max-w-md"
            >
              <NativeSelect
                id="column-fallback-select"
                value={columnFallbackAgentId}
                onChange={(e) => onColumnFallbackChange(e.target.value)}
              >
                <option value="">Leave Unassigned</option>
                {activeAgents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name} ({agent.agentId || agent.role})
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
        )}

        {strategy === 'manual' && (
          <div className="rounded-xl border border-info/30 bg-info-subtle px-4 py-3 text-sm text-foreground">
            Use the checkboxes in the preview table below to select multiple leads and bulk-assign them, or pick an agent inline on any individual row.
          </div>
        )}

        {/* Live Allocation Preview */}
        {preparedRows.length > 0 && (
          <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Live Allocation Preview
              </p>
              <span className="text-xs text-muted-foreground">
                {assignmentBreakdown.unassigned > 0
                  ? `${assignmentBreakdown.unassigned} valid row(s) unassigned`
                  : 'All valid rows assigned'}
              </span>
            </div>

            {assignmentBreakdown.perAgent.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No agents currently assigned. Select agents above or assign rows directly in the preview table.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {assignmentBreakdown.perAgent.map(({ agent, id, count }) => (
                  <Badge key={id} variant="info" className="py-1 px-2.5">
                    <span className="font-semibold">{agent?.name || 'Agent'}</span>
                    {agent?.agentId && <span className="opacity-75">({agent.agentId})</span>}
                    <span className="font-bold">+{count}</span>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
