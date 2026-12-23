import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { UsersPage } from './pages/Users';
import { VerificationsPage } from './pages/Verifications';
import { ListingsPage } from './pages/Listings';
import { ServicesPage } from './pages/Services';
import { DealsPage } from './pages/Deals';
import { FinancePage } from './pages/Finance';
import { SupportPage } from './pages/Support';
import { ContentPage } from './pages/Content';
import { NotificationsPage } from './pages/Notifications';
import { ReferencePage } from './pages/Reference';
import { StaffPage } from './pages/Staff';
import { SettingsPage } from './pages/Settings';
import { MonitoringPage } from './pages/Monitoring';
import { ToastProvider } from './components/ui';
import './styles.css';

function LoadingScreen() {
  return (
    <div className="loading-grid">
      <span className="spinner dark large" />
      <p>Preparing your workspace...</p>
    </div>
  );
}

function RequireAuth({ children }: { children: JSX.Element }) {
  const { admin, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!admin) return <Navigate to="/admin/login" replace />;
  return children;
}

function RequireRole({ roles, children }: { roles: string[]; children: JSX.Element }) {
  const { hasRole, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!hasRole(...roles)) return <Navigate to="/admin" replace />;
  return children;
}

export function AdminApp() {
  const { admin, loading } = useAuth();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Spatryx Admin';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="admin-app">
      <ToastProvider>
        <Routes>
        <Route
          path="login"
          element={
            loading ? <LoadingScreen /> : admin ? <Navigate to="/admin" replace /> : <LoginPage />
          }
        />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route
            path="monitoring"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'OPERATIONS']}>
                <MonitoringPage />
              </RequireRole>
            }
          />
          <Route path="users" element={<UsersPage />} />
          <Route path="verifications" element={<VerificationsPage />} />
          <Route path="listings" element={<ListingsPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="deals" element={<DealsPage />} />
          <Route path="finance" element={<FinancePage />} />
          <Route path="support" element={<SupportPage />} />
          <Route path="content" element={<ContentPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="reference" element={<ReferencePage />} />
          <Route path="staff" element={<StaffPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to={admin ? '/admin' : '/admin/login'} replace />} />
        </Routes>
      </ToastProvider>
    </div>
  );
}
