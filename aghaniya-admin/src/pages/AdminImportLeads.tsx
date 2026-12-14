import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, FileSpreadsheet, Upload, UserCheck, Users, AlertTriangle } from 'lucide-react';
import { get, ref } from 'firebase/database';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { AgentAssignmentPanel } from '@/components/admin/import/AgentAssignmentPanel';
import { ImportPreviewTable } from '@/components/admin/import/ImportPreviewTable';
import { ImportSummaryBanner } from '@/components/admin/import/ImportSummaryBanner';
import { ImportUploadStep } from '@/components/admin/import/ImportUploadStep';
import { FormActions, MetricCard, PageContainer, PageHeader } from '@/components/shared';
import { Button, Card, CardContent, Progress } from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useBrandIndustryConfig } from '@/hooks/useBrandIndustryConfig';
import { useToast } from '@/hooks/useToast';
import { getDatabaseInstance } from '@/lib/firebase';
import {
  applyAssignmentStrategy,
  buildPreparedRows,
  detectColumnMapping,
  executeBatchImportWithAssignment,
  parseSpreadsheetFile,
  type AgentOption,
  type AssignmentStrategy,
  type BatchImportResult,
  type ColumnMapping,
  type ImportFieldKey,
  type ParsedSpreadsheet,
} from '@/lib/leadImport';
import type { LeadCategory } from '@/lib/storage';

interface RawAgentNode {
  agentId?: string;
  brandId?: string;
  name?: string;
  email?: string;
  role?: 'admin' | 'manager' | 'agent';
  department?: string;
  status?: 'active' | 'inactive';
}

interface RawLeadOwnerNode {
  assignedTo?: string;
  data?: {
    assignedTo?: string;
  };
}

export function AdminImportLeads() {
  const navigate = useNavigate();
  const { currentAgent, isManager, isSuperAdmin } = useAgent();
  const { activeBrand } = useBrand();
  const { config, hasBrandCategory } = useBrandIndustryConfig();
  const scopedBrandId = activeBrand?.id || currentAgent?.brandId || '';
  const scopedBrandName = activeBrand?.name || currentAgent?.brandName || '';
  const toast = useToast();

  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [loadingAgents, setLoadingAgents] = useState(true);

  const [parsedFile, setParsedFile] = useState<ParsedSpreadsheet | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [defaultCategory, setDefaultCategory] = useState<LeadCategory>('contact');
  const [defaultSource, setDefaultSource] = useState<string>('Manual Import');

  const [strategy, setStrategy] = useState<AssignmentStrategy>('unassigned');
  const [singleAgentId, setSingleAgentId] = useState<string>('');
  const [roundRobinAgentIds, setRoundRobinAgentIds] = useState<string[]>([]);
  const [columnFallbackAgentId, setColumnFallbackAgentId] = useState<string>('');
  const [manualOverrides, setManualOverrides] = useState<Record<number, string>>({});
  const [selectedRowNumbers, setSelectedRowNumbers] = useState<number[]>([]);

  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ processed: number; total: number }>({
    processed: 0,
    total: 0,
  });
  const [importResult, setImportResult] = useState<BatchImportResult | null>(null);

  const loadAgentsAndWorkload = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) {
      setLoadingAgents(false);
      return;
    }

    setLoadingAgents(true);
    try {
      const [agentsSnap, leadsSnap] = await Promise.all([
        get(ref(db, 'agents')),
        get(ref(db, 'leads')),
      ]);

      const leadCounts = new Map<string, number>();
      if (leadsSnap.exists()) {
        leadsSnap.forEach((childSnap) => {
          const val = childSnap.val() as RawLeadOwnerNode;
          const ownerId = val.assignedTo || val.data?.assignedTo;
          if (ownerId) {
            leadCounts.set(ownerId, (leadCounts.get(ownerId) || 0) + 1);
          }
        });
      }

      const loaded: AgentOption[] = [];
      if (agentsSnap.exists()) {
        agentsSnap.forEach((childSnap) => {
          const d = childSnap.val() as RawAgentNode;
          if (scopedBrandId && d.brandId !== scopedBrandId) {
            return;
          }
          loaded.push({
            id: childSnap.key!,
            agentId: d.agentId || '',
            name: d.name || d.email || 'Unnamed Agent',
            email: d.email || '',
            role: d.role || 'agent',
            department: d.department,
            status: d.status || 'active',
            currentLeadCount: leadCounts.get(childSnap.key!) || 0,
          });
        });
      }

      loaded.sort((a, b) => a.name.localeCompare(b.name));
      setAgents(loaded);

      const activeAgentsOnly = loaded.filter((a) => a.status === 'active' && a.role === 'agent');
      const fallbackActive = loaded.filter((a) => a.status === 'active');
      const initialPool = activeAgentsOnly.length > 0 ? activeAgentsOnly : fallbackActive;
      setRoundRobinAgentIds(initialPool.map((a) => a.id));
    } catch (error) {
      console.error('Error loading agents for import:', error);
      toast.error('Failed to load agents list');
    } finally {
      setLoadingAgents(false);
    }
  }, [scopedBrandId, toast]);

  useEffect(() => {
    void loadAgentsAndWorkload();
  }, [loadAgentsAndWorkload]);

  const handleFileSelect = async (file: File) => {
    setParsing(true);
    setParseError(null);
    setImportResult(null);
    setManualOverrides({});
    setSelectedRowNumbers([]);

    try {
      const parsed = await parseSpreadsheetFile(file);
      const detected = detectColumnMapping(parsed.headers);
      setParsedFile(parsed);
      setMapping(detected);

      // Automatically switch to column strategy if file includes an assigned agent column with values and agents exist
      if (detected.assignedAgent !== undefined && agents.length > 0) {
        const colIdx = detected.assignedAgent;
        const hasAgentValues = parsed.rows.some((r) => Boolean((r[colIdx] || '').trim()));
        if (hasAgentValues) {
          setStrategy('column');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to parse the selected file.';
      setParseError(msg);
      setParsedFile(null);
    } finally {
      setParsing(false);
    }
  };

  const handleReset = () => {
    setParsedFile(null);
    setParseError(null);
    setMapping({});
    setManualOverrides({});
    setSelectedRowNumbers([]);
    setImportResult(null);
    setProgress({ processed: 0, total: 0 });
  };

  const handleMappingChange = (field: ImportFieldKey, columnIndex: number | undefined) => {
    setMapping((prev) => {
      const next = { ...prev };
      if (columnIndex === undefined) {
        delete next[field];
      } else {
        next[field] = columnIndex;
      }
      return next;
    });
  };

  const basePreparedRows = useMemo(() => {
    if (!parsedFile) return [];
    return buildPreparedRows({
      rows: parsedFile.rows,
      headers: parsedFile.headers,
      mapping,
      defaultCategory,
      defaultSource,
      agents,
      manualOverrides,
      industryConfig: hasBrandCategory ? config : null,
    });
  }, [parsedFile, mapping, defaultCategory, defaultSource, agents, manualOverrides, hasBrandCategory, config]);

  const finalPreparedRows = useMemo(() => {
    return applyAssignmentStrategy({
      rows: basePreparedRows,
      strategy,
      singleAgentId,
      roundRobinAgentIds,
      columnFallbackAgentId,
      agents,
      manualOverrides,
    });
  }, [
    basePreparedRows,
    strategy,
    singleAgentId,
    roundRobinAgentIds,
    columnFallbackAgentId,
    agents,
    manualOverrides,
  ]);

  const statsSummary = useMemo(() => {
    const total = finalPreparedRows.length;
    const valid = finalPreparedRows.filter((r) => r.isValid).length;
    const invalid = total - valid;
    const assigned = finalPreparedRows.filter((r) => r.isValid && Boolean(r.assignedAgentKey)).length;
    const unassigned = valid - assigned;
    return { total, valid, invalid, assigned, unassigned };
  }, [finalPreparedRows]);

  const handleAssignSingleRow = (rowNumber: number, agentId: string) => {
    // Switch to manual mode if user overrides an auto-distributed row so overrides stick cleanly
    if (strategy !== 'manual') {
      const snapshot: Record<number, string> = {};
      for (const row of finalPreparedRows) {
        snapshot[row.rowNumber] = row.rowNumber === rowNumber ? agentId : row.assignedAgentKey;
      }
      setManualOverrides(snapshot);
      setStrategy('manual');
      return;
    }

    setManualOverrides((prev) => ({ ...prev, [rowNumber]: agentId }));
  };

  const handleBulkAssignRows = (rowNumbers: number[], agentId: string) => {
    const targetSet = new Set(rowNumbers);
    const snapshot: Record<number, string> = {};
    for (const row of finalPreparedRows) {
      snapshot[row.rowNumber] = targetSet.has(row.rowNumber)
        ? agentId
        : strategy === 'manual'
          ? manualOverrides[row.rowNumber] ?? row.assignedAgentKey
          : row.assignedAgentKey;
    }
    setManualOverrides(snapshot);
    if (strategy !== 'manual') {
      setStrategy('manual');
    }
    toast.success(`Updated assignment for ${rowNumbers.length} lead(s)`);
  };

  const handleRoundRobinToggle = (agentId: string) => {
    setRoundRobinAgentIds((prev) =>
      prev.includes(agentId) ? prev.filter((id) => id !== agentId) : [...prev, agentId]
    );
  };

  const handleImport = async () => {
    if (!parsedFile || finalPreparedRows.length === 0) {
      toast.warning('No file uploaded', 'Please upload a CSV or Excel file first.');
      return;
    }

    if (statsSummary.valid === 0) {
      toast.error('No valid rows found', 'Ensure at least Name, Email, or Mobile is mapped.');
      return;
    }

    if (strategy === 'single' && !singleAgentId) {
      toast.warning('Select an agent', 'Choose the agent to assign these leads to.');
      return;
    }

    if (strategy === 'round-robin' && roundRobinAgentIds.length === 0) {
      toast.warning('No agents selected', 'Select at least one agent for round-robin distribution.');
      return;
    }

    setImporting(true);
    setProgress({ processed: 0, total: statsSummary.valid });

    try {
      const result = await executeBatchImportWithAssignment({
        rows: finalPreparedRows,
        agents,
        brandContext: scopedBrandId ? { brandId: scopedBrandId, brandName: scopedBrandName } : undefined,
        assigner: {
          role: isManager ? 'manager' : isSuperAdmin ? 'superadmin' : 'admin',
          name: currentAgent?.name,
          email: currentAgent?.email,
        },
        skipInvalid: true,
        onProgress: (processed, total) => setProgress({ processed, total }),
      });

      setImportResult(result);
      toast.success(
        `${result.importedCount} leads imported`,
        result.perAgentCounts.length > 0
          ? `Assigned across ${result.perAgentCounts.length} team member(s).`
          : 'Added to unassigned pool.'
      );
      void loadAgentsAndWorkload();
    } catch (error) {
      console.error('Batch import failed:', error);
      toast.error('Failed to import leads');
    } finally {
      setImporting(false);
    }
  };

  const progressPercentage =
    progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0;

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Import & Assign Leads"
          subtitle="Upload CSV or Excel lead sheets, map columns, validate records, and optionally assign leads to agents."
          breadcrumbs={[
            { label: 'Leads', to: '/leads/manual' },
            { label: 'Import & Assign Leads' },
          ]}
        />

        {importResult ? (
          <ImportSummaryBanner result={importResult} onReset={handleReset} />
        ) : (
          <div className="space-y-6">
            {parsedFile && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard
                  title="Parsed Rows"
                  value={statsSummary.total}
                  description={`${parsedFile.fileType.toUpperCase()} file rows`}
                  icon={<FileSpreadsheet className="h-4 w-4" />}
                  tone="primary"
                />
                <MetricCard
                  title="Ready to Import"
                  value={statsSummary.valid}
                  description="Valid customer records"
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  tone="success"
                />
                <MetricCard
                  title="Assigned to Agents"
                  value={statsSummary.assigned}
                  description="Routed to team members"
                  icon={<UserCheck className="h-4 w-4" />}
                  tone="info"
                />
                <MetricCard
                  title={statsSummary.invalid > 0 ? 'Unassigned / Invalid' : 'Unassigned Pool'}
                  value={statsSummary.invalid > 0 ? `${statsSummary.unassigned} / ${statsSummary.invalid}` : statsSummary.unassigned}
                  description={statsSummary.invalid > 0 ? 'Unassigned valid / skipped invalid' : 'Will enter unassigned pool'}
                  icon={statsSummary.invalid > 0 ? <AlertTriangle className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                  tone={statsSummary.invalid > 0 ? 'warning' : 'default'}
                />
              </div>
            )}

            <ImportUploadStep
              parsedFile={parsedFile}
              parsing={parsing}
              parseError={parseError}
              mapping={mapping}
              defaultCategory={defaultCategory}
              defaultSource={defaultSource}
              industryConfig={hasBrandCategory ? config : null}
              onFileSelect={(file) => void handleFileSelect(file)}
              onResetFile={handleReset}
              onMappingChange={handleMappingChange}
              onDefaultCategoryChange={setDefaultCategory}
              onDefaultSourceChange={setDefaultSource}
            />

            {parsedFile && (
              <>
                <AgentAssignmentPanel
                  agents={agents}
                  loadingAgents={loadingAgents}
                  strategy={strategy}
                  singleAgentId={singleAgentId}
                  roundRobinAgentIds={roundRobinAgentIds}
                  columnFallbackAgentId={columnFallbackAgentId}
                  preparedRows={finalPreparedRows}
                  onStrategyChange={setStrategy}
                  onSingleAgentChange={setSingleAgentId}
                  onRoundRobinToggle={handleRoundRobinToggle}
                  onRoundRobinBulkSelect={setRoundRobinAgentIds}
                  onColumnFallbackChange={setColumnFallbackAgentId}
                />

                <ImportPreviewTable
                  rows={finalPreparedRows}
                  agents={agents}
                  selectedRowNumbers={selectedRowNumbers}
                  onSelectionChange={setSelectedRowNumbers}
                  onAssignRow={handleAssignSingleRow}
                  onBulkAssignRows={handleBulkAssignRows}
                />

                {importing && (
                  <Card>
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span>Importing and assigning leads...</span>
                        <span className="tabular-nums">
                          {progress.processed} / {progress.total} ({progressPercentage}%)
                        </span>
                      </div>
                      <Progress value={progressPercentage} />
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardContent className="p-4">
                    <FormActions className="border-t-0 pt-0">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => navigate('/leads/manual')}
                        disabled={importing}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        onClick={() => void handleImport()}
                        loading={importing}
                        disabled={statsSummary.valid === 0}
                      >
                        <Upload className="h-4 w-4" />
                        Import {statsSummary.valid} Lead{statsSummary.valid === 1 ? '' : 's'}
                        {statsSummary.assigned > 0 ? ` (${statsSummary.assigned} Assigned)` : ''}
                      </Button>
                    </FormActions>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        )}
      </PageContainer>
    </AdminLayout>
  );
}
