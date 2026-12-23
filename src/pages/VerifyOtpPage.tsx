import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, MessageSquareText } from 'lucide-react';
import { Alert } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { ApiError, errorMessage } from '../lib/api';
import {
  clearPendingVerificationEmail,
  getPendingVerificationEmail,
  savePendingVerificationEmail,
} from '../lib/pendingVerification';

interface VerifyState {
  email?: string;
  debugCode?: string;
  from?: string;
}

function formatWait(seconds: number): string {
  if (seconds >= 60) {
    const minutes = Math.ceil(seconds / 60);
    return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  }
  return `${seconds} second${seconds === 1 ? '' : 's'}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) {
    return email;
  }
  const visibleLength = local.length > 4 ? 3 : 1;
  const hiddenLength = Math.max(3, local.length - visibleLength);
  return `${local.slice(0, visibleLength)}${'*'.repeat(hiddenLength)}@${domain}`;
}

export function VerifyOtpPage() {
  const { verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as VerifyState | null;

  const [email] = useState(() =>
    (state?.email ?? getPendingVerificationEmail()).trim().toLowerCase(),
  );
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendWait, setResendWait] = useState(60);

  useEffect(() => {
    if (email) {
      savePendingVerificationEmail(email);
      return;
    }
    navigate('/register', { replace: true });
  }, [email, navigate]);

  useEffect(() => {
    if (resendWait <= 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setResendWait((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendWait]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await verifyOtp(email, code.trim());
      clearPendingVerificationEmail();
      navigate(state?.from ?? '/services', { replace: true });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      await resendOtp(email);
      setResendWait(60);
      setNotice(`A new verification code has been sent to ${maskEmail(email)}.`);
    } catch (requestError) {
      if (
        requestError instanceof ApiError &&
        (requestError.code === 'OTP_COOLDOWN' || requestError.code === 'OTP_RATE_LIMITED')
      ) {
        const details = requestError.details as { retryAfterSeconds?: unknown } | undefined;
        const seconds =
          typeof details?.retryAfterSeconds === 'number' ? Math.max(1, details.retryAfterSeconds) : 60;
        setResendWait(seconds);
        setNotice(`Please wait ${formatWait(seconds)} before requesting another code.`);
      } else {
        setError(errorMessage(requestError));
      }
    } finally {
      setResending(false);
    }
  };

  if (!email) {
    return null;
  }

  return (
    <section className="auth-section">
      <div className="container auth-shell single">
        <div className="auth-card wide">
          <span className="eyebrow">Verify your email</span>
          <h1>Enter your verification code</h1>
          <p className="muted">This keeps your account and service requests secure.</p>

          <Alert tone="info">
            We sent the verification code to <strong>{maskEmail(email)}</strong>.
          </Alert>
          {state?.debugCode ? (
            <Alert tone="info">
              Development code: <strong>{state.debugCode}</strong>
            </Alert>
          ) : null}
          {error ? <Alert>{error}</Alert> : null}
          {notice ? <Alert tone="success">{notice}</Alert> : null}

          <form onSubmit={submit} className="auth-form">
            <label className="field">
              <span>
                <KeyRound size={16} aria-hidden="true" />
                Verification code
              </span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                pattern="[0-9]{4,8}"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="Enter the code"
              />
            </label>
            <button className="button primary full" type="submit" disabled={submitting}>
              {submitting ? 'Verifying...' : 'Verify and continue'}
              {!submitting ? <ArrowRight size={17} aria-hidden="true" /> : null}
            </button>
          </form>

          <div className="resend-row">
            <MessageSquareText size={17} aria-hidden="true" />
            <span>Did not receive a code?</span>
            <button type="button" onClick={resend} disabled={resending || resendWait > 0}>
              {resending ? 'Sending...' : resendWait > 0 ? `Resend in ${resendWait}s` : 'Resend code'}
            </button>
          </div>

          <p className="auth-switch">
            Wrong email?{' '}
            <Link to="/register" onClick={clearPendingVerificationEmail}>
              Start again
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
