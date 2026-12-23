import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Home, ShieldCheck, UserRound } from 'lucide-react';
import { Alert } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import { savePendingVerificationEmail } from '../lib/pendingVerification';

interface RegisterState {
  from?: string;
}

export function RegisterPage() {
  const { registerStart } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as RegisterState | null)?.from;

  const [role, setRole] = useState<'buyer' | 'agent'>('buyer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerStart({
        role,
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      savePendingVerificationEmail(result.email);
      navigate('/verify-otp', {
        state: {
          email: result.email,
          debugCode: result.debugCode,
          ...(from ? { from } : {}),
        },
        replace: true,
      });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-section">
      <div className="container auth-shell">
        <div className="auth-aside">
          <span className="eyebrow light">Join Spatryx</span>
          <h1>One account for smarter property decisions.</h1>
          <p>
            Book trusted property services, pay securely, and keep every request and report in a
            single, simple account.
          </p>
          <ul className="auth-points">
            <li>Verified service partners</li>
            <li>Secure online checkout</li>
            <li>Clear progress updates</li>
          </ul>
        </div>
        <div className="auth-card">
          <span className="eyebrow">Create account</span>
          <h2>Get started with Spatryx</h2>
          <p className="muted">We will send a verification code to your email address.</p>

          {error ? <Alert>{error}</Alert> : null}

          <form onSubmit={submit} className="auth-form">
            <div className="role-picker" role="group" aria-label="Account type">
              <button
                type="button"
                className={role === 'buyer' ? 'role-option active' : 'role-option'}
                onClick={() => setRole('buyer')}
              >
                <Home size={19} aria-hidden="true" />
                <span>
                  <strong>I need property help</strong>
                  <small>Book services and track requests</small>
                </span>
              </button>
              <button
                type="button"
                className={role === 'agent' ? 'role-option active' : 'role-option'}
                onClick={() => setRole('agent')}
              >
                <UserRound size={19} aria-hidden="true" />
                <span>
                  <strong>I offer property services</strong>
                  <small>Join as an agent or provider</small>
                </span>
              </button>
            </div>

            <label className="field">
              <span>Full name</span>
              <input
                autoComplete="name"
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Your full name"
              />
            </label>

            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label className="field">
              <span>Phone number</span>
              <input
                type="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+2348012345678"
              />
              <small>Use international format, for example +2348012345678. Verification codes go to your email.</small>
            </label>

            <div className="field-row">
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                />
              </label>
              <label className="field">
                <span>Confirm password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Repeat password"
                />
              </label>
            </div>

            <button className="button primary full" type="submit" disabled={submitting}>
              {submitting ? 'Creating account...' : 'Create account'}
              {!submitting ? <ArrowRight size={17} aria-hidden="true" /> : null}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
          <p className="fine-print centered">
            <ShieldCheck size={14} aria-hidden="true" /> Your details are used only to operate and
            secure your account.
          </p>
        </div>
      </div>
    </section>
  );
}
