import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ErrorBoundary, LoadingState } from '@/components/shared';
import { ToastProvider } from '@/components/ui';
import { AgentProvider } from '@/contexts/AgentContext';
import { ConfigProvider } from '@/contexts/ConfigContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { useAgent } from '@/hooks/useAgent';

const AdminLogin = lazy(() => import('@/pages/AdminLogin').then((m) => ({ default: m.AdminLogin })));
const AdminDashboard = lazy(() => import('@/pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AgentDashboard = lazy(() => import('@/pages/AgentDashboard').then((m) => ({ default: m.AgentDashboard })));
const AdminWebsiteLeads = lazy(() => import('@/pages/AdminWebsiteLeads').then((m) => ({ default: m.AdminWebsiteLeads })));
const AdminManualLeads = lazy(() => import('@/pages/AdminManualLeads').then((m) => ({ default: m.AdminManualLeads })));
const AdminContacts = lazy(() => import('@/pages/AdminContacts').then((m) => ({ default: m.AdminContacts })));
const AdminCareers = lazy(() => import('@/pages/AdminCareers').then((m) => ({ default: m.AdminCareers })));
const AdminSettings = lazy(() => import('@/pages/AdminSettings').then((m) => ({ default: m.AdminSettings })));
const AdminUsers = lazy(() => import('@/pages/AdminUsers').then((m) => ({ default: m.AdminUsers })));
const AdminExportLeads = lazy(() => import('@/pages/AdminExportLeads').then((m) => ({ default: m.AdminExportLeads })));
const AdminImportLeads = lazy(() => import('@/pages/AdminImportLeads').then((m) => ({ default: m.AdminImportLeads })));
const AdminSuperAdminSettings = lazy(() => import('@/pages/AdminSuperAdminSettings').then((m) => ({ default: m.AdminSuperAdminSettings })));
const AdminAgents = lazy(() => import('@/pages/AdminAgents').then((m) => ({ default: m.AdminAgents })));
const AdminBranches = lazy(() => import('@/pages/AdminBranches').then((m) => ({ default: m.AdminBranches })));
const AdminStats = lazy(() => import('@/pages/AdminStats').then((m) => ({ default: m.AdminStats })));
const AdminLoans = lazy(() => import('@/pages/AdminLoans').then((m) => ({ default: m.AdminLoans })));
const AgentSelfLeads = lazy(() => import('@/pages/AgentSelfLeads').then((m) => ({ default: m.AgentSelfLeads })));
const AgentContactManager = lazy(() => import('@/pages/AgentContactManager').then((m) => ({ default: m.AgentContactManager })));
const AgentUserProfile = lazy(() => import('@/pages/AgentUserProfile').then((m) => ({ default: m.AgentUserProfile })));
const ManagerTeamDashboard = lazy(() => import('@/pages/ManagerTeamDashboard').then((m) => ({ default: m.ManagerTeamDashboard })));
const AdminPerformanceDashboard = lazy(() => import('@/pages/AdminPerformanceDashboard').then((m) => ({ default: m.AdminPerformanceDashboard })));
const AdminAgentPerformanceDetail = lazy(() => import('@/pages/AdminAgentPerformanceDetail').then((m) => ({ default: m.AdminAgentPerformanceDetail })));

const DashboardHome = () => {
  const { currentAgent, loading } = useAgent();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingState message="Loading dashboard..." />
      </div>
    );
  }

  if (!currentAgent || currentAgent.role === 'admin') {
    return <AdminDashboard />;
  }

  return <AgentDashboard />;
};

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <ConfigProvider>
            <AgentProvider>
              <BrowserRouter>
                <Suspense
                  fallback={
                    <div className="min-h-screen flex items-center justify-center bg-background">
                      <LoadingState message="Loading workspace..." />
                    </div>
                  }
                >
                  <Routes>
                    <Route path="/" element={<Navigate to="/login" replace />} />
                    <Route path="/login" element={<AdminLogin />} />

                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute requiredModule="dashboard">
                          <DashboardHome />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="/leads/website" element={<ProtectedRoute requiredModule="leads_website"><AdminWebsiteLeads /></ProtectedRoute>} />
                    <Route path="/leads/manual" element={<ProtectedRoute requiredModule="leads_manual"><AdminManualLeads /></ProtectedRoute>} />
                    <Route path="/leads/contacts" element={<ProtectedRoute requiredModule="leads_contacts"><AdminContacts /></ProtectedRoute>} />
                    <Route path="/leads/careers" element={<ProtectedRoute requiredModule="leads_careers"><AdminCareers /></ProtectedRoute>} />

                    <Route path="/settings" element={<ProtectedRoute requiredModule="users"><AdminSettings /></ProtectedRoute>} />
                    <Route path="/agents" element={<ProtectedRoute requiredModule="agents"><AdminAgents /></ProtectedRoute>} />
                    <Route path="/users" element={<ProtectedRoute requiredModule="users"><AdminUsers /></ProtectedRoute>} />
                    <Route path="/branches" element={<ProtectedRoute requiredModule="branches"><AdminBranches /></ProtectedRoute>} />
                    <Route path="/site-stats" element={<ProtectedRoute requiredModule="superadmin"><AdminStats /></ProtectedRoute>} />
                    <Route path="/loans" element={<ProtectedRoute requiredModule="superadmin"><AdminLoans /></ProtectedRoute>} />
                    <Route path="/superadmin" element={<ProtectedRoute requiredModule="superadmin"><AdminSuperAdminSettings /></ProtectedRoute>} />
                    <Route path="/export" element={<ProtectedRoute requiredModule={['leads_website', 'leads_manual']}><AdminExportLeads /></ProtectedRoute>} />
                    <Route path="/import" element={<ProtectedRoute requiredModule={['leads_website', 'leads_manual']}><AdminImportLeads /></ProtectedRoute>} />

                    {/* Agent-specific routes */}
                    <Route path="/my-leads" element={<ProtectedRoute requiredModule="my_leads"><AgentSelfLeads /></ProtectedRoute>} />
                    <Route path="/contact-manager" element={<ProtectedRoute requiredModule="dashboard"><AgentContactManager /></ProtectedRoute>} />
                    <Route path="/user-profile" element={<ProtectedRoute requiredModule="user_profile"><AgentUserProfile /></ProtectedRoute>} />

                    {/* Manager-specific routes */}
                    <Route path="/team-dashboard" element={<ProtectedRoute requiredModule="team_dashboard"><ManagerTeamDashboard /></ProtectedRoute>} />

                    {/* Admin-specific routes */}
                    <Route path="/performance-dashboard" element={<ProtectedRoute requiredModule="performance"><AdminPerformanceDashboard /></ProtectedRoute>} />
                    <Route path="/performance-dashboard/:agentId" element={<ProtectedRoute requiredModule="performance"><AdminAgentPerformanceDetail /></ProtectedRoute>} />

                    <Route path="*" element={<Navigate to="/login" replace />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </AgentProvider>
          </ConfigProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
