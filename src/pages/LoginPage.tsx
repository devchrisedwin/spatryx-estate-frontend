import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import { Alert } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { ApiError, errorMessage } from '../lib/api';
import { savePendingVerificationEmail } from '../lib/pendingVerification';

interface LoginState {
  from?: string;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as LoginState | null)?.from ?? '/services';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      navigate(from, { replace: true });
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.code === 'EMAIL_NOT_VERIFIED') {
        const details = requestError.details as { email?: string | null } | undefined;
        const email = details?.email ?? (identifier.includes('@') ? identifier.trim() : '');
        if (email) {
          savePendingVerificationEmail(email);
          navigate('/verify-otp', { state: { email, from }, replace: true });
          return;
        }
      }
      setError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-section">
      <div className="container auth-shell">
        <div className="auth-aside">
          <span className="eyebrow light">Welcome back</span>
          <h1>Your property plans are one sign-in away.</h1>
          <p>Track service requests, pick up where you left off, and keep every report in one place.</p>
          <ul className="auth-points">
            <li>Secure access to your service requests</li>
            <li>Faster booking with saved contact details</li>
            <li>Protected payment history</li>
          </ul>
        </div>
        <div className="auth-card">
          <span className="eyebrow">Sign in</span>
          <h2>Access your Spatryx account</h2>
          <p className="muted">Use the email address or phone number on your account.</p>

          {error ? <Alert>{error}</Alert> : null}

          <form onSubmit={submit} className="auth-form">
            <label className="field">
              <span>
                <Mail size={16} aria-hidden="true" />
                Email or phone
              </span>
              <input
                autoComplete="username"
                required
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder="you@example.com or +234..."
              />
            </label>
            <label className="field">
              <span>
                <LockKeyhole size={16} aria-hidden="true" />
                Password
              </span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your password"
              />
            </label>
            <button className="button primary full" type="submit" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting ? <ArrowRight size={17} aria-hidden="true" /> : null}
            </button>
          </form>

          <p className="auth-switch">
            New to Spatryx? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
