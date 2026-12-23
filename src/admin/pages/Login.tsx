import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errorMessage, request, type AdminProfile } from '../lib/api';
import { Button, Field, Input } from '../components/ui';

interface LoginResponse {
  requires2fa: boolean;
  challengeId: string;
  method: 'email' | 'totp';
  email: string;
  expiresAt: string;
}

interface VerifyResponse {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: string;
  admin: AdminProfile;
}

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [step, setStep] = useState<'credentials' | 'code'>('credentials');
  const [email, setEmail] = useState('officialedwinchris@gmail.com');
  const [password, setPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [code, setCode] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [method, setMethod] = useState<'email' | 'totp'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleCredentials(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await request<LoginResponse>({
        method: 'POST',
        url: '/auth/login',
        data: { email, password },
      });
      setChallengeId(result.data.challengeId);
      setMaskedEmail(result.data.email);
      setMethod(result.data.method);
      setStep('code');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await request<VerifyResponse>({
        method: 'POST',
        url: '/auth/verify-2fa',
        data: { challengeId, code },
      });
      login(result.data.accessToken, result.data.refreshToken, result.data.admin);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-shell">
      <div className="login-art">
        <div className="login-art-inner">
          <div className="login-logo-plate">
            <img src="/spatryx-logo.png" alt="Spatryx" className="login-logo" />
          </div>
          <h1>Run the Spatryx marketplace with confidence.</h1>
          <p>
            Moderate listings, verify agents, manage payments, and keep support moving — all from one
            secure operations console.
          </p>
          <div className="login-highlights">
            <span>Listing moderation</span>
            <span>Escrow & withdrawals</span>
            <span>Agent verification</span>
            <span>Support inbox</span>
          </div>
        </div>
      </div>

      <div className="login-panel">
        <div className="login-card">
          <div className="login-title">
            <img src="/spatryx-logo.png" alt="Spatryx" className="login-card-logo" />
            <span className="eyebrow">Spatryx Admin</span>
            <h2>{step === 'credentials' ? 'Sign in to your workspace' : 'Two-factor verification'}</h2>
            <p>
              {step === 'credentials'
                ? 'Use your staff email and password to continue.'
                : method === 'totp'
                  ? 'Enter the 6-digit code from your authenticator app.'
                  : `Enter the verification code we emailed to ${maskedEmail}.`}
            </p>
          </div>

          {error ? <div className="alert alert-error">{error}</div> : null}

          {step === 'credentials' ? (
            <form onSubmit={handleCredentials} className="stack">
              <Field label="Email address">
                <div className="input-with-icon">
                  <Mail size={16} />
                  <Input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="admin@spatryx.com"
                  />
                </div>
              </Field>
              <Field label="Password">
                <div className="input-with-icon">
                  <Lock size={16} />
                  <Input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                  />
                </div>
              </Field>
              <Button type="submit" loading={loading} className="btn-block">
                Continue <ArrowRight size={16} />
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="stack">
              <Field
                label="Verification code"
                hint={`Challenge expires at ${new Date(
                  new Date().getTime() + 5 * 60_000,
                ).toLocaleTimeString()}`}
              >
                <div className="input-with-icon">
                  <KeyRound size={16} />
                  <Input
                    inputMode="numeric"
                    required
                    autoFocus
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="code-input"
                  />
                </div>
              </Field>
              <Button type="submit" loading={loading} className="btn-block">
                Verify and sign in <ArrowRight size={16} />
              </Button>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setStep('credentials');
                  setCode('');
                  setError('');
                }}
              >
                Back to sign in
              </button>
            </form>
          )}

          <p className="login-footnote">
            Protected by admin-grade session security. All actions are recorded in the audit log.
          </p>
        </div>
      </div>
    </div>
  );
}
