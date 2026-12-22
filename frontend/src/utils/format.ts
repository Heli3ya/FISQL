import type { Lang } from '../types';

const TEHRAN_TZ = 'Asia/Tehran';

function parseServerDate(iso: string): Date {
  const s = String(iso).trim();
  // Pure date YYYY-MM-DD -> anchor at noon Tehran time to prevent day-boundary drift
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(`${s}T12:00:00+03:30`);
  }
  // Has explicit timezone offset or Z -> parse directly
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    return new Date(s);
  }
  // Naive SQL Server datetime -> treat as Tehran local time (+03:30)
  return new Date(`${s.replace(' ', 'T')}+03:30`);
}

export function formatNumber(value: number | null | undefined, lang: Lang): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat(lang === 'fa' ? 'fa-IR' : 'en-US').format(num);
}

export function formatMoney(value: number | null | undefined, lang: Lang): string {
  const formatted = formatNumber(value, lang);
  return lang === 'fa' ? `${formatted} تومان` : `${formatted} Toman`;
}

export function formatDate(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return '—';
  const d = parseServerDate(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  try {
    return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-CA', {
      timeZone: TEHRAN_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return String(iso).slice(0, 10);
  }
}

export function formatDateTime(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return '—';
  const d = parseServerDate(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
  try {
    const locale = lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-CA';
    const datePart = new Intl.DateTimeFormat(locale, {
      timeZone: TEHRAN_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    const timePart = new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-GB', {
      timeZone: TEHRAN_TZ,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
    return `${datePart} - ${timePart}`;
  } catch {
    return String(iso).slice(0, 16);
  }
}

export function scoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 55) return 'text-amber-400';
  return 'text-rose-400';
}

export function scoreBarBg(score: number): string {
  if (score >= 80) return 'bg-gradient-to-r from-emerald-500 to-teal-400';
  if (score >= 55) return 'bg-gradient-to-r from-amber-500 to-yellow-400';
  return 'bg-gradient-to-r from-rose-600 to-red-400';
}