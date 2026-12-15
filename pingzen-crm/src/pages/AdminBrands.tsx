import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { get, ref } from 'firebase/database';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Layers,
  Link2,
  Pencil,
  Plus,
  Shield,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  BrandLogo,
  ConfirmationDialog,
  EmptyState,
  FormActions,
  FormField,
  FormSection,
  MetricCard,
  PageContainer,
  PageHeader,
  SkeletonLoader,
  StatusBadge,
} from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconButton,
  Input,
  Label,
  NativeSelect,
  Switch,
  Textarea,
} from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import { BrandFormFieldsCustomizer } from '@/components/admin/brands/BrandFormFieldsCustomizer';
import {
  BRAND_CATEGORIES,
  DEFAULT_BRAND_SYSTEM_SETTINGS,
  deleteBrandAsync,
  generateBrandCode,
  getBrandCategoryLabel,
  saveBrandAsync,
  updateBrandAsync,
  type BrandRecord,
} from '@/lib/brands';
import {
  getResolvedBrandIndustryConfigAsync,
  getSystemIndustryCategoryConfigAsync,
  saveBrandIndustryOverrideAsync,
  type BrandIndustryOverride,
  type IndustryCategoryConfig,
} from '@/lib/industryConfig';
import { getDatabaseInstance } from '@/lib/firebase';

interface AdminUserBrandRef {
  brandId?: string;
}

export function AdminBrands() {
  const { currentAgent, isSuperAdmin, loading: agentLoading } = useAgent();
  const { brands, loading: brandsLoading } = useBrand();
  const navigate = useNavigate();
  const toast = useToast();

  const [adminCounts, setAdminCounts] = useState<Map<string, number>>(new Map());
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<BrandRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BrandRecord | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    category: '',
    metaFormSteps: 2 as 2 | 3,
    logoUrl: '',
    websiteUrl: '',
    supportEmail: '',
    supportPhone: '',
    description: '',
    status: 'active' as 'active' | 'inactive',
    enableAdminLimit: DEFAULT_BRAND_SYSTEM_SETTINGS.enableAdminLimit,
    maxAdmins: DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins,
    enableAgentLimit: DEFAULT_BRAND_SYSTEM_SETTINGS.enableAgentLimit,
    maxAgents: DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents,
  });
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [brandFieldsDraft, setBrandFieldsDraft] = useState<IndustryCategoryConfig | null>(null);
  const [loadingCategoryFields, setLoadingCategoryFields] = useState(false);
  const [fieldsCustomized, setFieldsCustomized] = useState(false);

  const loadBrandTelemetry = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db || brands.length === 0) {
      setAdminCounts(new Map());
      return;
    }

    try {
      const adminsSnap = await get(ref(db, 'adminUsers'));
      const nextAdminCounts = new Map<string, number>();
      if (adminsSnap.exists()) {
        adminsSnap.forEach((childSnap) => {
          const val = childSnap.val() as AdminUserBrandRef;
          if (val.brandId) {
            nextAdminCounts.set(val.brandId, (nextAdminCounts.get(val.brandId) || 0) + 1);
          }
        });
      }
      setAdminCounts(nextAdminCounts);
    } catch (err) {
      console.error('Error loading brand telemetry:', err);
    }
  }, [brands]);

  useEffect(() => {
    if (isSuperAdmin && !brandsLoading) {
      void loadBrandTelemetry();
    }
  }, [isSuperAdmin, brandsLoading, loadBrandTelemetry]);

  const loadCategoryFieldsForDialog = useCallback(
    async (categoryId: string, existingBrand?: BrandRecord | null, resetToDefaults = false) => {
      if (!categoryId) {
        setBrandFieldsDraft(null);
        setFieldsCustomized(false);
        return;
      }
      setLoadingCategoryFields(true);
      try {
        const shouldLoadBrandOverride =
          !resetToDefaults && existingBrand && existingBrand.category === categoryId;
        const cfg = shouldLoadBrandOverride
          ? await getResolvedBrandIndustryConfigAsync(existingBrand.id, categoryId)
          : await getSystemIndustryCategoryConfigAsync(categoryId);
        setBrandFieldsDraft(structuredClone(cfg));
        setFieldsCustomized(Boolean(shouldLoadBrandOverride));
      } catch (err) {
        console.error('Error loading brand category fields:', err);
      } finally {
        setLoadingCategoryFields(false);
      }
    },
    []
  );

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      category: '',
      metaFormSteps: 2,
      logoUrl: '',
      websiteUrl: '',
      supportEmail: '',
      supportPhone: '',
      description: '',
      status: 'active',
      enableAdminLimit: DEFAULT_BRAND_SYSTEM_SETTINGS.enableAdminLimit,
      maxAdmins: DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins,
      enableAgentLimit: DEFAULT_BRAND_SYSTEM_SETTINGS.enableAgentLimit,
      maxAgents: DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents,
    });
    setCodeManuallyEdited(false);
    setFormErrors({});
    setEditingBrand(null);
    setBrandFieldsDraft(null);
    setFieldsCustomized(false);
  };

  const handleOpenDialog = (brand?: BrandRecord) => {
    if (brand) {
      setEditingBrand(brand);
      setFormData({
        name: brand.name,
        code: brand.code,
        category: brand.category || '',
        metaFormSteps: brand.metaFormSteps === 3 ? 3 : 2,
        logoUrl: brand.logoUrl || '',
        websiteUrl: brand.websiteUrl || '',
        supportEmail: brand.supportEmail || '',
        supportPhone: brand.supportPhone || '',
        description: brand.description || '',
        status: brand.status,
        enableAdminLimit:
          brand.systemSettings?.enableAdminLimit ??
          DEFAULT_BRAND_SYSTEM_SETTINGS.enableAdminLimit,
        maxAdmins:
          brand.systemSettings?.maxAdmins ??
          DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins,
        enableAgentLimit:
          brand.systemSettings?.enableAgentLimit ??
          DEFAULT_BRAND_SYSTEM_SETTINGS.enableAgentLimit,
        maxAgents:
          brand.systemSettings?.maxAgents ??
          DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents,
      });
      setCodeManuallyEdited(true);
      void loadCategoryFieldsForDialog(brand.category || '', brand);
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!formData.name.trim()) errs.name = 'Brand name is required';
    if (!formData.category) errs.category = 'Brand category is required';
    const normalizedCode = (formData.code || generateBrandCode(formData.name)).trim().toUpperCase();
    if (!normalizedCode) errs.code = 'Brand code is required';
    if (
      brands.some(
        (b) => b.code.toUpperCase() === normalizedCode && b.id !== editingBrand?.id
      )
    ) {
      errs.code = `Brand code "${normalizedCode}" already exists`;
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const {
        enableAdminLimit,
        maxAdmins,
        enableAgentLimit,
        maxAgents,
        ...brandFields
      } = formData;
      const systemSettings = {
        ...(editingBrand?.systemSettings || {}),
        enableAdminLimit,
        maxAdmins: Math.max(1, Number(maxAdmins) || DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins),
        enableAgentLimit,
        maxAgents: Math.max(1, Number(maxAgents) || DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents),
        updatedAt: new Date().toISOString(),
      };

      let targetBrandId = editingBrand?.id || '';
      if (editingBrand) {
        await updateBrandAsync({
          ...editingBrand,
          ...brandFields,
          code: normalizedCode,
          systemSettings,
        });
        toast.success('Brand updated');
      } else {
        const created = await saveBrandAsync({
          ...brandFields,
          code: normalizedCode,
          systemSettings,
        });
        targetBrandId = created.id;
        toast.success('Brand created', 'You can now assign Admin Users and Website Links to this brand.');
      }

      if (targetBrandId && formData.category && brandFieldsDraft && brandFieldsDraft.categoryId === formData.category) {
        const overridePayload: BrandIndustryOverride = {
          categoryId: brandFieldsDraft.categoryId,
          version: brandFieldsDraft.version,
          subcategories: brandFieldsDraft.subcategories,
          fieldGroups: brandFieldsDraft.fieldGroups,
          customFields: brandFieldsDraft.fields,
          updatedBy: currentAgent?.email || 'SuperAdmin',
        };
        await saveBrandIndustryOverrideAsync(targetBrandId, overridePayload);
      }
      setIsDialogOpen(false);
      resetForm();
    } catch (err) {
      console.error('Error saving brand:', err);
      toast.error('Failed to save brand');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteBrandAsync(deleteTarget.id);
      toast.success('Brand deleted');
      setDeleteTarget(null);
    } catch (err) {
      console.error('Error deleting brand:', err);
      toast.error('Failed to delete brand');
    } finally {
      setSaving(false);
    }
  };

  const summary = useMemo(() => {
    const active = brands.filter((b) => b.status === 'active').length;
    let totalAdmins = 0;
    adminCounts.forEach((v) => {
      totalAdmins += v;
    });
    return { total: brands.length, active, totalAdmins };
  }, [brands, adminCounts]);

  if (!agentLoading && !isSuperAdmin) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState description="Only System SuperAdmins can create and configure brands." />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Brand Management"
          subtitle="Step 1: Create brands and customize category fields, then assign Admin Users, permissions, and form links."
          breadcrumbs={[{ label: 'Administration' }, { label: 'Brands' }]}
          primaryAction={
            <Button size="sm" onClick={() => handleOpenDialog()}>
              <Plus className="h-4 w-4" />
              Create Brand
            </Button>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard
            title="Total Brands"
            value={summary.total}
            description="Configured brand workspaces"
            icon={<Layers className="h-4 w-4" />}
            tone="primary"
          />
          <MetricCard
            title="Active Brands"
            value={summary.active}
            description="Operational portals"
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
          />
          <MetricCard
            title="Brand Admins"
            value={summary.totalAdmins}
            description="Admin accounts linked to brands"
            icon={<Users className="h-4 w-4" />}
            tone="info"
          />
        </div>

        {brandsLoading || agentLoading ? (
          <SkeletonLoader rows={3} />
        ) : brands.length === 0 ? (
          <Card>
            <CardContent className="p-6">
              <EmptyState
                icon={<Layers className="h-6 w-6" />}
                title="No brands created yet"
                description="Create your first brand to customize lead fields, assign Admin Users, and generate website & Meta Ads form links."
                action={
                  <Button size="sm" onClick={() => handleOpenDialog()}>
                    <Plus className="h-4 w-4" />
                    Create First Brand
                  </Button>
                }
              />
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {brands.map((brand) => {
              const adminCount = adminCounts.get(brand.id) || 0;

              return (
                <Card key={brand.id}>
                  <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border pb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <BrandLogo src={brand.logoUrl} name={brand.name} size="md" />
                      <div className="min-w-0">
                        <h3 className="font-semibold text-foreground truncate">{brand.name}</h3>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-mono text-muted-foreground">{brand.code}</span>
                          {brand.category && (
                            <Badge variant="secondary" className="text-[10px]">
                              {getBrandCategoryLabel(brand.category)}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <StatusBadge status={brand.status} />
                  </CardHeader>

                  <CardContent className="p-5 space-y-4">
                    {brand.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {brand.description}
                      </p>
                    )}

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                        <span className="text-muted-foreground block">Admin Users</span>
                        <span className="text-sm font-bold text-foreground">
                          {brand.systemSettings?.enableAdminLimit === false
                            ? `${adminCount}`
                            : `${adminCount} / ${brand.systemSettings?.maxAdmins ?? DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins}`}
                        </span>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                        <span className="text-muted-foreground block">Agent Limit</span>
                        <span className="text-sm font-bold text-foreground">
                          {brand.systemSettings?.enableAgentLimit === false
                            ? 'Unlimited'
                            : `${brand.systemSettings?.maxAgents ?? DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents}`}
                        </span>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                        <span className="text-muted-foreground block">Meta Funnel</span>
                        <span className="text-sm font-bold text-foreground">
                          {brand.metaFormSteps === 3 ? '3-Step' : '2-Step'}
                        </span>
                      </div>
                    </div>

                    {brand.websiteUrl && (
                      <a
                        href={brand.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline truncate max-w-full"
                      >
                        <Globe className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{brand.websiteUrl}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    )}

                    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => navigate(`/users?brandId=${brand.id}`)}
                      >
                        <Shield className="h-3.5 w-3.5" />
                        Admins ({adminCount})
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => navigate(`/superadmin/links?brandId=${brand.id}`)}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Form Links
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/superadmin/system?brandId=${brand.id}`)}
                      >
                        Limits
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!brand.category}
                        onClick={() => navigate(`/superadmin/industries?brandId=${brand.id}`)}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Lead Fields
                      </Button>
                    </div>

                    <div className="flex items-center justify-end gap-1 pt-1">
                      <IconButton
                        aria-label={`Edit ${brand.name}`}
                        size="sm"
                        onClick={() => handleOpenDialog(brand)}
                      >
                        <Pencil className="h-4 w-4" />
                      </IconButton>
                      <IconButton
                        aria-label={`Delete ${brand.name}`}
                        size="sm"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteTarget(brand)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            if (!saving) {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }
          }}
        >
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" preventDismiss={saving}>
            <DialogHeader>
              <DialogTitle>{editingBrand ? 'Edit Brand' : 'Create New Brand'}</DialogTitle>
              <DialogDescription>
                Define a brand entity to isolate admin users, module permissions, and public lead form links.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              <FormSection title="Brand Identity">
                <FormField label="Brand Name" htmlFor="brand-name" required error={formErrors.name}>
                  <Input
                    id="brand-name"
                    value={formData.name}
                    error={Boolean(formErrors.name)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        name: val,
                        code: codeManuallyEdited ? prev.code : generateBrandCode(val),
                      }));
                    }}
                    placeholder="e.g., Aghaniya Enterprises LLP"
                  />
                </FormField>

                <FormField
                  label="Brand Code"
                  htmlFor="brand-code"
                  required
                  error={formErrors.code}
                  description="Unique identifier used in public form links & configs"
                >
                  <Input
                    id="brand-code"
                    value={formData.code}
                    error={Boolean(formErrors.code)}
                    onChange={(e) => {
                      setCodeManuallyEdited(true);
                      setFormData((prev) => ({ ...prev, code: e.target.value.toUpperCase() }));
                    }}
                    placeholder="AGHANIYA"
                  />
                </FormField>

                <FormField label="Corporate Website URL" htmlFor="brand-website">
                  <Input
                    id="brand-website"
                    type="url"
                    value={formData.websiteUrl}
                    onChange={(e) => setFormData({ ...formData, websiteUrl: e.target.value })}
                    placeholder="https://example.com"
                  />
                </FormField>

                <FormField label="Logo URL" htmlFor="brand-logo">
                  <Input
                    id="brand-logo"
                    type="url"
                    value={formData.logoUrl}
                    onChange={(e) => setFormData({ ...formData, logoUrl: e.target.value })}
                    placeholder="https://example.com/logo.png"
                  />
                </FormField>

                <FormField label="Support Email" htmlFor="brand-email">
                  <Input
                    id="brand-email"
                    type="email"
                    value={formData.supportEmail}
                    onChange={(e) => setFormData({ ...formData, supportEmail: e.target.value })}
                    placeholder="support@brand.com"
                  />
                </FormField>

                <FormField label="Support Phone" htmlFor="brand-phone">
                  <Input
                    id="brand-phone"
                    type="tel"
                    value={formData.supportPhone}
                    onChange={(e) => setFormData({ ...formData, supportPhone: e.target.value })}
                    placeholder="+91 98765 43210"
                  />
                </FormField>

                <FormField label="Category" htmlFor="brand-category" required error={formErrors.category}>
                  <NativeSelect
                    id="brand-category"
                    value={formData.category}
                    error={Boolean(formErrors.category)}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setFormData({ ...formData, category: nextCat });
                      if (formErrors.category) {
                        setFormErrors((prev) => ({ ...prev, category: '' }));
                      }
                      void loadCategoryFieldsForDialog(nextCat, editingBrand);
                    }}
                  >
                    <option value="">Select category...</option>
                    {BRAND_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>

                <FormField
                  label="Meta Ads Form Steps"
                  htmlFor="brand-meta-steps"
                  description="Short Meta Ads href form step flow"
                >
                  <NativeSelect
                    id="brand-meta-steps"
                    value={String(formData.metaFormSteps)}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        metaFormSteps: Number(e.target.value) === 3 ? 3 : 2,
                      }))
                    }
                  >
                    <option value="2">2 Steps (Name &amp; Mobile → Category)</option>
                    <option value="3">3 Steps (Name &amp; Mobile → Category → Confirm)</option>
                  </NativeSelect>
                </FormField>

                <FormField label="Status" htmlFor="brand-status" required>
                  <NativeSelect
                    id="brand-status"
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </NativeSelect>
                </FormField>

                <FormField label="Description" htmlFor="brand-desc" className="sm:col-span-2">
                  <Textarea
                    id="brand-desc"
                    rows={2}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Brief description of this brand portal"
                  />
                </FormField>
              </FormSection>

              {formData.category && (
                <BrandFormFieldsCustomizer
                  config={brandFieldsDraft}
                  loading={loadingCategoryFields}
                  isCustomized={fieldsCustomized}
                  onChange={(nextCfg) => {
                    setBrandFieldsDraft(nextCfg);
                    setFieldsCustomized(true);
                  }}
                  onReset={() => void loadCategoryFieldsForDialog(formData.category, editingBrand, true)}
                />
              )}

              <FormSection title="User & Quota Limits">
                <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3.5">
                  <div className="space-y-0.5 pr-4">
                    <Label htmlFor="brand-enable-admin-limit">Enable Admin Creation Limit</Label>
                    <p className="text-xs text-muted-foreground">
                      Cap how many admin accounts a Brand Admin can create in this brand (default: 3).
                    </p>
                  </div>
                  <Switch
                    id="brand-enable-admin-limit"
                    checked={formData.enableAdminLimit}
                    onCheckedChange={(checked) =>
                      setFormData((prev) => ({ ...prev, enableAdminLimit: checked }))
                    }
                  />
                </div>

                <FormField
                  label="Maximum Number of Admins"
                  htmlFor="brand-max-admins"
                  description="Brand Admins cannot create more than this number of admins."
                >
                  <Input
                    id="brand-max-admins"
                    type="number"
                    min={1}
                    max={1000}
                    disabled={!formData.enableAdminLimit}
                    value={formData.maxAdmins}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        maxAdmins: Math.max(1, parseInt(e.target.value, 10) || 1),
                      }))
                    }
                  />
                </FormField>

                <FormField
                  label="Maximum Number of Agents"
                  htmlFor="brand-max-agents"
                  description="Brand Admins cannot create more than this number of agents."
                >
                  <Input
                    id="brand-max-agents"
                    type="number"
                    min={1}
                    max={10000}
                    disabled={!formData.enableAgentLimit}
                    value={formData.maxAgents}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        maxAgents: Math.max(1, parseInt(e.target.value, 10) || 1),
                      }))
                    }
                  />
                </FormField>

                <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3.5">
                  <div className="space-y-0.5 pr-4">
                    <Label htmlFor="brand-enable-agent-limit">Enable Agent Creation Limit</Label>
                    <p className="text-xs text-muted-foreground">
                      Prevent Brand Admins and Managers from creating agents beyond the cap.
                    </p>
                  </div>
                  <Switch
                    id="brand-enable-agent-limit"
                    checked={formData.enableAgentLimit}
                    onCheckedChange={(checked) =>
                      setFormData((prev) => ({ ...prev, enableAgentLimit: checked }))
                    }
                  />
                </div>
              </FormSection>

              <FormActions>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  {editingBrand ? 'Update Brand' : 'Create Brand'}
                </Button>
              </FormActions>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmationDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Delete Brand"
          description={`Are you sure you want to delete "${deleteTarget?.name || 'this brand'}"? Linked admin users and historical leads will not be deleted, but public form links and brand field overrides under this brand will be removed.`}
          confirmLabel="Delete Brand"
          variant="destructive"
          loading={saving}
          onConfirm={confirmDelete}
        />
      </PageContainer>
    </AdminLayout>
  );
}
