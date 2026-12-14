import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAgent } from '@/hooks/useAgent';
import { LoadingState } from '@/components/shared';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredModule?: string | string[];
}

export function ProtectedRoute({ children, requiredModule }: ProtectedRouteProps) {
  const { currentAgent, isSuperAdmin, accessibleModules, loading } = useAgent();
  const location = useLocation();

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

  if (requiredModule) {
    const requiredList = Array.isArray(requiredModule) ? requiredModule : [requiredModule];
    const hasAccess =
      isSuperAdmin ||
      accessibleModules.includes('*') ||
      requiredList.some((mod) => accessibleModules.includes(mod));

    if (!hasAccess) {
      console.warn(`Access denied to module: ${requiredModule} for user: ${currentAgent?.email}`);
      const fallback = isSuperAdmin
        ? '/superadmin'
        : currentAgent?.role === 'agent' && !accessibleModules.includes('dashboard')
          ? '/my-leads'
          : '/dashboard';
      return <Navigate to={fallback} replace />;
    }
  }

  return <>{children}</>;
}
