import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, UserPlus, XCircle } from 'lucide-react';
import { SearchInput, StatusBadge } from '@/components/shared';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import type { AgentOption, PreparedImportRow } from '@/lib/leadImport';

interface ImportPreviewTableProps {
  rows: PreparedImportRow[];
  agents: AgentOption[];
  selectedRowNumbers: number[];
  onSelectionChange: (rowNumbers: number[]) => void;
  onAssignRow: (rowNumber: number, agentId: string) => void;
  onBulkAssignRows: (rowNumbers: number[], agentId: string) => void;
}

type RowFilterMode = 'all' | 'assigned' | 'unassigned' | 'issues';

export function ImportPreviewTable({
  rows,
  agents,
  selectedRowNumbers,
  onSelectionChange,
  onAssignRow,
  onBulkAssignRows,
}: ImportPreviewTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<RowFilterMode>('all');
  const [bulkAgentId, setBulkAgentId] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const activeAgents = useMemo(() => agents.filter((a) => a.status === 'active'), [agents]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (filterMode === 'assigned' && !row.assignedAgentKey) return false;
      if (filterMode === 'unassigned' && (row.assignedAgentKey || !row.isValid)) return false;
      if (filterMode === 'issues' && row.isValid && row.warnings.length === 0) return false;

      if (!q) return true;
      return (
        row.fullName.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.mobile.toLowerCase().includes(q) ||
        row.city.toLowerCase().includes(q) ||
        row.loanType.toLowerCase().includes(q)
      );
    });
  }, [rows, filterMode, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage]);

  const selectablePageRowNums = useMemo(
    () => pagedRows.filter((r) => r.isValid).map((r) => r.rowNumber),
    [pagedRows]
  );

  const allPageSelected =
    selectablePageRowNums.length > 0 &&
    selectablePageRowNums.every((n) => selectedRowNumbers.includes(n));

  const somePageSelected =
    selectablePageRowNums.some((n) => selectedRowNumbers.includes(n)) && !allPageSelected;

  const togglePageSelection = (checked: boolean) => {
    if (checked) {
      const merged = Array.from(new Set([...selectedRowNumbers, ...selectablePageRowNums]));
      onSelectionChange(merged);
    } else {
      const pageSet = new Set(selectablePageRowNums);
      onSelectionChange(selectedRowNumbers.filter((n) => !pageSet.has(n)));
    }
  };

  const toggleRowSelection = (rowNumber: number, checked: boolean) => {
    if (checked) {
      onSelectionChange([...selectedRowNumbers, rowNumber]);
    } else {
      onSelectionChange(selectedRowNumbers.filter((n) => n !== rowNumber));
    }
  };

  const handleApplyBulk = () => {
    if (selectedRowNumbers.length === 0) return;
    onBulkAssignRows(selectedRowNumbers, bulkAgentId);
    onSelectionChange([]);
  };

  return (
    <Card>
      <CardHeader className="border-b border-border pb-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">3. Preview Rows &amp; Fine-Tune Assignments</CardTitle>
            <CardDescription>
              Verify parsed customer data, inspect row validation, and override or bulk-assign agents before importing.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Showing {filteredRows.length} of {rows.length} rows</span>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                setPage(1);
              }}
              placeholder="Search name, phone, email, city..."
              label="Search preview rows"
              className="w-full sm:w-64"
            />

            <NativeSelect
              aria-label="Filter preview rows"
              value={filterMode}
              onChange={(e) => {
                setFilterMode(e.target.value as RowFilterMode);
                setPage(1);
              }}
              className="w-full sm:w-44"
            >
              <option value="all">All Rows ({rows.length})</option>
              <option value="assigned">
                Assigned ({rows.filter((r) => Boolean(r.assignedAgentKey)).length})
              </option>
              <option value="unassigned">
                Unassigned ({rows.filter((r) => r.isValid && !r.assignedAgentKey).length})
              </option>
              <option value="issues">
                Warnings / Invalid ({rows.filter((r) => !r.isValid || r.warnings.length > 0).length})
              </option>
            </NativeSelect>
          </div>

          {selectedRowNumbers.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
              <span className="text-xs font-semibold text-foreground">
                {selectedRowNumbers.length} selected
              </span>
              <NativeSelect
                aria-label="Bulk assign target agent"
                value={bulkAgentId}
                onChange={(e) => setBulkAgentId(e.target.value)}
                className="h-8 w-52 text-xs"
              >
                <option value="">Unassign selected</option>
                {activeAgents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.agentId || a.role})
                  </option>
                ))}
              </NativeSelect>
              <Button type="button" size="sm" onClick={handleApplyBulk}>
                <UserPlus className="h-3.5 w-3.5" />
                Apply
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onSelectionChange([])}
              >
                Clear
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    aria-label="Select all valid rows on page"
                    checked={allPageSelected}
                    indeterminate={somePageSelected}
                    onCheckedChange={togglePageSelection}
                  />
                </TableHead>
                <TableHead className="w-14">#</TableHead>
                <TableHead>Lead</TableHead>
                <TableHead>Category / Loan</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Validation</TableHead>
                <TableHead className="min-w-[230px]">Assigned Agent</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {pagedRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                    No parsed rows match your filter.
                  </TableCell>
                </TableRow>
              ) : (
                pagedRows.map((row) => {
                  const checked = selectedRowNumbers.includes(row.rowNumber);
                  return (
                    <TableRow key={row.rowNumber} className={!row.isValid ? 'bg-destructive/5' : undefined}>
                      <TableCell>
                        <Checkbox
                          aria-label={`Select row ${row.rowNumber}`}
                          disabled={!row.isValid}
                          checked={checked}
                          onCheckedChange={(val) => toggleRowSelection(row.rowNumber, val)}
                        />
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {row.rowNumber}
                      </TableCell>
                      <TableCell>
                        <div className="min-w-[160px]">
                          <p className="font-medium text-foreground">
                            {row.fullName || 'Unnamed Lead'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {[row.mobile, row.email].filter(Boolean).join(' • ') || 'No contact info'}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="purple">{row.loanType || row.category}</Badge>
                            {row.amount && (
                              <span className="text-xs font-medium tabular-nums text-foreground">
                                ₹{Number(row.amount).toLocaleString('en-IN') || row.amount}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">Source: {row.source}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {[row.city, row.state].filter(Boolean).join(', ') || '—'}
                      </TableCell>
                      <TableCell>
                        {!row.isValid ? (
                          <div className="flex items-start gap-1.5 text-xs text-destructive">
                            <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{row.errors.join(', ')}</span>
                          </div>
                        ) : row.warnings.length > 0 ? (
                          <div className="flex items-start gap-1.5 text-xs text-warning">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{row.warnings.join(', ')}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                            <StatusBadge status="New" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {row.isValid ? (
                          <NativeSelect
                            aria-label={`Assign row ${row.rowNumber}`}
                            value={row.assignedAgentKey}
                            onChange={(e) => onAssignRow(row.rowNumber, e.target.value)}
                            className="h-8 text-xs"
                          >
                            <option value="">Unassigned Pool</option>
                            {activeAgents.map((agent) => (
                              <option key={agent.id} value={agent.id}>
                                {agent.name} ({agent.agentId || agent.role})
                              </option>
                            ))}
                          </NativeSelect>
                        ) : (
                          <span className="text-xs text-muted-foreground">Skipped (invalid)</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">
              Page {safePage} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
