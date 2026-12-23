import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { initials } from '../lib/format';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/services', label: 'Property services' },
  { to: '/help', label: 'Help center' },
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  return null;
}

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    setAccountOpen(false);
    navigate('/');
  };

  const displayName = user?.fullName || user?.displayName || user?.firstName || user?.email || 'Account';

  return (
    <>
      <ScrollToTop />
      <header className="site-header">
        <div className="container header-inner">
          <Link className="brand" to="/">
            <img src="/spatryx-icon.png" alt="" />
            <span>
              <strong>Spatryx</strong>
              <small>Homes & property services</small>
            </span>
          </Link>

          <nav className={`main-nav ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) => (isActive ? 'active' : undefined)}
              >
                {link.label}
              </NavLink>
            ))}
            {user ? <NavLink to="/account/requests">My requests</NavLink> : null}
            <div className="mobile-actions">
              {user ? (
                <>
                  <Link className="button secondary" to="/account/requests">
                    My requests
                  </Link>
                  <button className="button ghost" type="button" onClick={handleLogout}>
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link className="button secondary" to="/login">
                    Sign in
                  </Link>
                  <Link className="button primary" to="/register">
                    Create account
                  </Link>
                </>
              )}
            </div>
          </nav>

          <div className="header-actions">
            {user ? (
              <div className="account-menu">
                <button
                  className="account-trigger"
                  type="button"
                  aria-expanded={accountOpen}
                  onClick={() => setAccountOpen((open) => !open)}
                >
                  <span className="avatar">{initials(displayName)}</span>
                  <span className="account-name">{displayName}</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {accountOpen ? (
                  <div className="account-dropdown">
                    <div className="account-summary">
                      <strong>{displayName}</strong>
                      <span>{user.email ?? user.phone}</span>
                    </div>
                    <Link to="/account/requests">
                      <UserRound size={16} aria-hidden="true" />
                      My service requests
                    </Link>
                    <button type="button" onClick={handleLogout}>
                      <LogOut size={16} aria-hidden="true" />
                      Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <Link className="header-link" to="/login">
                  Sign in
                </Link>
                <Link className="button primary small" to="/register">
                  Get started
                </Link>
              </>
            )}
            <button
              className="menu-toggle"
              type="button"
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      <main className="site-main">{children}</main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Link className="brand inverse" to="/">
              <img src="/spatryx-icon.png" alt="" />
              <span>
                <strong>Spatryx</strong>
                <small>Homes & property services</small>
              </span>
            </Link>
            <p>
              Find a place. Protect your investment. Spatryx brings verified property services and trusted
              professionals into one simple experience.
            </p>
            <a href="mailto:support@spatryx.com">support@spatryx.com</a>
          </div>
          <div>
            <h3>Explore</h3>
            <Link to="/">Home</Link>
            <Link to="/services">Property services</Link>
            <Link to="/help">Help center</Link>
          </div>
          <div>
            <h3>Account</h3>
            <Link to="/login">Sign in</Link>
            <Link to="/register">Create account</Link>
            <Link to="/account/requests">My requests</Link>
          </div>
          <div>
            <h3>Legal</h3>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of service</Link>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} Spatryx. All rights reserved.</span>
          <span>Built for confident property decisions.</span>
        </div>
      </footer>
    </>
  );
}
