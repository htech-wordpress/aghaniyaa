import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  ConfirmationDialog,
  DataTable,
  DateField,
  FormActions,
  FormField,
  FormSection,
  MetricCard,
  PageContainer,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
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
  Switch,
} from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import { getBrandIdPrefix } from '@/lib/brands';
import {
  DEFAULT_EMAIL_SMTP_SETTINGS,
  getEmailSmtpSettingsAsync,
  type EmailSmtpSettings,
  type SmtpSecurityMode,
} from '@/lib/email';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, get, push, set, remove, child, update } from 'firebase/database';
import { AlertCircle, Briefcase, CheckCircle2, Mail, Pencil, Trash2, UserPlus, Users } from 'lucide-react';

interface AgentRecord {
  id: string;
  agentId: string;
  brandId?: string;
  brandName?: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'agent';
  employmentType: 'aghaniya' | 'contract' | 'others';
  managerId?: string;
  phone?: string;
  department?: string;
  joiningDate?: string;
  emailSettings?: EmailSmtpSettings;
  status: 'active' | 'inactive';
  createdAt: string;
}

export function AdminAgents() {
  const { isSuperAdmin, currentAgent } = useAgent();
  const { activeBrand } = useBrand();
  const toast = useToast();

  const [allAgents, setAllAgents] = useState<AgentRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<
    { id: string; adminId: string; brandId?: string; name: string; email: string }[]
  >([]);
  const scopedBrandId = activeBrand?.id || currentAgent?.brandId || '';
  const scopedBrandName = activeBrand?.name || currentAgent?.brandName || '';

  const agents = useMemo(() => {
    if (!scopedBrandId) return [];
    return allAgents.filter((a) => a.brandId === scopedBrandId);
  }, [allAgents, scopedBrandId]);

  const brandAdminUsers = useMemo(() => {
    if (!scopedBrandId) return [];
    return adminUsers.filter((au) => au.brandId === scopedBrandId);
  }, [adminUsers, scopedBrandId]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgentRecord | null>(null);

  const [maxAgents, setMaxAgents] = useState<number>(100);
  const [agentLimitEnabled, setAgentLimitEnabled] = useState<boolean>(true);

  const [formData, setFormData] = useState({
    agentId: '',
    name: '',
    email: '',
    role: 'agent' as 'admin' | 'manager' | 'agent',
    employmentType: 'aghaniya' as 'aghaniya' | 'contract' | 'others',
    managerId: '',
    phone: '',
    department: '',
    joiningDate: new Date().toISOString().split('T')[0],
    status: 'active' as 'active' | 'inactive',
  });
  const [smtpForm, setSmtpForm] = useState<EmailSmtpSettings>({
    ...DEFAULT_EMAIL_SMTP_SETTINGS,
  });
  const [loadingBrandSmtp, setLoadingBrandSmtp] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const loadAgents = useCallback(async () => {
    setLoading(true);
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    try {
      const snapshot = await get(ref(db, 'agents'));
      const agentsList: AgentRecord[] = [];
      snapshot.forEach((childSnap) => {
        agentsList.push({ id: childSnap.key!, ...(childSnap.val() as Omit<AgentRecord, 'id'>) });
      });
      agentsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setAllAgents(agentsList);
    } catch (error) {
      console.error('Error loading agents:', error);
      toast.error('Failed to load agents');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadAdminUsers = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) return;

    try {
      const snapshot = await get(ref(db, 'adminUsers'));
      const list: { id: string; adminId: string; brandId?: string; name: string; email: string }[] = [];
      snapshot.forEach((childSnap) => {
        const data = childSnap.val() as {
          status?: string;
          adminId?: string;
          brandId?: string;
          name?: string;
          email?: string;
        };
        if (data.status === 'active') {
          list.push({
            id: childSnap.key!,
            adminId: data.adminId || '',
            brandId: data.brandId,
            name: data.name || '',
            email: data.email || '',
          });
        }
      });
      setAdminUsers(list);
    } catch (error) {
      console.error('Error loading admin users:', error);
    }
  }, []);

  const loadSystemSettings = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) return;
    try {
      if (scopedBrandId) {
        const brandSnap = await get(child(ref(db), `brands/${scopedBrandId}/systemSettings`));
        if (brandSnap.exists()) {
          const data = brandSnap.val() as { maxAgents?: number; enableAgentLimit?: boolean };
          setMaxAgents(data.maxAgents ?? 100);
          setAgentLimitEnabled(data.enableAgentLimit !== false);
          return;
        }
      }
      const systemSnap = await get(child(ref(db), 'settings/system'));
      if (systemSnap.exists()) {
        const data = systemSnap.val() as { maxAgents?: number; enableAgentLimit?: boolean };
        setMaxAgents(data.maxAgents ?? 100);
        setAgentLimitEnabled(data.enableAgentLimit !== false);
      }
    } catch (error) {
      console.error('Error loading system settings:', error);
    }
  }, [scopedBrandId]);

  const generateNextAgentId = useCallback(
    async (employmentType: 'aghaniya' | 'contract' | 'others') => {
      if (!scopedBrandId) return;
      const db = getDatabaseInstance();
      if (!db) return;

      try {
        const brandAgents = allAgents.filter((a) => a.brandId === scopedBrandId);
        const existingIdSet = new Set(brandAgents.map((a) => a.agentId));
        const maxExisting = brandAgents.reduce((max, a) => {
          const match = a.agentId.match(/(\d+)$/);
          const num = match ? parseInt(match[1], 10) : 0;
          return Number.isNaN(num) ? max : Math.max(max, num);
        }, 0);

        const counterRef = child(ref(db), `brands/${scopedBrandId}/counters/agentCounter`);
        const counterSnap = await get(counterRef);
        let nextNumber = counterSnap.exists()
          ? Math.max(((counterSnap.val() as { lastNumber?: number }).lastNumber || 0) + 1, maxExisting + 1)
          : maxExisting + 1;

        const brandPrefix = getBrandIdPrefix(
          activeBrand || (scopedBrandName ? { name: scopedBrandName, code: scopedBrandName } : null)
        );
        const prefix =
          employmentType === 'contract'
            ? `${brandPrefix}-CT-`
            : employmentType === 'others'
              ? `${brandPrefix}-OT-`
              : `${brandPrefix}-`;
        let candidate = `${prefix}${String(nextNumber).padStart(3, '0')}`;
        while (existingIdSet.has(candidate)) {
          nextNumber++;
          candidate = `${prefix}${String(nextNumber).padStart(3, '0')}`;
        }

        setFormData((prev) => ({ ...prev, agentId: candidate }));
      } catch (error) {
        console.error('Error generating agent ID:', error);
      }
    },
    [activeBrand, allAgents, scopedBrandId, scopedBrandName]
  );

  useEffect(() => {
    void loadAgents();
    void loadAdminUsers();
    void loadSystemSettings();
  }, [loadAgents, loadAdminUsers, loadSystemSettings]);

  useEffect(() => {
    if (isDialogOpen && !editingAgent) {
      void generateNextAgentId(formData.employmentType);
    }
  }, [isDialogOpen, editingAgent, formData.employmentType, generateNextAgentId]);

  const resetForm = () => {
    setFormData({
      agentId: '',
      name: '',
      email: '',
      role: 'agent',
      employmentType: 'aghaniya',
      managerId: '',
      phone: '',
      department: '',
      joiningDate: new Date().toISOString().split('T')[0],
      status: 'active',
    });
    setSmtpForm({ ...DEFAULT_EMAIL_SMTP_SETTINGS });
    setFormErrors({});
    setEditingAgent(null);
  };

  const handlePrefillBrandSmtp = async () => {
    setLoadingBrandSmtp(true);
    try {
      const brandSmtp = await getEmailSmtpSettingsAsync(scopedBrandId || undefined);
      setSmtpForm((prev) => ({
        ...prev,
        enabled: true,
        smtpHost: brandSmtp.smtpHost || prev.smtpHost,
        smtpPort: brandSmtp.smtpPort || prev.smtpPort || '587',
        security: brandSmtp.security || prev.security,
        relayEndpointUrl: brandSmtp.relayEndpointUrl || prev.relayEndpointUrl,
        relaySecret: brandSmtp.relaySecret || prev.relaySecret,
        fromEmail: prev.fromEmail || formData.email || brandSmtp.fromEmail,
        fromName: prev.fromName || formData.name || brandSmtp.fromName,
      }));
      if (brandSmtp.smtpHost) {
        toast.success('Loaded brand SMTP server defaults');
      } else {
        toast.info('No brand SMTP server found; enter agent SMTP host and credentials manually.');
      }
    } finally {
      setLoadingBrandSmtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!formData.agentId.trim()) errs.agentId = 'Agent ID is required';
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (!formData.email.trim()) errs.email = 'Email is required';
    if (formData.role !== 'admin' && !formData.managerId) {
      errs.managerId = 'Manager assignment is mandatory';
    }
    if (!editingAgent && agents.some((a) => a.agentId === formData.agentId)) {
      errs.agentId = 'Agent ID already exists';
    }
    if (smtpForm.enabled) {
      if (!smtpForm.smtpHost.trim()) errs.smtpHost = 'SMTP host is required when Agent SMTP is enabled';
      if (!smtpForm.smtpPort.trim()) errs.smtpPort = 'SMTP port is required';
      if (!smtpForm.fromEmail.trim() && !formData.email.trim()) {
        errs.fromEmail = 'From email is required when Agent SMTP is enabled';
      }
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (!editingAgent && agentLimitEnabled && !isSuperAdmin && agents.length >= maxAgents) {
      toast.error('Agent limit reached', `Maximum limit of ${maxAgents} agents reached. Contact a SuperAdmin.`);
      return;
    }

    const db = getDatabaseInstance();
    if (!db) return;

    const effectiveBrandId = editingAgent?.brandId || scopedBrandId;
    const effectiveBrandName = editingAgent?.brandName || scopedBrandName;

    setSaving(true);
    try {
      const normalizedSmtp: EmailSmtpSettings = {
        ...DEFAULT_EMAIL_SMTP_SETTINGS,
        ...smtpForm,
        fromEmail: smtpForm.fromEmail.trim() || formData.email.trim(),
        fromName: smtpForm.fromName.trim() || formData.name.trim(),
        updatedAt: new Date().toISOString(),
        updatedBy: currentAgent?.email || 'Admin',
      };

      const agentData = {
        ...formData,
        brandId: effectiveBrandId,
        brandName: effectiveBrandName,
        managerId: formData.managerId || null,
        emailSettings: normalizedSmtp,
        createdAt: editingAgent?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (editingAgent) {
        await update(ref(db, `agents/${editingAgent.id}`), agentData);
        toast.success('Agent updated');
      } else {
        const newAgentRef = push(ref(db, 'agents'));
        await set(newAgentRef, { ...agentData, createdAt: new Date().toISOString() });

        const counterRef = child(ref(db), `brands/${effectiveBrandId}/counters/agentCounter`);
        const counterSnap = await get(counterRef);
        const currentNumber = counterSnap.exists()
          ? (counterSnap.val() as { lastNumber?: number }).lastNumber || 0
          : 0;
        const match = formData.agentId.match(/(\d+)$/);
        const assignedNum = match ? parseInt(match[1], 10) : currentNumber + 1;
        await update(counterRef, { lastNumber: Math.max(currentNumber + 1, assignedNum) });
        toast.success('Agent added');
      }

      setIsDialogOpen(false);
      resetForm();
      void loadAgents();
    } catch (error) {
      console.error('Error saving agent:', error);
      toast.error('Failed to save agent');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (agent: AgentRecord) => {
    setEditingAgent(agent);
    setFormData({
      agentId: agent.agentId,
      name: agent.name,
      email: agent.email,
      role: agent.role,
      employmentType: agent.employmentType || 'aghaniya',
      managerId: agent.managerId || '',
      phone: agent.phone || '',
      department: agent.department || '',
      joiningDate: agent.joiningDate || new Date().toISOString().split('T')[0],
      status: agent.status,
    });
    setSmtpForm({
      ...DEFAULT_EMAIL_SMTP_SETTINGS,
      ...(agent.emailSettings || {}),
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
      await remove(ref(db, `agents/${deleteTarget.id}`));
      toast.success('Agent deleted');
      setDeleteTarget(null);
      void loadAgents();
    } catch (error) {
      console.error('Error deleting agent:', error);
      toast.error('Failed to delete agent');
    } finally {
      setSaving(false);
    }
  };

  const getManagerName = useCallback(
    (managerId?: string) => {
      if (!managerId) return 'N/A';
      const fromAgents = agents.find((a) => a.id === managerId);
      if (fromAgents) return `${fromAgents.name} (${fromAgents.agentId})`;
      const fromAdmins = brandAdminUsers.find((a) => a.id === managerId);
      if (fromAdmins) return `${fromAdmins.name} (${fromAdmins.adminId})`;
      return 'Not Assigned';
    },
    [agents, brandAdminUsers]
  );

  const potentialManagers = useMemo(
    () =>
      [
        ...agents.map((a) => ({ id: a.id, name: a.name, identifier: a.agentId, type: 'Agent' })),
        ...brandAdminUsers.map((au) => ({ id: au.id, name: au.name, identifier: au.adminId, type: 'Admin' })),
      ].filter((m) => m.id !== editingAgent?.id),
    [agents, brandAdminUsers, editingAgent?.id]
  );

  const limitReached = agentLimitEnabled && agents.length >= maxAgents;

  if (!scopedBrandId) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState
            title="Brand Assignment Required"
            description="Agent Management is strictly brand-specific. Ask your System SuperAdmin to assign your Admin User account to a brand."
          />
        </PageContainer>
      </AdminLayout>
    );
  }

  const columns: ColumnDef<AgentRecord>[] = [
    {
      id: 'agentId',
      header: 'Agent ID',
      sortable: true,
      accessor: (a) => a.agentId,
      cell: (agent) => <span className="font-medium text-foreground">{agent.agentId}</span>,
    },
    {
      id: 'name',
      header: 'Agent',
      sortable: true,
      accessor: (a) => a.name,
      cell: (agent) => (
        <div>
          <div className="flex items-center gap-1.5">
            <p className="font-medium text-foreground">{agent.name}</p>
            {agent.emailSettings?.enabled && agent.emailSettings.smtpHost && (
              <Badge variant="success" className="text-[10px]">
                <Mail className="h-2.5 w-2.5 mr-0.5" />
                SMTP
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{agent.email}</p>
        </div>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      sortable: true,
      accessor: (a) => a.role,
      cell: (agent) => (
        <Badge
          variant={agent.role === 'admin' ? 'destructive' : agent.role === 'manager' ? 'purple' : 'info'}
          className="capitalize"
        >
          {agent.role}
        </Badge>
      ),
    },
    {
      id: 'manager',
      header: 'Manager',
      hideable: true,
      cell: (agent) => <span className="text-muted-foreground">{getManagerName(agent.managerId)}</span>,
    },
    {
      id: 'department',
      header: 'Department',
      hideable: true,
      cell: (agent) => <span className="text-muted-foreground">{agent.department || '-'}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      accessor: (a) => a.status,
      cell: (agent) => <StatusBadge status={agent.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (agent) => (
        <div className="flex justify-end gap-1">
          <IconButton aria-label={`Edit ${agent.name}`} size="sm" onClick={() => handleEdit(agent)}>
            <Pencil className="h-4 w-4" />
          </IconButton>
          <IconButton
            aria-label={`Delete ${agent.name}`}
            size="sm"
            className="text-destructive hover:bg-destructive/10"
            onClick={() => setDeleteTarget(agent)}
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
          title="Agent Management"
          subtitle={`Manage DSA agents, employment categories, and reporting managers for ${scopedBrandName || 'your brand'}.`}
          breadcrumbs={[{ label: 'Organization' }, { label: 'Agents' }]}
          primaryAction={
            <Button
              size="sm"
              disabled={limitReached && !isSuperAdmin}
              onClick={() => {
                resetForm();
                setIsDialogOpen(true);
              }}
            >
              <UserPlus className="h-4 w-4" />
              {limitReached && !isSuperAdmin ? `Limit Reached (${maxAgents})` : 'Add Agent'}
            </Button>
          }
        />

        {agentLimitEnabled && (
          <Card className={limitReached ? 'border-warning/40 bg-warning-subtle/30' : undefined}>
            <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {limitReached && <AlertCircle className="h-4 w-4 text-warning" />}
                  <span>
                    Agent Capacity: <strong className="tabular-nums">{agents.length} / {maxAgents}</strong>
                  </span>
                  {isSuperAdmin && limitReached && <Badge variant="purple">SuperAdmin Override</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {limitReached
                    ? isSuperAdmin
                      ? 'Limit reached. You can still add agents with SuperAdmin privilege.'
                      : 'Contact a SuperAdmin to increase the agent limit in System Settings.'
                    : `${maxAgents - agents.length} agent slots remaining`}
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Progress
                  value={agents.length}
                  max={maxAgents}
                  indicatorClassName={
                    agents.length / maxAgents >= 0.9
                      ? 'bg-destructive'
                      : agents.length / maxAgents >= 0.7
                        ? 'bg-warning'
                        : 'bg-primary'
                  }
                />
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard title="Total Agents" value={agents.length} loading={loading} tone="primary" icon={<Users className="h-4 w-4" />} />
          <MetricCard
            title="Managers"
            value={agents.filter((a) => a.role === 'manager').length}
            loading={loading}
            tone="info"
            icon={<Briefcase className="h-4 w-4" />}
          />
          <MetricCard
            title="Field Agents"
            value={agents.filter((a) => a.role === 'agent').length}
            loading={loading}
            tone="warning"
            icon={<Users className="h-4 w-4" />}
          />
          <MetricCard
            title="Active"
            value={agents.filter((a) => a.status === 'active').length}
            loading={loading}
            tone="success"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
        </div>

        <DataTable
          data={agents}
          columns={columns}
          getRowId={(a) => a.id}
          loading={loading}
          enableColumnVisibility
          emptyTitle="No agents found"
          emptyDescription="Add your first DSA agent to configure team reporting."
          mobileCardRenderer={(agent) => (
            <Card>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{agent.name}</p>
                    <p className="text-xs text-muted-foreground">{agent.agentId} • {agent.email}</p>
                  </div>
                  <StatusBadge status={agent.status} />
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs text-muted-foreground">
                  <span className="capitalize">{agent.role} • {getManagerName(agent.managerId)}</span>
                  <div className="flex gap-1">
                    <IconButton aria-label="Edit agent" size="sm" onClick={() => handleEdit(agent)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      aria-label="Delete agent"
                      size="sm"
                      className="text-destructive"
                      onClick={() => setDeleteTarget(agent)}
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
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" preventDismiss={saving}>
            <DialogHeader>
              <DialogTitle>{editingAgent ? 'Edit Agent' : 'Add New Agent'}</DialogTitle>
              <DialogDescription>
                {editingAgent
                  ? `Update agent details and reporting manager for ${scopedBrandName || 'this brand'}.`
                  : `Create a new agent or manager profile under ${scopedBrandName || 'this brand'}.`}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              <FormSection title="Agent Information">
                <FormField
                  label="Agent ID"
                  htmlFor="agent-id"
                  required
                  error={formErrors.agentId}
                  description={`Auto-generated per brand & employment type (${getBrandIdPrefix(activeBrand || (scopedBrandName ? { name: scopedBrandName, code: scopedBrandName } : null))}-001...)`}
                >
                  <Input id="agent-id" value={formData.agentId} readOnly className="bg-muted font-mono" />
                </FormField>
                <FormField label="Full Name" htmlFor="agent-name" required error={formErrors.name}>
                  <Input
                    id="agent-name"
                    value={formData.name}
                    error={Boolean(formErrors.name)}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="John Doe"
                  />
                </FormField>
                <FormField label="Email" htmlFor="agent-email" required error={formErrors.email}>
                  <Input
                    id="agent-email"
                    type="email"
                    value={formData.email}
                    error={Boolean(formErrors.email)}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="john@example.com"
                  />
                </FormField>
                <FormField
                  label="Employment Type"
                  htmlFor="agent-emp-type"
                  required
                  description={(() => {
                    const prefix = getBrandIdPrefix(
                      activeBrand || (scopedBrandName ? { name: scopedBrandName, code: scopedBrandName } : null)
                    );
                    if (formData.employmentType === 'contract') return `ID format: ${prefix}-CT-XXX`;
                    if (formData.employmentType === 'others') return `ID format: ${prefix}-OT-XXX`;
                    return `ID format: ${prefix}-XXX`;
                  })()}
                >
                  <NativeSelect
                    id="agent-emp-type"
                    disabled={!!editingAgent}
                    value={formData.employmentType}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        employmentType: e.target.value as 'aghaniya' | 'contract' | 'others',
                      })
                    }
                  >
                    <option value="aghaniya">
                      {scopedBrandName ? `${scopedBrandName} (Full-Time)` : 'Full-Time / Permanent'}
                    </option>
                    <option value="contract">Contract</option>
                    <option value="others">Others</option>
                  </NativeSelect>
                </FormField>
                <FormField label="Phone" htmlFor="agent-phone">
                  <Input
                    id="agent-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 9876543210"
                  />
                </FormField>
                <FormField label="Manager" htmlFor="agent-manager" required error={formErrors.managerId}>
                  <NativeSelect
                    id="agent-manager"
                    value={formData.managerId}
                    error={Boolean(formErrors.managerId)}
                    onChange={(e) => setFormData({ ...formData, managerId: e.target.value })}
                  >
                    <option value="">Select Manager</option>
                    {potentialManagers.map((manager) => (
                      <option key={manager.id} value={manager.id}>
                        {manager.name} ({manager.identifier}) - {manager.type}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Department" htmlFor="agent-dept">
                  <Input
                    id="agent-dept"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  />
                </FormField>
                <FormField label="Joining Date" htmlFor="agent-joining">
                  <DateField
                    id="agent-joining"
                    value={formData.joiningDate}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                  />
                </FormField>
                <FormField label="Status" htmlFor="agent-status">
                  <NativeSelect
                    id="agent-status"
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

              <FormSection
                title="Agent Email SMTP Configuration"
                description="Configure dedicated SMTP credentials for this agent to send emails directly to leads (overrides brand default when enabled)."
              >
                <div className="sm:col-span-2 flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="agent-smtp-enabled">Enable Dedicated Agent SMTP</Label>
                    <p className="text-xs text-muted-foreground">
                      When disabled, the agent uses the Brand Admin SMTP configuration if enabled.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={loadingBrandSmtp}
                      onClick={() => void handlePrefillBrandSmtp()}
                    >
                      Copy Brand SMTP Host
                    </Button>
                    <Switch
                      id="agent-smtp-enabled"
                      checked={smtpForm.enabled}
                      onCheckedChange={(checked) =>
                        setSmtpForm((prev) => ({
                          ...prev,
                          enabled: checked,
                          fromEmail: prev.fromEmail || formData.email,
                          fromName: prev.fromName || formData.name,
                        }))
                      }
                    />
                  </div>
                </div>

                {smtpForm.enabled && (
                  <>
                    <FormField
                      label="SMTP Host"
                      htmlFor="agent-smtp-host"
                      required
                      error={formErrors.smtpHost}
                    >
                      <Input
                        id="agent-smtp-host"
                        value={smtpForm.smtpHost}
                        error={Boolean(formErrors.smtpHost)}
                        onChange={(e) => {
                          setSmtpForm((prev) => ({ ...prev, smtpHost: e.target.value }));
                          if (formErrors.smtpHost) setFormErrors((p) => ({ ...p, smtpHost: '' }));
                        }}
                        placeholder="smtp.gmail.com"
                      />
                    </FormField>
                    <FormField
                      label="SMTP Port"
                      htmlFor="agent-smtp-port"
                      required
                      error={formErrors.smtpPort}
                    >
                      <Input
                        id="agent-smtp-port"
                        value={smtpForm.smtpPort}
                        error={Boolean(formErrors.smtpPort)}
                        onChange={(e) => {
                          setSmtpForm((prev) => ({ ...prev, smtpPort: e.target.value }));
                          if (formErrors.smtpPort) setFormErrors((p) => ({ ...p, smtpPort: '' }));
                        }}
                        placeholder="587"
                      />
                    </FormField>
                    <FormField label="Security / Encryption" htmlFor="agent-smtp-security">
                      <NativeSelect
                        id="agent-smtp-security"
                        value={smtpForm.security}
                        onChange={(e) =>
                          setSmtpForm((prev) => ({
                            ...prev,
                            security: e.target.value as SmtpSecurityMode,
                          }))
                        }
                      >
                        <option value="tls">STARTTLS (587)</option>
                        <option value="ssl">SSL / TLS (465)</option>
                        <option value="none">None (25)</option>
                      </NativeSelect>
                    </FormField>
                    <FormField label="SMTP Username" htmlFor="agent-smtp-user">
                      <Input
                        id="agent-smtp-user"
                        value={smtpForm.smtpUser}
                        onChange={(e) => setSmtpForm((prev) => ({ ...prev, smtpUser: e.target.value }))}
                        placeholder={formData.email || 'agent@company.com'}
                      />
                    </FormField>
                    <FormField label="SMTP Password" htmlFor="agent-smtp-password">
                      <Input
                        id="agent-smtp-password"
                        type="password"
                        value={smtpForm.smtpPassword}
                        onChange={(e) =>
                          setSmtpForm((prev) => ({ ...prev, smtpPassword: e.target.value }))
                        }
                        placeholder="App password or SMTP secret"
                      />
                    </FormField>
                    <FormField
                      label="From Email"
                      htmlFor="agent-smtp-from-email"
                      required
                      error={formErrors.fromEmail}
                    >
                      <Input
                        id="agent-smtp-from-email"
                        type="email"
                        value={smtpForm.fromEmail}
                        error={Boolean(formErrors.fromEmail)}
                        onChange={(e) => {
                          setSmtpForm((prev) => ({ ...prev, fromEmail: e.target.value }));
                          if (formErrors.fromEmail) setFormErrors((p) => ({ ...p, fromEmail: '' }));
                        }}
                        placeholder={formData.email || 'agent@company.com'}
                      />
                    </FormField>
                    <FormField label="From Display Name" htmlFor="agent-smtp-from-name">
                      <Input
                        id="agent-smtp-from-name"
                        value={smtpForm.fromName}
                        onChange={(e) =>
                          setSmtpForm((prev) => ({ ...prev, fromName: e.target.value }))
                        }
                        placeholder={formData.name || 'Agent Name'}
                      />
                    </FormField>
                    <FormField label="HTTPS SMTP Relay URL (Optional)" htmlFor="agent-smtp-relay">
                      <Input
                        id="agent-smtp-relay"
                        type="url"
                        value={smtpForm.relayEndpointUrl || ''}
                        onChange={(e) =>
                          setSmtpForm((prev) => ({ ...prev, relayEndpointUrl: e.target.value }))
                        }
                        placeholder="https://api.yourdomain.com/mailer/send"
                      />
                    </FormField>
                  </>
                )}
              </FormSection>

              <FormActions>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  {editingAgent ? 'Update Agent' : 'Add Agent'}
                </Button>
              </FormActions>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmationDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Delete Agent"
          description={`Are you sure you want to delete agent ${deleteTarget?.agentId || ''}?`}
          confirmLabel="Delete"
          variant="destructive"
          loading={saving}
          onConfirm={confirmDelete}
        />
      </PageContainer>
    </AdminLayout>
  );
}
