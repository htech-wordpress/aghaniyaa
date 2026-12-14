import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  ConfirmationDialog,
  EmptyState,
  FormActions,
  FormField,
  PageContainer,
  PageHeader,
  SkeletonLoader,
  StatusBadge,
} from '@/components/shared';
import {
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
  NativeSelect,
  Textarea,
} from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import {
  deleteBranchAsync,
  saveBranchAsync,
  subscribeToBranches,
  updateBranchAsync,
  type Branch,
} from '@/lib/branches';
import { CheckCircle, ExternalLink, MapPin, Pencil, Phone, Plus, Trash2, XCircle } from 'lucide-react';

export function AdminBranches() {
  const toast = useToast();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    city: '',
    state: '',
    phone: '',
    mapLink: '',
    status: 'active' as 'active' | 'inactive',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsubscribe = subscribeToBranches((data) => {
      setBranches(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleOpenDialog = (branch?: Branch) => {
    setFormErrors({});
    if (branch) {
      setEditingBranch(branch);
      setFormData({
        name: branch.name,
        address: branch.address,
        city: branch.city,
        state: branch.state,
        phone: branch.phone,
        mapLink: branch.mapLink,
        status: branch.status,
      });
    } else {
      setEditingBranch(null);
      setFormData({
        name: '',
        address: '',
        city: '',
        state: '',
        phone: '',
        mapLink: '',
        status: 'active',
      });
    }
    setIsDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteBranchAsync(deleteTarget.id);
      toast.success('Branch deleted');
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to delete branch');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!formData.name.trim()) errs.name = 'Branch name is required';
    if (!formData.city.trim()) errs.city = 'City is required';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      if (editingBranch) {
        await updateBranchAsync({
          id: editingBranch.id,
          createdAt: editingBranch.createdAt,
          ...formData,
        });
        toast.success('Branch updated');
      } else {
        await saveBranchAsync(formData);
        toast.success('Branch created');
      }
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Error saving branch:', error);
      toast.error('Failed to save branch');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (branch: Branch) => {
    const newStatus = branch.status === 'active' ? 'inactive' : 'active';
    try {
      await updateBranchAsync({ ...branch, status: newStatus });
      toast.success(`Branch marked ${newStatus}`);
    } catch {
      toast.error('Failed to update branch status');
    }
  };

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Branch Management"
          subtitle="Manage office locations, contact details, and active visibility."
          breadcrumbs={[{ label: 'Organization' }, { label: 'Branches' }]}
          primaryAction={
            <Button size="sm" onClick={() => handleOpenDialog()}>
              <Plus className="h-4 w-4" />
              Add Branch
            </Button>
          }
        />

        {loading ? (
          <SkeletonLoader rows={3} variant="cards" />
        ) : branches.length === 0 ? (
          <EmptyState
            title="No branches found"
            description="Add your first branch office to display it across the portal and website."
            action={
              <Button size="sm" onClick={() => handleOpenDialog()}>
                <Plus className="h-4 w-4" />
                Create Branch
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {branches.map((branch) => (
              <Card key={branch.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-foreground truncate">{branch.name}</h3>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {branch.city}
                          {branch.state ? `, ${branch.state}` : ''}
                        </span>
                      </p>
                    </div>
                    <StatusBadge status={branch.status} />
                  </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p className="leading-relaxed">{branch.address || 'No street address provided'}</p>
                    {branch.phone && (
                      <p className="flex items-center gap-2 text-foreground">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{branch.phone}</span>
                      </p>
                    )}
                    {branch.mapLink && (
                      <a
                        href={branch.mapLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        View on Map
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void toggleStatus(branch)}
                      className="text-xs text-muted-foreground px-2"
                    >
                      {branch.status === 'active' ? (
                        <>
                          <XCircle className="h-3.5 w-3.5" />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-3.5 w-3.5" />
                          Activate
                        </>
                      )}
                    </Button>

                    <div className="flex gap-1">
                      <IconButton
                        aria-label={`Edit ${branch.name}`}
                        size="sm"
                        onClick={() => handleOpenDialog(branch)}
                      >
                        <Pencil className="h-4 w-4" />
                      </IconButton>
                      <IconButton
                        aria-label={`Delete ${branch.name}`}
                        size="sm"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteTarget(branch)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={isDialogOpen} onOpenChange={(open) => !saving && setIsDialogOpen(open)}>
          <DialogContent className="max-w-lg" preventDismiss={saving}>
            <DialogHeader>
              <DialogTitle>{editingBranch ? 'Edit Branch' : 'Add New Branch'}</DialogTitle>
              <DialogDescription>Configure branch location details and contact information.</DialogDescription>
            </DialogHeader>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <FormField label="Branch Name" htmlFor="branch-name" required error={formErrors.name}>
                <Input
                  id="branch-name"
                  value={formData.name}
                  error={Boolean(formErrors.name)}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Pune Head Office"
                />
              </FormField>

              <FormField label="Street Address" htmlFor="branch-address">
                <Textarea
                  id="branch-address"
                  rows={3}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Full street address"
                />
              </FormField>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="City" htmlFor="branch-city" required error={formErrors.city}>
                  <Input
                    id="branch-city"
                    value={formData.city}
                    error={Boolean(formErrors.city)}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="City"
                  />
                </FormField>
                <FormField label="State" htmlFor="branch-state">
                  <Input
                    id="branch-state"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    placeholder="State"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Phone Number" htmlFor="branch-phone">
                  <Input
                    id="branch-phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 99999 99999"
                  />
                </FormField>
                <FormField label="Status" htmlFor="branch-status">
                  <NativeSelect
                    id="branch-status"
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </NativeSelect>
                </FormField>
              </div>

              <FormField label="Google Maps Link" htmlFor="branch-map">
                <Input
                  id="branch-map"
                  value={formData.mapLink}
                  onChange={(e) => setFormData({ ...formData, mapLink: e.target.value })}
                  placeholder="https://maps.google.com/..."
                />
              </FormField>

              <FormActions>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  Save Branch
                </Button>
              </FormActions>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmationDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Delete Branch"
          description={`Are you sure you want to delete "${deleteTarget?.name || 'this branch'}"?`}
          confirmLabel="Delete"
          variant="destructive"
          loading={saving}
          onConfirm={confirmDelete}
        />
      </PageContainer>
    </AdminLayout>
  );
}
