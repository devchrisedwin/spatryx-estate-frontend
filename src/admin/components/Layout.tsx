import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarCheck,
  ChevronLeft,
  CreditCard,
  FileText,
  Handshake,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageErrorBoundary } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Users;
  roles?: string[];
}

const NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/monitoring', label: 'Monitoring', icon: Activity, roles: ['SUPER_ADMIN', 'OPERATIONS'] },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/verifications', label: 'Verifications', icon: ShieldCheck },
  { to: '/admin/listings', label: 'Listings', icon: Building2 },
  { to: '/admin/services', label: 'Services', icon: Wrench },
  { to: '/admin/deals', label: 'Deals', icon: Handshake },
  { to: '/admin/finance', label: 'Finance', icon: CreditCard },
  { to: '/admin/support', label: 'Support', icon: Headphones },
  { to: '/admin/content', label: 'Content', icon: FileText },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/reference', label: 'Reference data', icon: BarChart3 },
  { to: '/admin/staff', label: 'Staff & audit', icon: CalendarCheck },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function Layout() {
  const { admin, logout, hasRole } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV.filter((item) => !item.roles || hasRole(...item.roles));
  const current = [...visibleNav]
    .reverse()
    .find((item) =>
      item.to === '/admin'
        ? location.pathname === '/admin'
        : location.pathname.startsWith(item.to),
    );

  return (
    <div className={`shell ${collapsed ? 'shell-collapsed' : ''}`}>
      {mobileOpen ? <div className="mobile-scrim" onClick={() => setMobileOpen(false)} /> : null}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          {collapsed ? (
            <span className="brand-mark">
              <img src="/spatryx-icon.png" alt="Spatryx" />
            </span>
          ) : (
            <div className="brand-lockup">
              <img src="/spatryx-logo.png" alt="Spatryx" className="brand-logo" />
              <span>Admin console</span>
            </div>
          )}
        </div>
        <nav>
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/admin'}
                onClick={() => setMobileOpen(false)}
                title={item.label}
              >
                <Icon size={18} />
                {!collapsed ? <span>{item.label}</span> : null}
              </NavLink>
            );
          })}
        </nav>
        <button className="collapse-btn" onClick={() => setCollapsed((value) => !value)}>
          <ChevronLeft size={16} />
          {!collapsed ? 'Collapse' : null}
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setMobileOpen(true)}>
            <Menu size={20} />
          </button>
          <div>
            <span className="eyebrow">Admin /</span>
            <strong>{current?.label ?? 'Dashboard'}</strong>
          </div>
          <div className="topbar-right">
            <div className="profile">
              <div className="avatar">
                {(admin?.firstName?.[0] ?? admin?.email?.[0] ?? 'A').toUpperCase()}
              </div>
              <div>
                <strong>
                  {admin?.firstName || admin?.lastName
                    ? `${admin.firstName ?? ''} ${admin.lastName ?? ''}`.trim()
                    : admin?.email}
                </strong>
                <span>{admin?.role?.replace(/_/g, ' ')}</span>
              </div>
            </div>
            <button className="icon-btn" title="Sign out" onClick={() => void logout()}>
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main className="content">
          <PageErrorBoundary key={location.pathname}>
            <Outlet />
          </PageErrorBoundary>
        </main>
      </div>
    </div>
  );
}
