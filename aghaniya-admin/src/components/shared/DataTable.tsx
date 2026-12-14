import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { EmptyState, ErrorState, SkeletonLoader } from './FeedbackStates';

export interface ColumnDef<T> {
  id: string;
  header: string;
  accessor?: (row: T) => string | number | null | undefined;
  cell: (row: T) => React.ReactNode;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'center' | 'right';
  hideable?: boolean;
  defaultHidden?: boolean;
  headerClassName?: string;
  cellClassName?: string;
}

export interface SortState {
  key: string;
  direction: 'asc' | 'desc';
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  getRowId: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  toolbar?: React.ReactNode;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  bulkActions?: (selectedIds: string[], clearSelection: () => void) => React.ReactNode;
  sort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  page?: number;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  enableColumnVisibility?: boolean;
  mobileCardRenderer?: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  footer?: React.ReactNode;
  className?: string;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  toolbar,
  selectable = false,
  selectedIds,
  onSelectionChange,
  bulkActions,
  sort: controlledSort,
  onSortChange,
  page: controlledPage,
  pageSize: controlledPageSize,
  pageSizeOptions = [10, 20, 50],
  onPageChange,
  onPageSizeChange,
  enableColumnVisibility = false,
  mobileCardRenderer,
  onRowClick,
  footer,
  className,
}: DataTableProps<T>) {
  const [internalSort, setInternalSort] = useState<SortState | null>(null);
  const [internalPage, setInternalPage] = useState(1);
  const [internalPageSize, setInternalPageSize] = useState(pageSizeOptions[0] ?? 10);
  const [internalSelected, setInternalSelected] = useState<string[]>([]);
  const [hiddenColumnIds, setHiddenColumnIds] = useState<string[]>(() =>
    columns.filter((c) => c.defaultHidden).map((c) => c.id)
  );

  const sort = controlledSort !== undefined ? controlledSort : internalSort;
  const pageSize = controlledPageSize ?? internalPageSize;
  const activeSelectedIds = selectedIds ?? internalSelected;

  const setSelected = (next: string[]) => {
    if (onSelectionChange) {
      onSelectionChange(next);
    } else {
      setInternalSelected(next);
    }
  };

  const handleSort = (colId: string) => {
    const nextDir: 'asc' | 'desc' =
      sort?.key === colId && sort.direction === 'asc' ? 'desc' : 'asc';
    const nextSort = { key: colId, direction: nextDir };
    if (onSortChange) {
      onSortChange(nextSort);
    } else {
      setInternalSort(nextSort);
    }
  };

  const sortedData = useMemo(() => {
    if (controlledSort !== undefined && onSortChange) {
      // Parent handles sorting when both sort & onSortChange are controlled
      return data;
    }
    if (!sort) return data;
    const col = columns.find((c) => c.id === sort.key);
    if (!col) return data;
    const getVal = col.sortValue || col.accessor;
    if (!getVal) return data;

    const dir = sort.direction === 'asc' ? 1 : -1;
    return data.slice().sort((a, b) => {
      const va = getVal(a) ?? '';
      const vb = getVal(b) ?? '';
      if (typeof va === 'number' && typeof vb === 'number') {
        return (va - vb) * dir;
      }
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir;
    });
  }, [data, columns, sort, controlledSort, onSortChange]);

  const totalItems = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(controlledPage ?? internalPage, totalPages);

  const setPage = (next: number) => {
    const clamped = Math.max(1, Math.min(totalPages, next));
    if (onPageChange) {
      onPageChange(clamped);
    } else {
      setInternalPage(clamped);
    }
  };

  const setPageSize = (nextSize: number) => {
    if (onPageSizeChange) {
      onPageSizeChange(nextSize);
    } else {
      setInternalPageSize(nextSize);
      setInternalPage(1);
    }
  };

  const pagedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenColumnIds.includes(c.id)),
    [columns, hiddenColumnIds]
  );

  const pagedIds = useMemo(() => pagedData.map(getRowId), [pagedData, getRowId]);
  const allPagedSelected =
    pagedIds.length > 0 && pagedIds.every((id) => activeSelectedIds.includes(id));
  const somePagedSelected =
    !allPagedSelected && pagedIds.some((id) => activeSelectedIds.includes(id));

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      const merged = Array.from(new Set([...activeSelectedIds, ...pagedIds]));
      setSelected(merged);
    } else {
      setSelected(activeSelectedIds.filter((id) => !pagedIds.includes(id)));
    }
  };

  const toggleSelectRow = (id: string, checked: boolean) => {
    if (checked) {
      setSelected(Array.from(new Set([...activeSelectedIds, id])));
    } else {
      setSelected(activeSelectedIds.filter((item) => item !== id));
    }
  };

  const hideableColumns = columns.filter((c) => c.hideable);

  if (error) {
    return <ErrorState description={error} onRetry={onRetry} className={className} />;
  }

  return (
    <div className={cn('space-y-4', className)}>
      {(toolbar || enableColumnVisibility || (selectable && activeSelectedIds.length > 0)) && (
        <div className="flex flex-col gap-3">
          {(toolbar || (enableColumnVisibility && hideableColumns.length > 0)) && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex-1 min-w-0">{toolbar}</div>
              {enableColumnVisibility && hideableColumns.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="shrink-0 self-start sm:self-auto">
                      <Columns3 className="h-4 w-4" />
                      Columns
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {hideableColumns.map((col) => (
                      <DropdownMenuCheckboxItem
                        key={col.id}
                        checked={!hiddenColumnIds.includes(col.id)}
                        onCheckedChange={(checked) => {
                          setHiddenColumnIds((prev) =>
                            checked ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                          );
                        }}
                      >
                        {col.header}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}

          {selectable && activeSelectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/25 bg-primary/5 px-3.5 py-2 text-sm">
              <span className="font-medium text-foreground">
                {activeSelectedIds.length} selected
              </span>
              <div className="flex items-center gap-2">
                {bulkActions?.(activeSelectedIds, () => setSelected([]))}
                <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
                  Clear selection
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <SkeletonLoader rows={6} variant="table" />
      ) : pagedData.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      ) : (
        <>
          {mobileCardRenderer && (
            <div className="space-y-3 md:hidden">
              {pagedData.map((row) => (
                <div key={getRowId(row)}>{mobileCardRenderer(row)}</div>
              ))}
            </div>
          )}

          <div
            className={cn(
              'rounded-lg border border-border bg-card overflow-hidden',
              mobileCardRenderer && 'hidden md:block'
            )}
          >
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  {selectable && (
                    <TableHead className="w-10 px-4">
                      <Checkbox
                        aria-label="Select all rows on current page"
                        checked={allPagedSelected}
                        indeterminate={somePagedSelected}
                        onCheckedChange={toggleSelectAll}
                      />
                    </TableHead>
                  )}
                  {visibleColumns.map((col) => {
                    const isSorted = sort?.key === col.id;
                    const alignClass =
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';

                    return (
                      <TableHead
                        key={col.id}
                        aria-sort={
                          col.sortable
                            ? isSorted
                              ? sort.direction === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : 'none'
                            : undefined
                        }
                        className={cn(
                          'px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap',
                          alignClass,
                          col.headerClassName
                        )}
                      >
                        {col.sortable ? (
                          <button
                            type="button"
                            onClick={() => handleSort(col.id)}
                            className={cn(
                              'inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider hover:text-foreground transition-colors',
                              col.align === 'right' && 'ml-auto',
                              col.align === 'center' && 'mx-auto'
                            )}
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              sort.direction === 'asc' ? (
                                <ArrowUp className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <ArrowDown className="h-3.5 w-3.5 text-primary" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 opacity-45" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedData.map((row) => {
                  const rowId = getRowId(row);
                  const isSelected = activeSelectedIds.includes(rowId);

                  return (
                    <TableRow
                      key={rowId}
                      data-state={isSelected ? 'selected' : undefined}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn(onRowClick && 'cursor-pointer')}
                    >
                      {selectable && (
                        <TableCell className="w-10 px-4" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            aria-label={`Select row ${rowId}`}
                            checked={isSelected}
                            onCheckedChange={(checked) => toggleSelectRow(rowId, checked)}
                          />
                        </TableCell>
                      )}
                      {visibleColumns.map((col) => {
                        const alignClass =
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left';

                        return (
                          <TableCell
                            key={col.id}
                            className={cn('px-4 py-3 text-sm', alignClass, col.cellClassName)}
                          >
                            {col.cell(row)}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
              </TableBody>
              {footer}
            </Table>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-sm text-muted-foreground pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="tabular-nums">
                Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, totalItems)} of {totalItems}
              </span>
              <div className="flex items-center gap-2">
                <label htmlFor="dt-page-size" className="text-xs whitespace-nowrap">
                  Rows per page
                </label>
                <div className="w-20">
                  <NativeSelect
                    id="dt-page-size"
                    value={String(pageSize)}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="h-8 text-xs"
                  >
                    {pageSizeOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Button>
                <span className="px-2 text-xs font-medium text-foreground tabular-nums">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
