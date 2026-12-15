import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAgent } from '@/hooks/useAgent';
import { ADMIN_MODULES } from '@/config/modules';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { AccessDeniedState, LoadingState, PageContainer } from '@/components/shared';
import { Button } from '@/components/ui';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredModule?: string | string[];
  disallowSuperAdmin?: boolean;
}

export function ProtectedRoute({
  children,
  requiredModule,
  disallowSuperAdmin = false,
}: ProtectedRouteProps) {
  const { currentAgent, isSuperAdmin, accessibleModules, loading } = useAgent();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingState message="Verifying access..." />
      </div>
    );
  }

  if (!currentAgent && !isSuperAdmin) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (disallowSuperAdmin && isSuperAdmin) {
    return (
      <AdminLayout>
        <PageContainer>
          <AccessDeniedState
            title="Brand Admin Permission Required"
            description="This module is restricted to Brand Administrators based on assigned permissions and is not applicable to System SuperAdmin accounts."
            action={
              <Button size="sm" onClick={() => navigate('/brands')}>
                Go to Brand Management
              </Button>
            }
          />
        </PageContainer>
      </AdminLayout>
    );
  }

  if (requiredModule) {
    const requiredList = Array.isArray(requiredModule) ? requiredModule : [requiredModule];
    const hasAccess =
      isSuperAdmin ||
      accessibleModules.includes('*') ||
      requiredList.some((mod) => accessibleModules.includes(mod));

    if (!hasAccess) {
      console.warn(`Access denied to module: ${requiredList.join(', ')} for user: ${currentAgent?.email}`);
      const firstPermittedPath = isSuperAdmin
        ? '/brands'
        : currentAgent?.role === 'agent' && !accessibleModules.includes('dashboard')
          ? '/my-leads'
          : ADMIN_MODULES.find((m) => m.id !== 'superadmin' && accessibleModules.includes(m.id))?.path;

      if (firstPermittedPath && firstPermittedPath !== location.pathname) {
        return <Navigate to={firstPermittedPath} replace />;
      }

      return (
        <AdminLayout>
          <PageContainer>
            <AccessDeniedState
              title="No Module Permissions Assigned"
              description="You do not currently have permission to access this module. Contact your SuperAdmin to assign module permissions."
            />
          </PageContainer>
        </AdminLayout>
      );
    }
  }

  return <>{children}</>;
}
