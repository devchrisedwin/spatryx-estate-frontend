const PENDING_VERIFICATION_EMAIL_KEY = 'spatryx_pending_verification_email';

export function savePendingVerificationEmail(email: string): void {
  const normalized = email.trim().toLowerCase();
  if (normalized) {
    localStorage.setItem(PENDING_VERIFICATION_EMAIL_KEY, normalized);
  }
}

export function getPendingVerificationEmail(): string {
  return localStorage.getItem(PENDING_VERIFICATION_EMAIL_KEY)?.trim() ?? '';
}

export function clearPendingVerificationEmail(): void {
  localStorage.removeItem(PENDING_VERIFICATION_EMAIL_KEY);
}
