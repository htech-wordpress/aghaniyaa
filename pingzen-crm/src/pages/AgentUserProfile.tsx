import { useEffect, useState } from 'react';
import { getAuth, type User as FirebaseAuthUser } from 'firebase/auth';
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
import { useConfig } from '@/hooks/useConfig';
import { onAuthChange } from '@/lib/firebase';
import { resolveManagerInfo, type ManagerInfo } from '@/lib/manager';
import { Briefcase, Building, Calendar, KeyRound, Layers, Mail, Phone, Shield, User, Users } from 'lucide-react';

export function AgentUserProfile() {
  const { currentAgent, isSuperAdmin, loading: agentLoading } = useAgent();
  const { companySettings } = useConfig();
  const [authUser, setAuthUser] = useState<FirebaseAuthUser | null>(() => getAuth()?.currentUser ?? null);
  const [manager, setManager] = useState<ManagerInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthChange((u) => {
      setAuthUser(u);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (agentLoading) return;

    const loadManagerInfo = async () => {
      if (!currentAgent?.managerId) {
        setManager(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const resolved = await resolveManagerInfo(currentAgent.managerId, currentAgent.brandId);
        setManager(resolved);
      } catch (error) {
        console.error('Error loading manager:', error);
        setManager(null);
      } finally {
        setLoading(false);
      }
    };

    void loadManagerInfo();
  }, [agentLoading, currentAgent]);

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

  if (!currentAgent && isSuperAdmin) {
    return (
      <AdminLayout>
        <PageContainer maxWidth="lg">
          <PageHeader
            title="User Profile"
            subtitle="System administrator account details and platform access."
            breadcrumbs={[{ label: 'Account' }, { label: 'User Profile' }]}
            badge={<StatusBadge status="active" />}
          />

          <Card>
            <CardHeader>
              <CardTitle>SuperAdmin Profile</CardTitle>
              <CardDescription>Authenticated platform administrator details</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Shield className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Role</p>
                    <p className="text-sm font-semibold">SuperAdmin</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info-subtle text-info">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Full Name</p>
                    <p className="text-sm font-semibold">
                      {authUser?.displayName || 'SuperAdmin'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-subtle text-success">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Email Address</p>
                    <p className="text-sm font-semibold break-all">
                      {authUser?.email || 'Not available'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    <Building className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Organization</p>
                    <p className="text-sm font-semibold">
                      {companySettings.companyName || 'Aghaniya'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Access Scope</p>
                    <p className="text-sm font-semibold">Platform & Multi-Brand Administration</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Account UID</p>
                    <p className="text-sm font-semibold font-mono break-all">
                      {authUser?.uid || 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Last Sign-In</p>
                    <p className="text-sm font-semibold">
                      {formatDate(authUser?.metadata?.lastSignInTime)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Account Created</p>
                    <p className="text-sm font-semibold">
                      {formatDate(authUser?.metadata?.creationTime)}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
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
                  <p className="text-xs text-muted-foreground">
                    {currentAgent.role === 'admin' ? 'Admin ID' : 'Agent ID'}
                  </p>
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

              {currentAgent.brandName && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Assigned Brand</p>
                    <p className="text-sm font-semibold">{currentAgent.brandName}</p>
                  </div>
                </div>
              )}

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
