import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  LoadingState,
  PageContainer,
  PageHeader,
  StatusBadge,
} from '@/components/shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, child, get, query, orderByChild, equalTo } from 'firebase/database';
import { Briefcase, Building, Calendar, Mail, Phone, Shield, User, Users } from 'lucide-react';

interface ManagerInfo {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  agentId?: string;
  role?: string;
}

export function AgentUserProfile() {
  const { currentAgent, loading: agentLoading } = useAgent();
  const [manager, setManager] = useState<ManagerInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadManagerInfo = async () => {
      if (!currentAgent?.managerId) {
        setLoading(false);
        return;
      }

      const db = getDatabaseInstance();
      if (!db) {
        setLoading(false);
        return;
      }

      try {
        const managerSnap = await get(child(ref(db), `agents/${currentAgent.managerId}`));
        if (managerSnap.exists()) {
          setManager({ id: managerSnap.key!, ...(managerSnap.val() as Omit<ManagerInfo, 'id'>) });
          return;
        }

        const agentsRef = ref(db, 'agents');
        const q = query(agentsRef, orderByChild('agentId'), equalTo(currentAgent.managerId));
        const snapshot = await get(q);
        if (snapshot.exists()) {
          let found: ManagerInfo | null = null;
          snapshot.forEach((childSnap) => {
            found = { id: childSnap.key!, ...(childSnap.val() as Omit<ManagerInfo, 'id'>) };
            return true;
          });
          if (found) {
            setManager(found);
            return;
          }
        }

        const adminSnap = await get(child(ref(db), `admins/${currentAgent.managerId}`));
        if (adminSnap.exists()) {
          setManager({
            id: adminSnap.key!,
            ...(adminSnap.val() as Omit<ManagerInfo, 'id'>),
            role: 'admin',
          });
        }
      } catch (error) {
        console.error('Error loading manager:', error);
      } finally {
        setLoading(false);
      }
    };

    void loadManagerInfo();
  }, [currentAgent]);

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (agentLoading || loading) {
    return (
      <AdminLayout>
        <PageContainer>
          <LoadingState message="Loading profile..." />
        </PageContainer>
      </AdminLayout>
    );
  }

  if (!currentAgent) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState
            title="Profile Not Found"
            description="Unable to load your profile. Please contact your administrator."
          />
        </PageContainer>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageContainer maxWidth="lg">
        <PageHeader
          title="User Profile"
          subtitle="Your personal details, role, and reporting hierarchy."
          breadcrumbs={[{ label: 'Account' }, { label: 'User Profile' }]}
          badge={<StatusBadge status={currentAgent.status} />}
        />

        <Card>
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>Personal and employment details</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Agent ID</p>
                  <p className="text-sm font-semibold">{currentAgent.agentId}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info-subtle text-info">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Full Name</p>
                  <p className="text-sm font-semibold">{currentAgent.name}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-subtle text-success">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Email Address</p>
                  <p className="text-sm font-semibold break-all">{currentAgent.email}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warning-subtle text-warning">
                  <Phone className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Phone Number</p>
                  <p className="text-sm font-semibold">{currentAgent.phone || 'Not provided'}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <Briefcase className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Role</p>
                  <p className="text-sm font-semibold capitalize">{currentAgent.role}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <Building className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Department</p>
                  <p className="text-sm font-semibold">{currentAgent.department || 'Not assigned'}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Onboarding Date</p>
                  <p className="text-sm font-semibold">{formatDate(currentAgent.joiningDate)}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Account Created</p>
                  <p className="text-sm font-semibold">{formatDate(currentAgent.createdAt)}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {currentAgent.managerId && (
          <Card>
            <CardHeader>
              <CardTitle>Reporting Manager</CardTitle>
              <CardDescription>Direct manager contact details</CardDescription>
            </CardHeader>
            <CardContent>
              {manager ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Users className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Manager Name</p>
                      <p className="text-sm font-semibold">{manager.name}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                      <Shield className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Manager ID</p>
                      <p className="text-sm font-semibold">{manager.agentId || manager.id}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-subtle text-success">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Manager Email</p>
                      <p className="text-sm font-semibold break-all">{manager.email}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warning-subtle text-warning">
                      <Phone className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Manager Phone</p>
                      <p className="text-sm font-semibold">{manager.phone || 'Not provided'}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Unable to load manager details (ID: {currentAgent.managerId}).
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </PageContainer>
    </AdminLayout>
  );
}
