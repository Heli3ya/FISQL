import type { Lang } from '../types';

export class ApiError extends Error {
  status: number;
  code: string;
  messageFa: string;
  messageEn: string;
  sqlErrorNumber?: number | null;

  constructor(status: number, code: string, messageFa: string, messageEn: string, sqlErrorNumber?: number | null) {
    super(messageEn);
    this.status = status;
    this.code = code;
    this.messageFa = messageFa;
    this.messageEn = messageEn;
    this.sqlErrorNumber = sqlErrorNumber;
  }

  localized(lang: Lang): string {
    return lang === 'fa' ? this.messageFa : this.messageEn;
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function setUnauthorizedHandler(cb: () => void) {
  onUnauthorized = cb;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  if (!options.method || options.method.toUpperCase() === 'GET') {
    headers['Cache-Control'] = 'no-cache';
    headers['Pragma'] = 'no-cache';
  }
  const res = await fetch(path, { cache: 'no-store', ...options, headers });
  if (res.status === 401 && !path.includes('/auth/login')) {
    if (onUnauthorized) onUnauthorized();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data?.detail && typeof data.detail === 'object' ? data.detail : data;
    throw new ApiError(
      res.status,
      detail?.code || 'ERROR',
      detail?.message_fa || data?.message_fa || 'خطا در برقراری ارتباط با سرور.',
      detail?.message_en || data?.message_en || 'Request failed.',
      detail?.sql_error_number ?? data?.sql_error_number
    );
  }
  return data as T;
}