import { useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  AccessDeniedState,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
} from '@/components/shared';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { useAgent } from '@/hooks/useAgent';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, get } from 'firebase/database';
import { Building, Mail, MessageCircle, Phone, Shield, User } from 'lucide-react';

interface ManagerRecord {
  id: string;
  name?: string;
  agentId?: string;
  email?: string;
  phone?: string;
  department?: string;
  role?: string;
}

export function AgentContactManager() {
  const { currentAgent, loading: agentLoading } = useAgent();
  const [manager, setManager] = useState<ManagerRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const loadManagerInfo = useCallback(async () => {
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
      const snapshot = await get(ref(db, `agents/${currentAgent.managerId}`));
      if (snapshot.exists()) {
        setManager({ id: snapshot.key!, ...(snapshot.val() as Omit<ManagerRecord, 'id'>) });
      }
    } catch (error) {
      console.error('Error loading manager:', error);
    } finally {
      setLoading(false);
    }
  }, [currentAgent?.managerId]);

  useEffect(() => {
    void loadManagerInfo();
  }, [loadManagerInfo]);

  const handleEmailManager = () => {
    if (manager?.email) {
      window.location.href = `mailto:${manager.email}?subject=Query from ${currentAgent?.name || ''} (${currentAgent?.agentId || ''})`;
    }
  };

  const handleCallManager = () => {
    if (manager?.phone) {
      window.location.href = `tel:${manager.phone}`;
    }
  };

  if (agentLoading || loading) {
    return (
      <AdminLayout>
        <PageContainer>
          <LoadingState message="Loading manager information..." />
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
          title="Contact Manager"
          subtitle="Direct contact information for your reporting manager."
          breadcrumbs={[{ label: 'Team' }, { label: 'Contact Manager' }]}
        />

        {!currentAgent.managerId || !manager ? (
          <EmptyState
            title="No Manager Assigned"
            description="You do not have a reporting manager assigned yet. Please contact the administrator."
            icon={<User className="h-5 w-5" />}
          />
        ) : (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Your Reporting Manager</CardTitle>
                <CardDescription>Reach out for lead escalations, guidance, or support</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <User className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Manager Name</p>
                      <p className="text-base font-semibold">{manager.name}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                      <Shield className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Manager ID</p>
                      <p className="text-base font-semibold">{manager.agentId || '-'}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-subtle text-success">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Email Address</p>
                      <p className="text-sm font-semibold break-all">{manager.email || '-'}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warning-subtle text-warning">
                      <Phone className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Phone Number</p>
                      <p className="text-sm font-semibold">{manager.phone || 'Not provided'}</p>
                    </div>
                  </div>

                  {manager.department && (
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                        <Building className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Department</p>
                        <p className="text-sm font-semibold">{manager.department}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info-subtle text-info">
                      <MessageCircle className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Role</p>
                      <p className="text-sm font-semibold capitalize">{manager.role || 'Manager'}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  {manager.email && (
                    <Button onClick={handleEmailManager}>
                      <Mail className="h-4 w-4" />
                      Send Email
                    </Button>
                  )}
                  {manager.phone && (
                    <Button variant="outline" onClick={handleCallManager}>
                      <Phone className="h-4 w-4" />
                      Call Manager
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-info-subtle/30 border-info/20">
              <CardHeader>
                <CardTitle>When to Contact Your Manager</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pl-5">
                  <li>Lead assignment clarifications and customer escalations</li>
                  <li>Loan eligibility, documentation, and process guidelines</li>
                  <li>Performance reviews and target alignment</li>
                  <li>Account permissions or portal access issues</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        )}
      </PageContainer>
    </AdminLayout>
  );
}
