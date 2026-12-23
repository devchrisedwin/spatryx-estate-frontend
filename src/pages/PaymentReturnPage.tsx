import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock3, LoaderCircle, RefreshCw } from 'lucide-react';
import { Alert } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorMessage, request } from '../lib/api';

interface PaymentVerification {
  payment: {
    id: string;
    reference: string;
    purpose: string;
    amountKobo: string;
    currency: string;
    status: string;
    channel: string | null;
    paidAt: string | null;
  };
  providerStatus: string | null;
}

type PageStatus = 'checking' | 'success' | 'pending' | 'failed' | 'error';

const MAX_AUTO_CHECKS = 10;

export function PaymentReturnPage() {
  const [params] = useSearchParams();
  const { user, ready } = useAuth();
  const reference = params.get('reference') ?? params.get('trxref');
  const returnPath = reference
    ? `/payment/return?reference=${encodeURIComponent(reference)}`
    : '/payment/return';

  const [status, setStatus] = useState<PageStatus>('checking');
  const [message, setMessage] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);

  const check = useCallback(async () => {
    if (!reference) {
      setStatus('error');
      setMessage('The payment reference is missing from this page.');
      return;
    }
    if (!ready) {
      return;
    }
    if (!user) {
      setStatus('error');
      setMessage('Sign in to confirm this payment and view its status.');
      return;
    }

    setStatus('checking');
    setMessage(null);
    try {
      const result = await request<PaymentVerification>({
        url: `/payments/verify/${encodeURIComponent(reference)}`,
        method: 'GET',
      });
      const currentStatus = result.data.payment.status;
      setPaymentStatus(currentStatus);
      if (currentStatus === 'SUCCESS') {
        setStatus('success');
        return;
      }
      if (currentStatus === 'FAILED') {
        setStatus('failed');
        setMessage('Paystack did not complete this payment.');
        return;
      }
      setStatus('pending');
      setAttempts((current) => current + 1);
    } catch (requestError) {
      setStatus('error');
      setMessage(errorMessage(requestError));
    }
  }, [ready, reference, user]);

  useEffect(() => {
    void check();
  }, [check]);

  useEffect(() => {
    if (status !== 'pending' || attempts >= MAX_AUTO_CHECKS) {
      return;
    }
    const timer = window.setTimeout(() => {
      void check();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [attempts, check, status]);

  const checkAgain = () => {
    setAttempts(0);
    void check();
  };

  const isChecking = status === 'checking';
  const isSuccess = status === 'success';
  const isFailed = status === 'failed';
  const isPending = status === 'pending';
  const exceededAutoChecks = isPending && attempts >= MAX_AUTO_CHECKS;

  return (
    <section className="section">
      <div className="container narrow">
        <div className="payment-result panel">
          <span
            className={
              isSuccess ? 'success-icon' : isFailed ? 'success-icon danger' : 'success-icon neutral'
            }
          >
            {isSuccess ? (
              <CheckCircle2 size={32} aria-hidden="true" />
            ) : isFailed ? (
              <AlertTriangle size={32} aria-hidden="true" />
            ) : isChecking ? (
              <LoaderCircle size={32} aria-hidden="true" className="spin" />
            ) : (
              <Clock3 size={32} aria-hidden="true" />
            )}
          </span>
          <span className="eyebrow">Payment update</span>
          <h1>
            {isSuccess
              ? 'Payment confirmed'
              : isFailed
                ? 'Payment was not successful'
                : isChecking
                  ? 'We are confirming your payment'
                  : isPending
                    ? 'Payment is still pending'
                    : 'We could not confirm your payment'}
          </h1>
          <p>
            {isSuccess
              ? 'Your payment has been confirmed and your service request has been updated.'
              : isFailed
                ? 'No successful payment was recorded. You can return to your requests and try again.'
                : isChecking
                  ? 'Checking with Paystack now. This usually takes a few seconds.'
                  : isPending
                    ? exceededAutoChecks
                      ? 'Paystack has not confirmed this payment yet. Check again in a moment or contact support with the reference below.'
                      : 'Paystack has not confirmed this payment yet. We will keep checking automatically.'
                    : 'We could not verify this payment automatically.'}
          </p>
          {message ? <Alert>{message}</Alert> : null}
          {isSuccess ? (
            <Alert tone="success">Payment status: {paymentStatus ?? 'SUCCESS'}</Alert>
          ) : null}
          {reference ? (
            <p className="payment-reference">
              Payment reference: <strong>{reference}</strong>
            </p>
          ) : null}
          <div className="payment-note">
            <Clock3 size={18} aria-hidden="true" />
            <span>If the status does not update, contact support with your payment reference.</span>
          </div>
          <div className="stacked-actions">
            {user ? (
              <>
                <Link className="button primary full" to="/account/requests">
                  View my service requests
                </Link>
                {!isSuccess ? (
                  <button
                    className="button secondary full"
                    type="button"
                    onClick={checkAgain}
                    disabled={isChecking}
                  >
                    <RefreshCw size={16} aria-hidden="true" />
                    {isChecking ? 'Checking...' : 'Check again'}
                  </button>
                ) : null}
              </>
            ) : (
              <Link
                className="button primary full"
                to="/login"
                state={{ from: returnPath }}
              >
                Sign in to confirm payment
              </Link>
            )}
            <Link className="button secondary full" to="/services">
              Back to services
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
