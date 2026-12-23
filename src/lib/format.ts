import type { ServiceStep } from './types';

export function formatMoney(value: string | number | bigint | null | undefined, currency = 'NGN'): string {
  if (value === null || value === undefined || value === '') {
    return 'Price on request';
  }

  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return 'Price on request';
  }

  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount / 100);
  } catch {
    return `₦${Math.round(amount / 100).toLocaleString('en-NG')}`;
  }
}

export function formatServicePrice(
  value: string | number | bigint | null | undefined,
  currency = 'NGN',
  unit?: string | null,
): string {
  const price = formatMoney(value, currency);
  if (!unit) return price;
  return `${price} / ${unit}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not set';
  return date.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not set';
  return date.toLocaleString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function humanize(value: string | null | undefined): string {
  if (!value) return 'Unknown';
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function initials(name: string | null | undefined): string {
  if (!name) return 'SX';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && 'title' in item) {
        const title = (item as { title?: unknown }).title;
        return typeof title === 'string' ? title : '';
      }
      return '';
    })
    .filter((item) => item.trim().length > 0);
}

export function normalizeSteps(value: unknown): ServiceStep[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item, index) => {
      if (typeof item === 'string') {
        return { title: item };
      }
      if (item && typeof item === 'object') {
        const record = item as { title?: unknown; description?: unknown; step?: unknown };
        const title =
          typeof record.title === 'string'
            ? record.title
            : typeof record.step === 'string'
              ? record.step
              : `Step ${index + 1}`;
        const description = typeof record.description === 'string' ? record.description : undefined;
        return { title, ...(description ? { description } : {}) };
      }
      return { title: `Step ${index + 1}` };
    })
    .filter((step) => step.title.trim().length > 0);
}

export function listingTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    SALE: 'For sale',
    RENT: 'For rent',
    SHORTLET: 'Shortlet',
    LAND: 'Land',
  };
  return labels[type] ?? humanize(type);
}
