import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  ConfirmationDialog,
  DataTable,
  DateField,
  FilterBar,
  FormActions,
  FormField,
  FormSection,
  PageContainer,
  PageHeader,
  SearchInput,
  StatusBadge,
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
  NativeSelect,
  Progress,
} from '@/components/ui';
import { ADMIN_MODULES } from '@/config/modules';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import { DEFAULT_BRAND_SYSTEM_SETTINGS, getBrandIdPrefix } from '@/lib/brands';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, get, push, set, update, remove, child } from 'firebase/database';
import { AlertCircle, Check, Layers, Pencil, RefreshCw, Shield, Trash2, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';

const LEADS_OPS_MODULES = [
  'dashboard',
  'leads_website',
  'leads_manual',
  'leads_import',
  'leads_careers',
  'agents',
] as const;

interface AdminUser {
  id: string;
  adminId: string;
  brandId?: string;
  brandName?: string;
  name: string;
  email: string;
  phone?: string;
  department?: string;
  managerName?: string;
  joiningDate?: string;
  modules?: string[];
  status: 'active' | 'inactive';
  createdAt: string;
}

export function AdminUsers() {
  const { isSuperAdmin, isAdmin, currentAgent, accessibleModules, loading: agentLoading } = useAgent();
  const { brands, activeBrand } = useBrand();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const canManageUsers = isSuperAdmin || (isAdmin && accessibleModules.includes('users'));
  const scopedBrandId = !isSuperAdmin ? activeBrand?.id || currentAgent?.brandId || '' : '';

  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [brandFilter, setBrandFilter] = useState<string>(searchParams.get('brandId') || 'All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  const [formData, setFormData] = useState({
    adminId: '',
    brandId: searchParams.get('brandId') || '',
    name: '',
    email: '',
    phone: '',
    department: '',
    managerName: '',
    joiningDate: new Date().toISOString().split('T')[0],
    modules: [] as string[],
    status: 'active' as 'active' | 'inactive',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const qBrand = searchParams.get('brandId');
    if (qBrand) {
      setBrandFilter(qBrand);
    }
  }, [searchParams]);

  const loadAdminUsers = useCallback(async () => {
    setLoading(true);
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    try {
      const adminsRef = ref(db, 'adminUsers');
      const snapshot = await get(adminsRef);
      const adminsList: AdminUser[] = [];

      snapshot.forEach((childSnap) => {
        const val = childSnap.val() as Omit<AdminUser, 'id'>;
        adminsList.push({ id: childSnap.key!, ...val });
      });

      adminsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setAdminUsers(adminsList);
    } catch (error) {
      console.error('Error loading admin users:', error);
      toast.error('Failed to load admin users');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const generateNextAdminId = useCallback(
    async (targetBrandId: string, excludeAdminDocId?: string) => {
      const selectedBrand = brands.find((b) => b.id === targetBrandId);
      if (!targetBrandId || !selectedBrand) {
        setFormData((prev) => ({ ...prev, adminId: '' }));
        return;
      }

      const db = getDatabaseInstance();
      if (!db) return;

      const prefix = getBrandIdPrefix(selectedBrand);

      try {
        const brandAdmins = adminUsers.filter(
          (a) => a.brandId === targetBrandId && a.id !== excludeAdminDocId
        );
        const existingIdSet = new Set(brandAdmins.map((a) => a.adminId));
        const maxExisting = brandAdmins.reduce((max, a) => {
          const match = a.adminId.match(/(\d+)$/);
          const num = match ? parseInt(match[1], 10) : 0;
          return Number.isNaN(num) ? max : Math.max(max, num);
        }, 0);

        const counterRef = child(ref(db), `brands/${targetBrandId}/counters/adminCounter`);
        const counterSnap = await get(counterRef);
        let nextNumber = counterSnap.exists()
          ? Math.max(((counterSnap.val() as { lastNumber?: number }).lastNumber || 0) + 1, maxExisting + 1)
          : maxExisting + 1;

        let candidate = `${prefix}-${String(nextNumber).padStart(3, '0')}`;
        while (existingIdSet.has(candidate)) {
          nextNumber++;
          candidate = `${prefix}-${String(nextNumber).padStart(3, '0')}`;
        }

        setFormData((prev) => ({ ...prev, adminId: candidate }));
      } catch (error) {
        console.error('Error generating admin ID:', error);
      }
    },
    [adminUsers, brands]
  );

  const handleConvertToBrandId = async () => {
    const selectedBrand = brands.find((b) => b.id === formData.brandId);
    if (!selectedBrand) return;
    const prefix = getBrandIdPrefix(selectedBrand);
    const match = formData.adminId.match(/(\d+)$/);
    const existingNum = match ? parseInt(match[1], 10) : 0;
    const brandAdmins = adminUsers.filter(
      (a) => a.brandId === selectedBrand.id && a.id !== editingAdmin?.id
    );
    const existingIdSet = new Set(brandAdmins.map((a) => a.adminId));

    if (existingNum > 0) {
      const candidate = `${prefix}-${String(existingNum).padStart(3, '0')}`;
      if (!existingIdSet.has(candidate)) {
        setFormData((prev) => ({ ...prev, adminId: candidate }));
        return;
      }
    }

    await generateNextAdminId(selectedBrand.id, editingAdmin?.id);
  };

  useEffect(() => {
    if (canManageUsers) {
      void loadAdminUsers();
    }
  }, [canManageUsers, loadAdminUsers]);

  useEffect(() => {
    if (isDialogOpen && !editingAdmin) {
      void generateNextAdminId(formData.brandId);
    }
  }, [isDialogOpen, editingAdmin, formData.brandId, generateNextAdminId]);

  const activeQuotaBrandId = isSuperAdmin
    ? isDialogOpen && formData.brandId
      ? formData.brandId
      : brandFilter !== 'All'
        ? brandFilter
        : ''
    : scopedBrandId;

  const activeQuotaBrand = useMemo(
    () => brands.find((b) => b.id === activeQuotaBrandId) || null,
    [brands, activeQuotaBrandId]
  );

  const adminLimitEnabled =
    activeQuotaBrand?.systemSettings?.enableAdminLimit ??
    DEFAULT_BRAND_SYSTEM_SETTINGS.enableAdminLimit;
  const maxAdminsForScope =
    activeQuotaBrand?.systemSettings?.maxAdmins ??
    DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins;

  const brandScopedAdminUsers = useMemo(() => {
    if (isSuperAdmin) return adminUsers;
    if (!scopedBrandId) return [];
    return adminUsers.filter((a) => a.brandId === scopedBrandId);
  }, [adminUsers, isSuperAdmin, scopedBrandId]);

  const activeQuotaCount = useMemo(() => {
    if (!activeQuotaBrandId) return 0;
    return adminUsers.filter((a) => a.brandId === activeQuotaBrandId).length;
  }, [adminUsers, activeQuotaBrandId]);

  const adminLimitReached = Boolean(
    activeQuotaBrand && adminLimitEnabled && activeQuotaCount >= maxAdminsForScope
  );

  const resetForm = () => {
    const defaultBrand = !isSuperAdmin
      ? scopedBrandId
      : brandFilter !== 'All'
        ? brandFilter
        : brands.find((b) => b.status === 'active')?.id || '';
    setFormData({
      adminId: '',
      brandId: defaultBrand,
      name: '',
      email: '',
      phone: '',
      department: '',
      managerName: '',
      joiningDate: new Date().toISOString().split('T')[0],
      modules: [],
      status: 'active',
    });
    setFormErrors({});
    setEditingAdmin(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const targetBrandId = !isSuperAdmin ? scopedBrandId : formData.brandId;
    const selectedBrand = brands.find((b) => b.id === targetBrandId);

    if (!formData.adminId.trim()) errs.adminId = 'Admin ID is required';
    if (!targetBrandId.trim() || !selectedBrand) {
      errs.brandId = 'Assigning a brand is required to save an Admin User.';
    }
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (!formData.email.trim()) errs.email = 'Email is required';

    const targetLimitEnabled =
      selectedBrand?.systemSettings?.enableAdminLimit ??
      DEFAULT_BRAND_SYSTEM_SETTINGS.enableAdminLimit;
    const targetMaxAdmins =
      selectedBrand?.systemSettings?.maxAdmins ??
      DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins;
    const existingBrandAdminCount = selectedBrand
      ? adminUsers.filter((a) => a.brandId === selectedBrand.id).length
      : 0;

    if (!editingAdmin && !isSuperAdmin && targetLimitEnabled && existingBrandAdminCount >= targetMaxAdmins) {
      toast.warning(
        'Admin creation limit reached',
        `Maximum limit of ${targetMaxAdmins} admin user(s) reached for ${selectedBrand?.name || 'this brand'}.`
      );
      return;
    }

    if (
      !editingAdmin &&
      adminUsers.some((admin) => admin.brandId === targetBrandId && admin.adminId === formData.adminId)
    ) {
      errs.adminId = `Admin ID ${formData.adminId} already exists for this brand`;
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0 || !selectedBrand) return;

    const db = getDatabaseInstance();
    if (!db) return;

    setSaving(true);
    try {
      const allowedModuleSet = new Set(
        ADMIN_MODULES.filter(
          (m) => m.id !== 'superadmin' && (isSuperAdmin || accessibleModules.includes(m.id))
        ).map((m) => m.id)
      );
      const sanitizedModules = Array.from(
        new Set(formData.modules.filter((id) => allowedModuleSet.has(id)))
      );
      const adminData = {
        ...formData,
        modules: sanitizedModules,
        brandId: selectedBrand.id,
        brandName: selectedBrand.name,
        createdAt: editingAdmin?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (editingAdmin) {
        await update(ref(db, `adminUsers/${editingAdmin.id}`), adminData);
        toast.success('Admin user updated');
      } else {
        const adminsRef = ref(db, 'adminUsers');
        const newAdminRef = push(adminsRef);
        await set(newAdminRef, { ...adminData, createdAt: new Date().toISOString() });

        const counterRef = child(ref(db), `brands/${selectedBrand.id}/counters/adminCounter`);
        const counterSnap = await get(counterRef);
        const currentNumber = counterSnap.exists()
          ? (counterSnap.val() as { lastNumber?: number }).lastNumber || 0
          : 0;
        const match = formData.adminId.match(/(\d+)$/);
        const assignedNum = match ? parseInt(match[1], 10) : currentNumber + 1;
        await update(counterRef, { lastNumber: Math.max(currentNumber + 1, assignedNum) });
        toast.success('Admin user created');
      }

      setIsDialogOpen(false);
      resetForm();
      void loadAdminUsers();
    } catch (error) {
      console.error('Error saving admin user:', error);
      toast.error('Failed to save admin user');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (admin: AdminUser) => {
    setEditingAdmin(admin);
    setFormData({
      adminId: admin.adminId,
      brandId: admin.brandId || '',
      name: admin.name,
      email: admin.email,
      phone: admin.phone || '',
      department: admin.department || '',
      managerName: admin.managerName || '',
      joiningDate: admin.joiningDate || new Date().toISOString().split('T')[0],
      modules: Array.from(new Set(admin.modules || [])),
      status: admin.status,
    });
    setFormErrors({});
    setIsDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (!isSuperAdmin && deleteTarget.brandId !== scopedBrandId) {
      toast.error('You can only delete admins belonging to your assigned brand.');
      return;
    }
    if (
      !isSuperAdmin &&
      currentAgent?.email &&
      deleteTarget.email.toLowerCase() === currentAgent.email.toLowerCase()
    ) {
      toast.warning('Cannot delete your own active admin account.');
      return;
    }
    const db = getDatabaseInstance();
    if (!db) return;

    setSaving(true);
    try {
      await remove(ref(db, `adminUsers/${deleteTarget.id}`));
      toast.success('Admin user deleted');
      setDeleteTarget(null);
      void loadAdminUsers();
    } catch (error) {
      console.error('Error deleting admin user:', error);
      toast.error('Failed to delete admin user');
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnDef<AdminUser>[] = [
    {
      id: 'adminId',
      header: 'Admin ID',
      sortable: true,
      accessor: (a) => a.adminId,
      cell: (admin) => (
        <div className="flex items-center gap-2 font-medium">
          <Shield className="h-4 w-4 text-primary shrink-0" />
          <span>{admin.adminId}</span>
        </div>
      ),
    },
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      accessor: (a) => a.name,
      cell: (admin) => (
        <div>
          <p className="font-medium text-foreground">{admin.name}</p>
          <p className="text-xs text-muted-foreground">{admin.email}</p>
        </div>
      ),
    },
    {
      id: 'brand',
      header: 'Brand',
      hideable: true,
      cell: (admin) => {
        const brandLabel =
          brands.find((b) => b.id === admin.brandId)?.name || admin.brandName;
        return brandLabel ? (
          <Badge variant="info">{brandLabel}</Badge>
        ) : (
          <span className="text-xs text-muted-foreground">Global / All</span>
        );
      },
    },
    {
      id: 'phone',
      header: 'Phone',
      hideable: true,
      cell: (admin) => <span className="text-muted-foreground">{admin.phone || '-'}</span>,
    },
    {
      id: 'managerName',
      header: 'Manager / Director',
      hideable: true,
      cell: (admin) => <span className="text-muted-foreground">{admin.managerName || '-'}</span>,
    },
    {
      id: 'department',
      header: 'Department',
      hideable: true,
      cell: (admin) => <span className="text-muted-foreground">{admin.department || '-'}</span>,
    },
    {
      id: 'modules',
      header: 'Modules',
      hideable: true,
      cell: (admin) => (
        <span className="text-xs text-muted-foreground">
          {admin.modules?.length ? `${admin.modules.length} assigned` : 'None'}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      accessor: (a) => a.status,
      cell: (admin) => <StatusBadge status={admin.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (admin) => (
        <div className="flex justify-end gap-1">
          <IconButton aria-label={`Edit ${admin.name}`} size="sm" onClick={() => handleEdit(admin)}>
            <Pencil className="h-4 w-4" />
          </IconButton>
          <IconButton
            aria-label={`Delete ${admin.name}`}
            size="sm"
            className="text-destructive hover:bg-destructive/10"
            onClick={() => setDeleteTarget(admin)}
          >
            <Trash2 className="h-4 w-4" />
          </IconButton>
        </div>
      ),
    },
  ];

  const filteredAdminUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return brandScopedAdminUsers.filter((admin) => {
      if (isSuperAdmin && brandFilter !== 'All' && admin.brandId !== brandFilter) return false;
      if (!q) return true;
      return (
        admin.name.toLowerCase().includes(q) ||
        admin.email.toLowerCase().includes(q) ||
        admin.adminId.toLowerCase().includes(q) ||
        (admin.brandName || '').toLowerCase().includes(q)
      );
    });
  }, [brandScopedAdminUsers, isSuperAdmin, brandFilter, searchQuery]);

  if (!agentLoading && !canManageUsers) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState description="You do not have permission to manage admin user accounts." />
        </PageContainer>
      </AdminLayout>
    );
  }

  const assignableModuleObjects = ADMIN_MODULES.filter(
    (m) => m.id !== 'superadmin' && (isSuperAdmin || accessibleModules.includes(m.id))
  );
  const allAssignableModules = assignableModuleObjects.map((m) => m.id);
  const scopedLeadsOpsModules = LEADS_OPS_MODULES.filter((id) => allAssignableModules.includes(id));

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Admin User Management"
          subtitle={
            isSuperAdmin
              ? 'Create brand-scoped administrator accounts and grant granular module permissions.'
              : `Manage administrator accounts for ${activeQuotaBrand?.name || currentAgent?.brandName || 'your brand'}.`
          }
          breadcrumbs={[{ label: 'Organization' }, { label: 'Admin Users' }]}
          secondaryActions={
            isSuperAdmin ? (
              <Button variant="outline" size="sm" asChild>
                <Link to="/brands">
                  <Layers className="h-4 w-4" />
                  Manage Brands
                </Link>
              </Button>
            ) : undefined
          }
          primaryAction={
            <Button
              size="sm"
              disabled={brands.length === 0 || (!isSuperAdmin && adminLimitReached)}
              onClick={() => {
                if (brands.length === 0) {
                  toast.warning('Create a brand first', 'A brand is required before creating an Admin User.');
                  return;
                }
                if (!isSuperAdmin && adminLimitReached) {
                  toast.warning(
                    'Admin limit reached',
                    `Maximum of ${maxAdminsForScope} admin(s) reached for this brand.`
                  );
                  return;
                }
                resetForm();
                setIsDialogOpen(true);
              }}
            >
              <UserPlus className="h-4 w-4" />
              Add Admin User
            </Button>
          }
        />

        {activeQuotaBrand && adminLimitEnabled && (
          <Card className={adminLimitReached ? 'border-warning/40 bg-warning-subtle/30' : undefined}>
            <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {adminLimitReached && <AlertCircle className="h-4 w-4 text-warning" />}
                  <span>
                    Admin Capacity ({activeQuotaBrand.code}):{' '}
                    <strong className="tabular-nums">
                      {activeQuotaCount} / {maxAdminsForScope}
                    </strong>
                  </span>
                  {isSuperAdmin && adminLimitReached && (
                    <Badge variant="purple">SuperAdmin Override</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {adminLimitReached
                    ? isSuperAdmin
                      ? 'Limit reached. You can increase this cap in Brand Management or System Settings, or still add an admin as SuperAdmin.'
                      : 'Maximum admin quota reached. Contact your SuperAdmin to increase the limit for this brand.'
                    : `${maxAdminsForScope - activeQuotaCount} admin seat(s) remaining for ${activeQuotaBrand.name}`}
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Progress
                  value={activeQuotaCount}
                  max={maxAdminsForScope}
                  indicatorClassName={
                    activeQuotaCount / maxAdminsForScope >= 0.9
                      ? 'bg-destructive'
                      : activeQuotaCount / maxAdminsForScope >= 0.7
                        ? 'bg-warning'
                        : 'bg-primary'
                  }
                />
              </div>
            </CardContent>
          </Card>
        )}

        {brands.length === 0 && (
          <Card className="border-warning/30 bg-warning-subtle/30">
            <CardContent className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-foreground">
                No brands exist yet. A Brand must be created first before any Admin User can be added.
              </p>
              <Button size="sm" variant="outline" asChild>
                <Link to="/brands">Create First Brand</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-4">
            <FilterBar
              activeFilters={[
                ...(searchQuery
                  ? [{ key: 'search', label: 'Search', value: searchQuery, onRemove: () => setSearchQuery('') }]
                  : []),
                ...(brandFilter !== 'All'
                  ? [
                      {
                        key: 'brand',
                        label: 'Brand',
                        value: brands.find((b) => b.id === brandFilter)?.name || brandFilter,
                        onRemove: () => {
                          setBrandFilter('All');
                          setSearchParams({}, { replace: true });
                        },
                      },
                    ]
                  : []),
              ]}
              onClearAll={() => {
                setSearchQuery('');
                setBrandFilter('All');
                setSearchParams({}, { replace: true });
              }}
            >
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search admin name, email, or ID..."
                label="Search admin users"
                className="lg:w-72"
              />
              {isSuperAdmin && (
                <div className="w-full sm:w-56">
                  <NativeSelect
                    aria-label="Filter by brand"
                    value={brandFilter}
                    onChange={(e) => {
                      const next = e.target.value;
                      setBrandFilter(next);
                      if (next === 'All') {
                        setSearchParams({}, { replace: true });
                      } else {
                        setSearchParams({ brandId: next }, { replace: true });
                      }
                    }}
                  >
                    <option value="All">All Brands ({adminUsers.length})</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}
            </FilterBar>
          </CardContent>
        </Card>

        <DataTable
          data={filteredAdminUsers}
          columns={columns}
          getRowId={(a) => a.id}
          loading={loading || agentLoading}
          enableColumnVisibility
          emptyTitle="No admin users found"
          emptyDescription={
            brands.length === 0
              ? 'Create a brand first, then create an administrator account assigned to that brand.'
              : 'Add an administrator account and assign permitted modules.'
          }
          emptyAction={
            brands.length === 0 ? (
              isSuperAdmin ? (
                <Button size="sm" asChild>
                  <Link to="/brands">
                    <Layers className="h-4 w-4" />
                    Create First Brand
                  </Link>
                </Button>
              ) : undefined
            ) : (
              <Button
                size="sm"
                disabled={!isSuperAdmin && adminLimitReached}
                onClick={() => {
                  resetForm();
                  setIsDialogOpen(true);
                }}
              >
                <UserPlus className="h-4 w-4" />
                Add Admin User
              </Button>
            )
          }
          mobileCardRenderer={(admin) => (
            <Card>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{admin.name}</p>
                    <p className="text-xs text-muted-foreground">{admin.adminId} • {admin.email}</p>
                  </div>
                  <StatusBadge status={admin.status} />
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs text-muted-foreground">
                  <span>{admin.modules?.length || 0} modules</span>
                  <div className="flex gap-1">
                    <IconButton aria-label="Edit admin" size="sm" onClick={() => handleEdit(admin)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      aria-label="Delete admin"
                      size="sm"
                      className="text-destructive"
                      onClick={() => setDeleteTarget(admin)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        />

        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            if (!saving) {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }
          }}
        >
          <DialogContent className="max-w-2xl" preventDismiss={saving}>
            <DialogHeader>
              <DialogTitle>{editingAdmin ? 'Edit Admin User' : 'Add New Admin User'}</DialogTitle>
              <DialogDescription>
                {editingAdmin ? 'Update administrator account and module permissions.' : 'Create a new administrator account with module-level RBAC.'}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              <FormSection title="Account Details">
                <FormField
                  label="Assigned Brand"
                  htmlFor="admin-brand"
                  required
                  error={formErrors.brandId}
                  description={
                    isSuperAdmin
                      ? 'Required: Admin will operate strictly within this brand workspace.'
                      : 'Locked to your assigned brand workspace.'
                  }
                >
                  <NativeSelect
                    id="admin-brand"
                    required
                    disabled={!isSuperAdmin}
                    value={formData.brandId}
                    error={Boolean(formErrors.brandId)}
                    onChange={(e) => {
                      if (!isSuperAdmin) return;
                      const nextBrandId = e.target.value;
                      setFormErrors((prev) => {
                        const next = { ...prev };
                        delete next.brandId;
                        return next;
                      });
                      setFormData((prev) => ({ ...prev, brandId: nextBrandId }));
                      if (editingAdmin && nextBrandId !== editingAdmin.brandId) {
                        void generateNextAdminId(nextBrandId, editingAdmin.id);
                      }
                    }}
                  >
                    <option value="">— Select Brand —</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code}){b.status === 'inactive' ? ' [Inactive]' : ''}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>

                {(() => {
                  const selectedBrand = brands.find((b) => b.id === formData.brandId);
                  const expectedPrefix = selectedBrand ? getBrandIdPrefix(selectedBrand) : '';
                  const needsBrandPrefix =
                    Boolean(editingAdmin) &&
                    Boolean(expectedPrefix) &&
                    !formData.adminId.startsWith(`${expectedPrefix}-`);
                  const description = selectedBrand
                    ? `Auto-generated per brand (Format: ${expectedPrefix}-001, ${expectedPrefix}-002...)`
                    : 'Select a brand first to generate a brand-based Admin ID';

                  return (
                    <FormField
                      label="Admin ID"
                      htmlFor="adminId"
                      required
                      error={formErrors.adminId}
                      description={description}
                    >
                      <div className="flex items-center gap-2">
                        <Input id="adminId" value={formData.adminId} readOnly className="bg-muted font-mono" />
                        {needsBrandPrefix && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleConvertToBrandId()}
                            className="shrink-0"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Use {expectedPrefix} ID
                          </Button>
                        )}
                      </div>
                    </FormField>
                  );
                })()}
                <FormField label="Full Name" htmlFor="admin-name" required error={formErrors.name}>
                  <Input
                    id="admin-name"
                    value={formData.name}
                    error={Boolean(formErrors.name)}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="John Doe"
                  />
                </FormField>
                <FormField
                  label="Email"
                  htmlFor="admin-email"
                  required
                  error={formErrors.email}
                  description="Must be a valid Google account"
                >
                  <Input
                    id="admin-email"
                    type="email"
                    value={formData.email}
                    error={Boolean(formErrors.email)}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="admin@example.com"
                  />
                </FormField>
                <FormField label="Phone" htmlFor="admin-phone">
                  <Input
                    id="admin-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 9876543210"
                  />
                </FormField>
                <FormField label="Manager / Director Name" htmlFor="admin-manager">
                  <Input
                    id="admin-manager"
                    value={formData.managerName}
                    onChange={(e) => setFormData({ ...formData, managerName: e.target.value })}
                    placeholder="Director or manager name"
                  />
                </FormField>
                <FormField label="Department" htmlFor="admin-dept">
                  <Input
                    id="admin-dept"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="Administration"
                  />
                </FormField>
                <FormField label="Joining Date" htmlFor="admin-joining" required>
                  <DateField
                    id="admin-joining"
                    required
                    value={formData.joiningDate}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                  />
                </FormField>
                <FormField label="Status" htmlFor="admin-status" required>
                  <NativeSelect
                    id="admin-status"
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </NativeSelect>
                </FormField>
              </FormSection>

              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <Label>Assigned Modules ({formData.modules.length} selected)</Label>
                    <p className="text-xs text-muted-foreground">
                      Click any module or preset group to assign or unassign permissions for this brand administrator.
                    </p>
                  </div>
                  {(() => {
                    const allSelected =
                      allAssignableModules.length > 0 &&
                      allAssignableModules.every((id) => formData.modules.includes(id));
                    const leadsOpsActive =
                      scopedLeadsOpsModules.length > 0 &&
                      scopedLeadsOpsModules.every((id) => formData.modules.includes(id));

                    const toggleLeadsOps = () => {
                      setFormData((prev) => {
                        const groupSelected = scopedLeadsOpsModules.every((id) =>
                          prev.modules.includes(id)
                        );
                        if (groupSelected) {
                          return {
                            ...prev,
                            modules: prev.modules.filter(
                              (id) => !(scopedLeadsOpsModules as readonly string[]).includes(id)
                            ),
                          };
                        }
                        return {
                          ...prev,
                          modules: Array.from(new Set([...prev.modules, ...scopedLeadsOpsModules])),
                        };
                      });
                    };

                    return (
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={allSelected ? 'secondary' : 'outline'}
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              modules: allSelected ? [] : allAssignableModules,
                            }))
                          }
                        >
                          {allSelected && <Check className="h-3.5 w-3.5" />}
                          Select All
                        </Button>
                        {scopedLeadsOpsModules.length > 0 && (
                          <Button
                            type="button"
                            size="sm"
                            variant={leadsOpsActive ? 'secondary' : 'outline'}
                            onClick={toggleLeadsOps}
                          >
                            {leadsOpsActive && <Check className="h-3.5 w-3.5" />}
                            Leads Ops
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={formData.modules.length === 0}
                          onClick={() => setFormData((prev) => ({ ...prev, modules: [] }))}
                        >
                          Clear
                        </Button>
                      </div>
                    );
                  })()}
                </div>
                <div className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-muted/30 p-3.5 sm:grid-cols-2 md:grid-cols-3">
                  {assignableModuleObjects.map((module) => {
                    const checked = formData.modules.includes(module.id);
                    return (
                      <label
                        key={module.id}
                        className={cn(
                          'flex items-center gap-2.5 rounded-md border px-2.5 py-2 text-sm cursor-pointer select-none transition-colors',
                          checked
                            ? 'border-primary/40 bg-primary/5 font-medium text-foreground'
                            : 'border-transparent hover:bg-muted/70 text-foreground/90'
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(isChecked) => {
                            setFormData((prev) => ({
                              ...prev,
                              modules: isChecked
                                ? Array.from(new Set([...prev.modules, module.id]))
                                : prev.modules.filter((id) => id !== module.id),
                            }));
                          }}
                        />
                        <span className="truncate">{module.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <FormActions>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  {editingAdmin ? 'Update Admin' : 'Add Admin'}
                </Button>
              </FormActions>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmationDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Delete Admin User"
          description={`Are you sure you want to delete ${deleteTarget?.name || 'this admin user'}? This action cannot be undone.`}
          confirmLabel="Delete"
          variant="destructive"
          loading={saving}
          onConfirm={confirmDelete}
        />
      </PageContainer>
    </AdminLayout>
  );
}
