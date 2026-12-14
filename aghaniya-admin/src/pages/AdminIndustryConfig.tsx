import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  GitBranch,
  Layers,
  Pencil,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  DynamicLeadFields,
  EmptyState,
  FormActions,
  FormField,
  FormSection,
  LoadingState,
  PageContainer,
  PageHeader,
} from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconButton,
  Input,
  Label,
  Switch,
  NativeSelect,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import { BRAND_CATEGORIES, getBrandCategoryLabel } from '@/lib/brands';
import {
  mergeIndustryConfig,
  normalizeCategoryConfig,
  saveBrandIndustryOverrideAsync,
  saveSystemIndustryConfigAsync,
  subscribeToBrandIndustryOverride,
  subscribeToSystemIndustryConfigs,
  type BrandIndustryOverride,
  type IndustryCategoryConfig,
  type IndustrySubcategory,
  type LeadFieldDefinition,
  type LeadFieldGroup,
  type LeadFieldOption,
  type LeadFieldRule,
  type LeadFieldType,
} from '@/lib/industryConfig';

const FIELD_TYPES: Array<{ value: LeadFieldType; label: string }> = [
  { value: 'select', label: 'Dropdown (Select)' },
  { value: 'multiselect', label: 'Multi-Select' },
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency (INR)' },
  { value: 'date', label: 'Date' },
  { value: 'textarea', label: 'Long Text' },
  { value: 'checkbox', label: 'Checkbox' },
];

function slugifyKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function slugifyValue(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminIndustryConfig() {
  const { currentAgent, isSuperAdmin, loading: agentLoading } = useAgent();
  const { brands } = useBrand();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const qBrandId = searchParams.get('brandId') || '';

  const [scopeMode, setScopeMode] = useState<'system' | 'brand'>(() =>
    qBrandId ? 'brand' : 'system'
  );
  const [selectedSystemCategory, setSelectedSystemCategory] = useState<string>(BRAND_CATEGORIES[0].value);
  const [selectedBrandId, setSelectedBrandId] = useState<string>(qBrandId);

  const [systemConfigs, setSystemConfigs] = useState<Record<string, IndustryCategoryConfig>>({});
  const [brandOverride, setBrandOverride] = useState<BrandIndustryOverride | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [draftConfig, setDraftConfig] = useState<IndustryCategoryConfig | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Sub-modals & inline form states
  const [editingField, setEditingField] = useState<LeadFieldDefinition | null>(null);
  const [isNewField, setIsNewField] = useState(false);
  const [newOptionLabel, setNewOptionLabel] = useState('');
  const [newSubcategoryLabel, setNewSubcategoryLabel] = useState('');
  const [newGroupLabel, setNewGroupLabel] = useState('');

  // Live preview state
  const [previewSubcategory, setPreviewSubcategory] = useState('');
  const [previewValues, setPreviewValues] = useState<Record<string, string | string[]>>({});

  const configuredBrands = useMemo(() => brands.filter((b) => Boolean(b.category)), [brands]);

  useEffect(() => {
    if (qBrandId && configuredBrands.some((b) => b.id === qBrandId)) {
      setScopeMode('brand');
      setSelectedBrandId(qBrandId);
    } else if (!selectedBrandId && configuredBrands.length > 0) {
      setSelectedBrandId(configuredBrands[0].id);
    }
  }, [configuredBrands, qBrandId, selectedBrandId]);

  useEffect(() => {
    const unsub = subscribeToSystemIndustryConfigs((next) => {
      setSystemConfigs(next);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const targetBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  useEffect(() => {
    if (scopeMode !== 'brand' || !targetBrand?.id) {
      setBrandOverride(null);
      return;
    }
    const unsub = subscribeToBrandIndustryOverride(targetBrand.id, (ov) => {
      setBrandOverride(ov);
    });
    return () => unsub();
  }, [scopeMode, targetBrand?.id]);

  const activeCategoryId =
    scopeMode === 'system' ? selectedSystemCategory : targetBrand?.category || '';

  const resolvedSourceConfig = useMemo(() => {
    if (!activeCategoryId) return null;
    const sysCfg = systemConfigs[activeCategoryId] || normalizeCategoryConfig(activeCategoryId, null);
    if (scopeMode === 'brand') {
      return mergeIndustryConfig(sysCfg, brandOverride);
    }
    return sysCfg;
  }, [activeCategoryId, brandOverride, scopeMode, systemConfigs]);

  useEffect(() => {
    if (resolvedSourceConfig) {
      setDraftConfig(structuredClone(resolvedSourceConfig));
      setIsDirty(false);
      setPreviewSubcategory('');
      setPreviewValues({});
    } else {
      setDraftConfig(null);
    }
  }, [resolvedSourceConfig]);

  const updateDraft = useCallback((updater: (prev: IndustryCategoryConfig) => IndustryCategoryConfig) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      setIsDirty(true);
      return updater(prev);
    });
  }, []);

  const handleSaveConfig = async () => {
    if (!draftConfig) return;
    setSaving(true);
    try {
      if (scopeMode === 'system') {
        await saveSystemIndustryConfigAsync(draftConfig);
        toast.success(`Saved System defaults for ${draftConfig.label}`);
      } else if (targetBrand?.id) {
        const overridePayload: BrandIndustryOverride = {
          categoryId: draftConfig.categoryId,
          version: draftConfig.version,
          subcategories: draftConfig.subcategories,
          fieldGroups: draftConfig.fieldGroups,
          customFields: draftConfig.fields,
          updatedBy: currentAgent?.email || 'Admin',
        };
        await saveBrandIndustryOverrideAsync(targetBrand.id, overridePayload);
        toast.success(`Saved lead fields configuration for ${targetBrand.name}`);
      }
      setIsDirty(false);
    } catch (err) {
      console.error('Error saving industry config:', err);
      toast.error('Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  const openFieldModal = (field?: LeadFieldDefinition) => {
    if (field) {
      setIsNewField(false);
      setEditingField(structuredClone(field));
    } else if (draftConfig) {
      setIsNewField(true);
      setEditingField({
        fieldKey: '',
        label: '',
        fieldGroup: draftConfig.fieldGroups[0]?.id || 'additional-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: draftConfig.fields.length + 1,
        options: [],
        rules: [],
      });
    }
    setNewOptionLabel('');
  };

  const saveFieldModal = () => {
    if (!editingField || !draftConfig) return;
    const label = editingField.label.trim();
    if (!label) {
      toast.error('Field label is required');
      return;
    }
    const key = editingField.fieldKey.trim() || slugifyKey(label);
    if (!key) {
      toast.error('Field key is required');
      return;
    }
    if (
      isNewField &&
      draftConfig.fields.some((f) => f.fieldKey.toLowerCase() === key.toLowerCase())
    ) {
      toast.error(`Field key "${key}" already exists in this category`);
      return;
    }

    const nextField: LeadFieldDefinition = {
      ...editingField,
      fieldKey: key,
      label,
    };

    updateDraft((prev) => ({
      ...prev,
      fields: isNewField
        ? [...prev.fields, nextField]
        : prev.fields.map((f) => (f.fieldKey === nextField.fieldKey ? nextField : f)),
    }));
    setEditingField(null);
  };

  const moveFieldOrder = (fieldKey: string, delta: -1 | 1) => {
    updateDraft((prev) => {
      const sorted = [...prev.fields].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
      const idx = sorted.findIndex((f) => f.fieldKey === fieldKey);
      const swapIdx = idx + delta;
      if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return prev;
      const copy = [...sorted];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      return {
        ...prev,
        fields: copy.map((f, i) => ({ ...f, sortOrder: i + 1 })),
      };
    });
  };

  const addOptionToEditingField = () => {
    if (!editingField) return;
    const label = newOptionLabel.trim();
    if (!label) return;
    const value = slugifyValue(label);
    const current = editingField.options || [];
    if (current.some((o) => o.value === value)) {
      toast.warning(`Option "${label}" already exists`);
      return;
    }
    const nextOption: LeadFieldOption = {
      value,
      label,
      isActive: true,
      sortOrder: current.length + 1,
    };
    setEditingField({ ...editingField, options: [...current, nextOption] });
    setNewOptionLabel('');
  };

  if (!agentLoading && !isSuperAdmin) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState description="Only System SuperAdmins can manage industry templates and brand lead fields & options." />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Industry & Lead Field Configuration"
          subtitle="Manage system-wide templates across all 12 industry categories or customize brand-specific lead fields, dropdown options, and conditional rules."
          breadcrumbs={[{ label: 'Configuration' }, { label: 'Lead Fields & Options' }]}
          badge={
            draftConfig ? (
              <Badge variant="secondary">v{draftConfig.version}</Badge>
            ) : undefined
          }
          primaryAction={
            draftConfig ? (
              <Button size="sm" onClick={() => void handleSaveConfig()} loading={saving} disabled={!isDirty}>
                <Save className="h-3.5 w-3.5" />
                {isDirty ? 'Save Changes' : 'Saved'}
              </Button>
            ) : undefined
          }
        />

        {/* Scope Selector Card */}
        {isSuperAdmin && (
          <Card>
            <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={scopeMode === 'system' ? 'default' : 'outline'}
                  onClick={() => setScopeMode('system')}
                >
                  System Defaults (12 Categories)
                </Button>
                <Button
                  size="sm"
                  variant={scopeMode === 'brand' ? 'default' : 'outline'}
                  onClick={() => setScopeMode('brand')}
                  disabled={configuredBrands.length === 0}
                >
                  Brand Tenant Overrides ({configuredBrands.length})
                </Button>
              </div>

              {scopeMode === 'brand' && configuredBrands.length > 0 && (
                <div className="w-full sm:w-72">
                  <NativeSelect
                    value={selectedBrandId}
                    onChange={(e) => setSelectedBrandId(e.target.value)}
                    aria-label="Select brand to configure"
                  >
                    {configuredBrands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} — {getBrandCategoryLabel(b.category)}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {loading || agentLoading ? (
          <LoadingState message="Loading industry configuration..." />
        ) : !activeCategoryId || !draftConfig ? (
          <Card>
            <CardContent className="p-6">
              <EmptyState
                icon={<SlidersHorizontal className="h-6 w-6" />}
                title="No Industry Category Assigned to Brand"
                description="Lead options load dynamically from the brand's assigned category. Ask your System SuperAdmin to select an Industry Category for this brand in Brand Management."
              />
            </CardContent>
          </Card>
        ) : (
          <div className={scopeMode === 'system' ? 'grid grid-cols-1 gap-6 lg:grid-cols-4' : 'space-y-6'}>
            {/* System 12-Category Sidebar */}
            {scopeMode === 'system' && (
              <Card className="lg:col-span-1 h-fit">
                <CardHeader className="border-b border-border pb-3">
                  <CardTitle className="text-sm">Industry Categories (12)</CardTitle>
                  <CardDescription className="text-xs">
                    Select a default template to configure
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-2 space-y-1">
                  {BRAND_CATEGORIES.map((cat) => {
                    const cfg = systemConfigs[cat.value];
                    const active = selectedSystemCategory === cat.value;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setSelectedSystemCategory(cat.value)}
                        className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'text-foreground hover:bg-muted'
                        }`}
                      >
                        <span className="truncate">{cat.label}</span>
                        <span
                          className={`ml-2 text-[10px] tabular-nums ${
                            active ? 'text-primary-foreground/80' : 'text-muted-foreground'
                          }`}
                        >
                          {cfg?.fields.length || 0} fields
                        </span>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Main Configuration Workspace */}
            <div className={scopeMode === 'system' ? 'lg:col-span-3 space-y-6' : 'space-y-6'}>
              <Card>
                <CardHeader className="border-b border-border pb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle>{draftConfig.label}</CardTitle>
                      <Badge variant="info">
                        {scopeMode === 'system' ? 'System Master' : `Brand: ${targetBrand?.name}`}
                      </Badge>
                      {scopeMode === 'brand' && brandOverride && (
                        <Badge variant="purple">Customized Override</Badge>
                      )}
                    </div>
                    <CardDescription className="mt-1">
                      Only this category&apos;s fields &amp; options are loaded when creating or editing leads for matching brands (plus global Common Fields).
                    </CardDescription>
                  </div>
                  <Button size="sm" onClick={() => openFieldModal()}>
                    <Plus className="h-3.5 w-3.5" />
                    Add Field
                  </Button>
                </CardHeader>

                <CardContent className="p-5">
                  <Tabs defaultValue="fields">
                    <TabsList className="w-full justify-start overflow-x-auto">
                      <TabsTrigger value="fields">
                        Fields &amp; Options ({draftConfig.fields.length})
                      </TabsTrigger>
                      <TabsTrigger value="subcategories">
                        Subcategories ({draftConfig.subcategories.length})
                      </TabsTrigger>
                      <TabsTrigger value="groups">
                        Field Groups ({draftConfig.fieldGroups.length})
                      </TabsTrigger>
                      <TabsTrigger value="preview">
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        Live Form Preview
                      </TabsTrigger>
                    </TabsList>

                    {/* Tab 1: Fields & Options */}
                    <TabsContent value="fields" className="pt-4 space-y-3">
                      {draftConfig.fields.map((field, index) => {
                        const groupLabel =
                          draftConfig.fieldGroups.find((g) => g.id === field.fieldGroup)?.label ||
                          field.fieldGroup;
                        const activeOptCount = (field.options || []).filter((o) => o.isActive !== false).length;
                        const isPrimary = field.fieldKey === draftConfig.primaryTypeFieldKey;
                        return (
                          <div
                            key={field.fieldKey}
                            className={`flex flex-col gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                              field.isActive ? 'border-border bg-card' : 'border-border/60 bg-muted/30 opacity-75'
                            }`}
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-sm text-foreground">
                                  {field.label}
                                </span>
                                <span className="text-[11px] font-mono text-muted-foreground">
                                  {field.fieldKey}
                                </span>
                                <Badge variant="outline" className="text-[10px] capitalize">
                                  {field.fieldType}
                                </Badge>
                                {isPrimary && (
                                  <Badge variant="info" className="text-[10px]">
                                    Primary Offering
                                  </Badge>
                                )}
                                {field.isRequired && (
                                  <Badge variant="warning" className="text-[10px]">
                                    Required
                                  </Badge>
                                )}
                                {!field.isActive && (
                                  <Badge variant="neutral" className="text-[10px]">
                                    Hidden
                                  </Badge>
                                )}
                                {field.rules && field.rules.length > 0 && (
                                  <Badge variant="purple" className="text-[10px]">
                                    <GitBranch className="h-2.5 w-2.5 mr-0.5" />
                                    Conditional ({field.rules.length})
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Group: {groupLabel}
                                {(field.fieldType === 'select' || field.fieldType === 'multiselect') &&
                                  ` • ${activeOptCount} active option(s)`}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <div className="flex items-center gap-1.5 pr-2">
                                <Label htmlFor={`req-${field.fieldKey}`} className="text-xs text-muted-foreground">
                                  Req
                                </Label>
                                <Switch
                                  id={`req-${field.fieldKey}`}
                                  checked={field.isRequired}
                                  onCheckedChange={(checked) =>
                                    updateDraft((prev) => ({
                                      ...prev,
                                      fields: prev.fields.map((f) =>
                                        f.fieldKey === field.fieldKey ? { ...f, isRequired: checked } : f
                                      ),
                                    }))
                                  }
                                />
                              </div>

                              <div className="flex items-center gap-1.5 pr-2">
                                <Label htmlFor={`act-${field.fieldKey}`} className="text-xs text-muted-foreground">
                                  Active
                                </Label>
                                <Switch
                                  id={`act-${field.fieldKey}`}
                                  checked={field.isActive}
                                  onCheckedChange={(checked) =>
                                    updateDraft((prev) => ({
                                      ...prev,
                                      fields: prev.fields.map((f) =>
                                        f.fieldKey === field.fieldKey ? { ...f, isActive: checked } : f
                                      ),
                                    }))
                                  }
                                />
                              </div>

                              <IconButton
                                aria-label="Move field up"
                                size="sm"
                                disabled={index === 0}
                                onClick={() => moveFieldOrder(field.fieldKey, -1)}
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </IconButton>
                              <IconButton
                                aria-label="Move field down"
                                size="sm"
                                disabled={index === draftConfig.fields.length - 1}
                                onClick={() => moveFieldOrder(field.fieldKey, 1)}
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </IconButton>
                              <Button size="sm" variant="outline" onClick={() => openFieldModal(field)}>
                                <Pencil className="h-3.5 w-3.5" />
                                Configure
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </TabsContent>

                    {/* Tab 2: Subcategories */}
                    <TabsContent value="subcategories" className="pt-4 space-y-4">
                      <div className="flex gap-2">
                        <Input
                          value={newSubcategoryLabel}
                          onChange={(e) => setNewSubcategoryLabel(e.target.value)}
                          placeholder={`Add ${draftConfig.label} subcategory (e.g., Retail, Enterprise)...`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const label = newSubcategoryLabel.trim();
                              if (!label) return;
                              const id = slugifyValue(label);
                              if (draftConfig.subcategories.some((s) => s.id === id)) return;
                              updateDraft((prev) => ({
                                ...prev,
                                subcategories: [...prev.subcategories, { id, label, isActive: true }],
                              }));
                              setNewSubcategoryLabel('');
                            }
                          }}
                        />
                        <Button
                          type="button"
                          onClick={() => {
                            const label = newSubcategoryLabel.trim();
                            if (!label) return;
                            const id = slugifyValue(label);
                            if (draftConfig.subcategories.some((s) => s.id === id)) {
                              toast.warning('Subcategory already exists');
                              return;
                            }
                            updateDraft((prev) => ({
                              ...prev,
                              subcategories: [...prev.subcategories, { id, label, isActive: true }],
                            }));
                            setNewSubcategoryLabel('');
                          }}
                        >
                          <Plus className="h-4 w-4" />
                          Add
                        </Button>
                      </div>

                      <div className="divide-y divide-border rounded-lg border border-border">
                        {draftConfig.subcategories.map((sub: IndustrySubcategory) => (
                          <div key={sub.id} className="flex items-center justify-between p-3 text-sm">
                            <div>
                              <span className="font-medium text-foreground">{sub.label}</span>
                              <span className="ml-2 text-xs font-mono text-muted-foreground">{sub.id}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <Switch
                                checked={sub.isActive}
                                onCheckedChange={(checked) =>
                                  updateDraft((prev) => ({
                                    ...prev,
                                    subcategories: prev.subcategories.map((s) =>
                                      s.id === sub.id ? { ...s, isActive: checked } : s
                                    ),
                                  }))
                                }
                              />
                              <IconButton
                                aria-label={`Delete ${sub.label}`}
                                size="sm"
                                className="text-destructive"
                                onClick={() =>
                                  updateDraft((prev) => ({
                                    ...prev,
                                    subcategories: prev.subcategories.filter((s) => s.id !== sub.id),
                                  }))
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </IconButton>
                            </div>
                          </div>
                        ))}
                      </div>
                    </TabsContent>

                    {/* Tab 3: Field Groups */}
                    <TabsContent value="groups" className="pt-4 space-y-4">
                      <div className="flex gap-2">
                        <Input
                          value={newGroupLabel}
                          onChange={(e) => setNewGroupLabel(e.target.value)}
                          placeholder="Add section group (e.g., Compliance & KYC)..."
                        />
                        <Button
                          type="button"
                          onClick={() => {
                            const label = newGroupLabel.trim();
                            if (!label) return;
                            const id = slugifyValue(label);
                            if (draftConfig.fieldGroups.some((g) => g.id === id)) {
                              toast.warning('Field group already exists');
                              return;
                            }
                            updateDraft((prev) => ({
                              ...prev,
                              fieldGroups: [
                                ...prev.fieldGroups,
                                { id, label, sortOrder: prev.fieldGroups.length + 1 },
                              ],
                            }));
                            setNewGroupLabel('');
                          }}
                        >
                          <Plus className="h-4 w-4" />
                          Add Group
                        </Button>
                      </div>

                      <div className="divide-y divide-border rounded-lg border border-border">
                        {draftConfig.fieldGroups.map((group: LeadFieldGroup) => (
                          <div key={group.id} className="flex items-center justify-between p-3 text-sm">
                            <div className="flex items-center gap-2">
                              <Layers className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium text-foreground">{group.label}</span>
                              <span className="text-xs font-mono text-muted-foreground">{group.id}</span>
                            </div>
                            <Badge variant="outline">
                              {draftConfig.fields.filter((f) => f.fieldGroup === group.id).length} fields
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </TabsContent>

                    {/* Tab 4: Live Preview */}
                    <TabsContent value="preview" className="pt-4 space-y-4">
                      <div className="rounded-lg border border-border bg-muted/20 p-4 flex items-center gap-2 text-xs text-muted-foreground">
                        <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                        <span>
                          Interactive preview of how Admins and Agents see dynamic fields &amp; conditional rules for{' '}
                          <strong>{draftConfig.label}</strong> (alongside standard Common Fields).
                        </span>
                      </div>
                      <DynamicLeadFields
                        config={draftConfig}
                        subcategory={previewSubcategory}
                        onSubcategoryChange={setPreviewSubcategory}
                        values={previewValues}
                        onChange={(k, v) => setPreviewValues((prev) => ({ ...prev, [k]: v }))}
                        idPrefix="preview"
                      />
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Configure Field & Options Dialog */}
        <Dialog open={Boolean(editingField)} onOpenChange={(open) => !open && setEditingField(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {isNewField ? 'Add Category Field' : `Configure "${editingField?.label}"`}
              </DialogTitle>
              <DialogDescription>
                Define field type, validation, dropdown options, and conditional visibility rules.
              </DialogDescription>
            </DialogHeader>

            {editingField && draftConfig && (
              <div className="space-y-5">
                <FormSection title="Field Definition">
                  <FormField label="Display Label" htmlFor="cfg-field-label" required>
                    <Input
                      id="cfg-field-label"
                      value={editingField.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditingField((prev) =>
                          prev
                            ? {
                                ...prev,
                                label: val,
                                fieldKey: isNewField ? slugifyKey(val) : prev.fieldKey,
                              }
                            : prev
                        );
                      }}
                      placeholder="e.g., Funding Purpose"
                    />
                  </FormField>

                  <FormField label="Field Key" htmlFor="cfg-field-key" required>
                    <Input
                      id="cfg-field-key"
                      value={editingField.fieldKey}
                      disabled={!isNewField}
                      onChange={(e) =>
                        setEditingField((prev) =>
                          prev ? { ...prev, fieldKey: slugifyKey(e.target.value) } : prev
                        )
                      }
                      placeholder="funding_purpose"
                    />
                  </FormField>

                  <FormField label="Input Type" htmlFor="cfg-field-type">
                    <NativeSelect
                      id="cfg-field-type"
                      value={editingField.fieldType}
                      onChange={(e) =>
                        setEditingField((prev) =>
                          prev ? { ...prev, fieldType: e.target.value as LeadFieldType } : prev
                        )
                      }
                    >
                      {FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>

                  <FormField label="Field Group / Section" htmlFor="cfg-field-group">
                    <NativeSelect
                      id="cfg-field-group"
                      value={editingField.fieldGroup}
                      onChange={(e) =>
                        setEditingField((prev) =>
                          prev ? { ...prev, fieldGroup: e.target.value } : prev
                        )
                      }
                    >
                      {draftConfig.fieldGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>

                  <div className="sm:col-span-2 flex flex-wrap gap-6 pt-1">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <Switch
                        checked={editingField.isRequired}
                        onCheckedChange={(checked) =>
                          setEditingField((prev) => (prev ? { ...prev, isRequired: checked } : prev))
                        }
                      />
                      <span>Required field</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <Switch
                        checked={editingField.isActive}
                        onCheckedChange={(checked) =>
                          setEditingField((prev) => (prev ? { ...prev, isActive: checked } : prev))
                        }
                      />
                      <span>Active (visible in forms)</span>
                    </label>
                  </div>
                </FormSection>

                {(editingField.fieldType === 'select' || editingField.fieldType === 'multiselect') && (
                  <FormSection
                    title="Dropdown Options"
                    description="Disabled options remain preserved on historical leads without breaking old records."
                  >
                    <div className="sm:col-span-2 space-y-3">
                      <div className="flex gap-2">
                        <Input
                          value={newOptionLabel}
                          onChange={(e) => setNewOptionLabel(e.target.value)}
                          placeholder="Add new option label (e.g., Working Capital)..."
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addOptionToEditingField();
                            }
                          }}
                        />
                        <Button type="button" variant="outline" onClick={addOptionToEditingField}>
                          <Plus className="h-4 w-4" />
                          Add Option
                        </Button>
                      </div>

                      <div className="divide-y divide-border rounded-lg border border-border max-h-56 overflow-y-auto">
                        {(editingField.options || []).length === 0 ? (
                          <p className="p-3 text-xs text-muted-foreground">
                            No options configured yet. Add options above.
                          </p>
                        ) : (
                          (editingField.options || []).map((opt, idx) => (
                            <div key={opt.value} className="flex items-center justify-between p-2.5 text-sm">
                              <div className="min-w-0">
                                <span className="font-medium text-foreground">{opt.label}</span>
                                <span className="ml-2 text-xs font-mono text-muted-foreground">
                                  {opt.value}
                                </span>
                                {opt.visibleWhen && (
                                  <Badge variant="purple" className="ml-2 text-[10px]">
                                    Only if {opt.visibleWhen.fieldKey} = {opt.visibleWhen.values.join(', ')}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <Switch
                                  checked={opt.isActive !== false}
                                  onCheckedChange={(checked) => {
                                    const nextOpts = (editingField.options || []).map((o, i) =>
                                      i === idx ? { ...o, isActive: checked } : o
                                    );
                                    setEditingField({ ...editingField, options: nextOpts });
                                  }}
                                />
                                <IconButton
                                  aria-label={`Remove option ${opt.label}`}
                                  size="sm"
                                  className="text-destructive"
                                  onClick={() => {
                                    const nextOpts = (editingField.options || []).filter((_, i) => i !== idx);
                                    setEditingField({ ...editingField, options: nextOpts });
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </IconButton>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </FormSection>
                )}

                <FormSection
                  title="Conditional Visibility Rules"
                  description="Show this field only when another field matches specific value(s)."
                >
                  <div className="sm:col-span-2 space-y-2.5">
                    {(editingField.rules || []).map((rule, rIdx) => (
                      <div key={rule.id} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center rounded-md border border-border p-2.5 bg-muted/20">
                        <div className="sm:col-span-4">
                          <NativeSelect
                            value={rule.dependsOnFieldKey}
                            onChange={(e) => {
                              const nextRules = (editingField.rules || []).map((r, i) =>
                                i === rIdx ? { ...r, dependsOnFieldKey: e.target.value } : r
                              );
                              setEditingField({ ...editingField, rules: nextRules });
                            }}
                          >
                            <option value="">Select trigger field...</option>
                            {draftConfig.fields
                              .filter((f) => f.fieldKey !== editingField.fieldKey)
                              .map((f) => (
                                <option key={f.fieldKey} value={f.fieldKey}>
                                  {f.label}
                                </option>
                              ))}
                          </NativeSelect>
                        </div>
                        <div className="sm:col-span-3">
                          <NativeSelect
                            value={rule.operator}
                            onChange={(e) => {
                              const nextRules = (editingField.rules || []).map((r, i) =>
                                i === rIdx
                                  ? { ...r, operator: e.target.value as LeadFieldRule['operator'] }
                                  : r
                              );
                              setEditingField({ ...editingField, rules: nextRules });
                            }}
                          >
                            <option value="equals">Equals</option>
                            <option value="in">Matches any</option>
                            <option value="not_empty">Is filled</option>
                          </NativeSelect>
                        </div>
                        <div className="sm:col-span-4">
                          <Input
                            disabled={rule.operator === 'not_empty'}
                            value={(rule.values || []).join(', ')}
                            placeholder="home-loan, salaried"
                            onChange={(e) => {
                              const vals = e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean);
                              const nextRules = (editingField.rules || []).map((r, i) =>
                                i === rIdx ? { ...r, values: vals } : r
                              );
                              setEditingField({ ...editingField, rules: nextRules });
                            }}
                          />
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <IconButton
                            aria-label="Delete rule"
                            size="sm"
                            className="text-destructive"
                            onClick={() => {
                              const nextRules = (editingField.rules || []).filter((_, i) => i !== rIdx);
                              setEditingField({ ...editingField, rules: nextRules });
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </IconButton>
                        </div>
                      </div>
                    ))}

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const firstCandidate = draftConfig.fields.find(
                          (f) => f.fieldKey !== editingField.fieldKey
                        )?.fieldKey || '';
                        const nextRule: LeadFieldRule = {
                          id: `rule-${Date.now()}`,
                          dependsOnFieldKey: firstCandidate,
                          operator: 'in',
                          values: [],
                        };
                        setEditingField({
                          ...editingField,
                          rules: [...(editingField.rules || []), nextRule],
                        });
                      }}
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      Add Visibility Rule
                    </Button>
                  </div>
                </FormSection>

                {draftConfig.subcategories.length > 0 && (
                  <FormSection title="Restrict to Subcategories (Optional)">
                    <div className="sm:col-span-2 flex flex-wrap gap-3">
                      {draftConfig.subcategories.map((sub) => {
                        const checked = (editingField.subcategoryIds || []).includes(sub.id);
                        return (
                          <label key={sub.id} className="flex items-center gap-2 text-xs cursor-pointer">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(isChecked) => {
                                const prevIds = editingField.subcategoryIds || [];
                                const nextIds = isChecked
                                  ? [...prevIds, sub.id]
                                  : prevIds.filter((id) => id !== sub.id);
                                setEditingField({ ...editingField, subcategoryIds: nextIds });
                              }}
                            />
                            <span>{sub.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </FormSection>
                )}

                <FormActions>
                  <Button variant="outline" onClick={() => setEditingField(null)}>
                    Cancel
                  </Button>
                  <Button onClick={saveFieldModal}>Apply Field Changes</Button>
                </FormActions>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </PageContainer>
    </AdminLayout>
  );
}
