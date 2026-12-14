import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  ConfirmationDialog,
  DataTable,
  FormActions,
  FormField,
  FormSection,
  PageContainer,
  PageHeader,
  SearchInput,
  type ColumnDef,
} from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconButton,
  Input,
  Label,
} from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { getCompanyStats, updateCompanyStats, type CompanyStats, defaultStats, type LoanProduct } from '@/lib/stats';
import { Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

export function AdminLoans() {
  const toast = useToast();
  const [stats, setStats] = useState<CompanyStats>(defaultStats);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<LoanProduct | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LoanProduct | null>(null);
  const [formData, setFormData] = useState<LoanProduct>({
    id: '',
    title: '',
    description: '',
    iconName: 'Banknote',
    interestRate: '',
    features: [],
    eligibility: [],
    documents: [],
    route: '',
    featured: false,
  });

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCompanyStats();
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
      toast.error('Failed to load loan products');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const handleSaveStats = async (updatedStats: CompanyStats, successMessage: string) => {
    setSaving(true);
    try {
      await updateCompanyStats(updatedStats);
      setStats(updatedStats);
      toast.success(successMessage);
      setIsDialogOpen(false);
      setDeleteTarget(null);
    } catch (error) {
      console.error('Failed to save stats:', error);
      toast.error('Failed to save loan products');
    } finally {
      setSaving(false);
    }
  };

  const openAddDialog = () => {
    setEditingProduct(null);
    setFormData({
      id: uuidv4(),
      title: '',
      description: '',
      iconName: 'Banknote',
      interestRate: '',
      features: [],
      eligibility: [],
      documents: [],
      route: '',
      featured: false,
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (product: LoanProduct) => {
    setEditingProduct(product);
    setFormData({ ...product });
    setIsDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const updatedProducts = (stats.loanProducts || []).filter((p) => p.id !== deleteTarget.id);
    await handleSaveStats({ ...stats, loanProducts: updatedProducts }, 'Loan product deleted');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error('Product title is required');
      return;
    }

    if (formData.featured) {
      const currentFeaturedCount = (stats.loanProducts || []).filter((p) => p.featured).length;
      const isAlreadyFeatured = editingProduct?.featured;
      if (!isAlreadyFeatured && currentFeaturedCount >= 10) {
        toast.warning('Featured limit reached', 'You can mark up to 10 products as featured.');
        return;
      }
    }

    let updatedProducts = [...(stats.loanProducts || [])];
    if (editingProduct) {
      updatedProducts = updatedProducts.map((p) => (p.id === formData.id ? formData : p));
    } else {
      updatedProducts.push(formData);
    }

    await handleSaveStats(
      { ...stats, loanProducts: updatedProducts },
      editingProduct ? 'Loan product updated' : 'Loan product created'
    );
  };

  const handleFormChange = <K extends keyof LoanProduct>(field: K, value: LoanProduct[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleListChange = (
    field: 'features' | 'eligibility' | 'documents',
    index: number,
    value: string
  ) => {
    const newList = [...(formData[field] || [])];
    newList[index] = value;
    setFormData((prev) => ({ ...prev, [field]: newList }));
  };

  const addListItem = (field: 'features' | 'eligibility' | 'documents') => {
    setFormData((prev) => ({ ...prev, [field]: [...(prev[field] || []), ''] }));
  };

  const removeListItem = (field: 'features' | 'eligibility' | 'documents', index: number) => {
    const newList = [...(formData[field] || [])];
    newList.splice(index, 1);
    setFormData((prev) => ({ ...prev, [field]: newList }));
  };

  const filteredProducts = useMemo(
    () =>
      (stats.loanProducts || []).filter(
        (p) =>
          p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.description.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [stats.loanProducts, searchQuery]
  );

  const columns: ColumnDef<LoanProduct>[] = [
    {
      id: 'title',
      header: 'Product',
      sortable: true,
      accessor: (p) => p.title,
      cell: (product) => (
        <div className="flex items-center gap-2.5">
          <Badge variant="outline" className="font-mono text-[11px]">
            {product.iconName}
          </Badge>
          <span className="font-medium text-foreground">{product.title}</span>
          {product.featured && (
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500 shrink-0" aria-label="Featured" />
          )}
        </div>
      ),
    },
    {
      id: 'interestRate',
      header: 'Interest Rate',
      sortable: true,
      accessor: (p) => p.interestRate || '',
      cell: (product) => <span className="text-foreground">{product.interestRate || '-'}</span>,
    },
    {
      id: 'description',
      header: 'Description',
      hideable: true,
      cell: (product) => (
        <span className="block max-w-xs truncate text-muted-foreground">{product.description}</span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (product) => (
        <div className="flex justify-end gap-1">
          <IconButton
            aria-label={`Edit ${product.title}`}
            size="sm"
            onClick={() => openEditDialog(product)}
          >
            <Pencil className="h-4 w-4" />
          </IconButton>
          <IconButton
            aria-label={`Delete ${product.title}`}
            size="sm"
            className="text-destructive hover:bg-destructive/10"
            onClick={() => setDeleteTarget(product)}
          >
            <Trash2 className="h-4 w-4" />
          </IconButton>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Loan Products"
          subtitle="Manage loan product offerings, interest rates, eligibility, and documents."
          breadcrumbs={[{ label: 'Configuration' }, { label: 'Loan Products' }]}
          primaryAction={
            <Button size="sm" onClick={openAddDialog}>
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          }
        />

        <DataTable
          data={filteredProducts}
          columns={columns}
          getRowId={(p) => p.id}
          loading={loading}
          enableColumnVisibility
          toolbar={
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search products..."
              label="Search loan products"
              className="max-w-sm"
            />
          }
          emptyTitle="No loan products found"
          emptyDescription="Add a loan product or adjust your search query."
          mobileCardRenderer={(product) => (
            <Card>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="font-semibold text-sm">{product.title}</p>
                      {product.featured && <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />}
                    </div>
                    <p className="text-xs text-muted-foreground">{product.interestRate || 'Custom rate'}</p>
                  </div>
                  <div className="flex gap-1">
                    <IconButton aria-label="Edit product" size="sm" onClick={() => openEditDialog(product)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      aria-label="Delete product"
                      size="sm"
                      className="text-destructive"
                      onClick={() => setDeleteTarget(product)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">{product.description}</p>
              </CardContent>
            </Card>
          )}
        />

        <Dialog open={isDialogOpen} onOpenChange={(open) => !saving && setIsDialogOpen(open)}>
          <DialogContent className="max-w-2xl" preventDismiss={saving}>
            <DialogHeader>
              <DialogTitle>{editingProduct ? 'Edit Loan Product' : 'Add New Loan Product'}</DialogTitle>
              <DialogDescription>
                Configure loan product metadata, features, eligibility, and required documents.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-5">
              <FormSection title="Product Overview">
                <FormField label="Title" htmlFor="loan-title" required>
                  <Input
                    id="loan-title"
                    value={formData.title}
                    onChange={(e) => handleFormChange('title', e.target.value)}
                    placeholder="e.g. Home Loan"
                    required
                  />
                </FormField>
                <FormField label="Interest Rate" htmlFor="loan-rate">
                  <Input
                    id="loan-rate"
                    value={formData.interestRate || ''}
                    onChange={(e) => handleFormChange('interestRate', e.target.value)}
                    placeholder="e.g. 8.50 % P.A*"
                  />
                </FormField>
                <FormField label="Icon Name (Lucide)" htmlFor="loan-icon">
                  <Input
                    id="loan-icon"
                    value={formData.iconName}
                    onChange={(e) => handleFormChange('iconName', e.target.value)}
                    placeholder="e.g. Home, Car, Briefcase"
                  />
                </FormField>
                <FormField label="Route Path" htmlFor="loan-route">
                  <Input
                    id="loan-route"
                    value={formData.route}
                    onChange={(e) => handleFormChange('route', e.target.value)}
                    placeholder="e.g. /loans/home-loan"
                  />
                </FormField>
                <FormField label="Description" htmlFor="loan-desc" className="sm:col-span-2">
                  <Input
                    id="loan-desc"
                    value={formData.description}
                    onChange={(e) => handleFormChange('description', e.target.value)}
                    placeholder="Brief description of the loan product"
                  />
                </FormField>
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2.5 rounded-md border border-border bg-muted/30 p-3 text-sm cursor-pointer">
                    <Checkbox
                      checked={Boolean(formData.featured)}
                      onCheckedChange={(checked) => handleFormChange('featured', checked)}
                    />
                    <span>Mark as Featured (Shown on Home Page, max 10)</span>
                  </label>
                </div>
              </FormSection>

              {(
                [
                  { key: 'features', title: 'Key Features', addLabel: 'Add Feature', placeholder: 'Feature description' },
                  { key: 'eligibility', title: 'Eligibility Criteria', addLabel: 'Add Criteria', placeholder: 'Eligibility criterion' },
                  { key: 'documents', title: 'Required Documents', addLabel: 'Add Document', placeholder: 'Document name' },
                ] as const
              ).map(({ key, title, addLabel, placeholder }) => (
                <div key={key} className="space-y-2 border-t border-border pt-4">
                  <div className="flex items-center justify-between">
                    <Label>{title}</Label>
                    <Button type="button" variant="outline" size="sm" onClick={() => addListItem(key)}>
                      <Plus className="h-3.5 w-3.5" />
                      {addLabel}
                    </Button>
                  </div>
                  <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                    {(formData[key] || []).map((val, idx) => (
                      <div key={idx} className="flex gap-2">
                        <Input
                          value={val}
                          onChange={(e) => handleListChange(key, idx, e.target.value)}
                          placeholder={placeholder}
                        />
                        <IconButton
                          type="button"
                          aria-label={`Remove ${title} item`}
                          size="sm"
                          className="text-destructive shrink-0"
                          onClick={() => removeListItem(key, idx)}
                        >
                          <X className="h-4 w-4" />
                        </IconButton>
                      </div>
                    ))}
                    {(!formData[key] || formData[key]?.length === 0) && (
                      <p className="text-xs text-muted-foreground py-1">No items added.</p>
                    )}
                  </div>
                </div>
              ))}

              <FormActions>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  Save Changes
                </Button>
              </FormActions>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmationDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Delete Loan Product"
          description={`Are you sure you want to delete "${deleteTarget?.title || 'this product'}"?`}
          confirmLabel="Delete"
          variant="destructive"
          loading={saving}
          onConfirm={confirmDelete}
        />
      </PageContainer>
    </AdminLayout>
  );
}
