import { useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  ConfirmationDialog,
  DataTable,
  DateField,
  FormActions,
  FormField,
  FormSection,
  PageContainer,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import {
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
} from '@/components/ui';
import { ADMIN_MODULES } from '@/config/modules';
import { useAgent } from '@/hooks/useAgent';
import { useToast } from '@/hooks/useToast';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, get, push, set, update, remove, child } from 'firebase/database';
import { Pencil, Shield, Trash2, UserPlus } from 'lucide-react';

interface AdminUser {
  id: string;
  adminId: string;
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
  const { isSuperAdmin, loading: agentLoading } = useAgent();
  const toast = useToast();

  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  const [formData, setFormData] = useState({
    adminId: '',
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

  const generateNextAdminId = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) return;

    try {
      const counterRef = child(ref(db), 'settings/employeeCounter');
      const counterSnap = await get(counterRef);
      let nextNumber = 1;
      if (counterSnap.exists()) {
        nextNumber = ((counterSnap.val() as { lastNumber?: number }).lastNumber || 0) + 1;
      }
      const paddedNumber = String(nextNumber).padStart(3, '0');
      setFormData((prev) => ({ ...prev, adminId: `AG${paddedNumber}` }));
    } catch (error) {
      console.error('Error generating admin ID:', error);
    }
  }, []);

  useEffect(() => {
    if (isSuperAdmin) {
      void loadAdminUsers();
    }
  }, [isSuperAdmin, loadAdminUsers]);

  useEffect(() => {
    if (isDialogOpen && !editingAdmin) {
      void generateNextAdminId();
    }
  }, [isDialogOpen, editingAdmin, generateNextAdminId]);

  const resetForm = () => {
    setFormData({
      adminId: '',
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
    if (!formData.adminId.trim()) errs.adminId = 'Admin ID is required';
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (!formData.email.trim()) errs.email = 'Email is required';
    if (!editingAdmin && adminUsers.some((admin) => admin.adminId === formData.adminId)) {
      errs.adminId = `Admin ID ${formData.adminId} already exists`;
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const db = getDatabaseInstance();
    if (!db) return;

    setSaving(true);
    try {
      const adminData = {
        ...formData,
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

        const counterRef = child(ref(db), 'settings/employeeCounter');
        const counterSnap = await get(counterRef);
        const currentNumber = counterSnap.exists()
          ? (counterSnap.val() as { lastNumber?: number }).lastNumber || 0
          : 0;
        await update(counterRef, { lastNumber: currentNumber + 1 });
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
      name: admin.name,
      email: admin.email,
      phone: admin.phone || '',
      department: admin.department || '',
      managerName: admin.managerName || '',
      joiningDate: admin.joiningDate || new Date().toISOString().split('T')[0],
      modules: admin.modules || [],
      status: admin.status,
    });
    setFormErrors({});
    setIsDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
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

  if (!agentLoading && !isSuperAdmin) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState description="You must be a SuperAdmin to manage admin user accounts." />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer>
        <PageHeader
          title="Admin User Management"
          subtitle="Manage administrator accounts, status, and module-level permissions."
          breadcrumbs={[{ label: 'Organization' }, { label: 'Admin Users' }]}
          primaryAction={
            <Button
              size="sm"
              onClick={() => {
                resetForm();
                setIsDialogOpen(true);
              }}
            >
              <UserPlus className="h-4 w-4" />
              Add Admin User
            </Button>
          }
        />

        <DataTable
          data={adminUsers}
          columns={columns}
          getRowId={(a) => a.id}
          loading={loading || agentLoading}
          enableColumnVisibility
          emptyTitle="No admin users found"
          emptyDescription="Add an administrator account and assign permitted modules."
          emptyAction={
            <Button
              size="sm"
              onClick={() => {
                resetForm();
                setIsDialogOpen(true);
              }}
            >
              <UserPlus className="h-4 w-4" />
              Add Admin User
            </Button>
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
                  label="Admin ID"
                  htmlFor="adminId"
                  required
                  error={formErrors.adminId}
                  description="Auto-generated (Format: AG001, AG002...)"
                >
                  <Input id="adminId" value={formData.adminId} readOnly className="bg-muted" />
                </FormField>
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

              <div className="space-y-2 border-t border-border pt-4">
                <Label>Assigned Modules</Label>
                <p className="text-xs text-muted-foreground">
                  Select which modules this administrator is permitted to access.
                </p>
                <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-border bg-muted/30 p-4 sm:grid-cols-2 md:grid-cols-3">
                  {ADMIN_MODULES.filter((m) => m.id !== 'superadmin').map((module) => {
                    const checked = formData.modules.includes(module.id);
                    return (
                      <label
                        key={module.id}
                        className="flex items-center gap-2.5 text-sm cursor-pointer select-none"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(isChecked) => {
                            setFormData((prev) => ({
                              ...prev,
                              modules: isChecked
                                ? [...prev.modules, module.id]
                                : prev.modules.filter((id) => id !== module.id),
                            }));
                          }}
                        />
                        <span>{module.label}</span>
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
