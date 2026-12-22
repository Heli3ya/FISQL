import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, Search, ShieldAlert, X } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { t } from '../i18n/translations';
import type { Lang } from '../types';
import { formatDateTime } from '../utils/format';

interface ActivityItem {
  timestamp: string;
  actor: string;
  role: string;
  action_fa: string;
  action_en: string;
  detail_fa: string;
  detail_en: string;
  method: string;
  path: string;
  status_code: number;
  ok: boolean;
  ip: string;
}

const ROLE_LABELS: Record<string, [string, string, string]> = {
  admin: ['مدیر', 'Admin', 'bg-sky-500/15 text-sky-300 border-sky-400/30'],
  customer: ['مشتری', 'Customer', 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'],
  auditor: ['بازرس', 'Auditor', 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30'],
  system: ['سامانه', 'System', 'bg-amber-500/15 text-amber-300 border-amber-400/30'],
  guest: ['مهمان', 'Guest', 'bg-slate-500/15 text-slate-300 border-slate-400/30'],
};

export function HistoryPage({
  lang,
  onSuccess,
  onError,
}: {
  lang: Lang;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  const load = async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    const started = Date.now();
    try {
      const rows = await apiRequest<ActivityItem[]>('/api/v1/analytics/activity-logs?limit=250');
      setItems(rows);
      if (manual) onSuccess(lang === 'fa' ? `تاریخچه فعالیت‌ها بروزرسانی شد (${rows.length} رویداد).` : `History refreshed (${rows.length} events).`);
    } catch (err) {
      onError(err instanceof ApiError ? err.localized(lang) : String(err));
    } finally {
      if (manual) {
        const wait = Math.max(0, 350 - (Date.now() - started));
        if (wait) await new Promise((r) => setTimeout(r, wait));
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    load(false);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (roleFilter !== 'all' && it.role !== roleFilter) return false;
      if (!q) return true;
      return (
        it.actor.toLowerCase().includes(q) ||
        it.action_fa.toLowerCase().includes(q) ||
        it.action_en.toLowerCase().includes(q) ||
        (it.detail_fa || '').toLowerCase().includes(q) ||
        (it.detail_en || '').toLowerCase().includes(q)
      );
    });
  }, [items, roleFilter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'admin', 'customer'] as const).map((rk) => {
            const label = rk === 'all' ? t('all', lang) : (lang === 'fa' ? ROLE_LABELS[rk][0] : ROLE_LABELS[rk][1]);
            const active = roleFilter === rk;
            return (
              <button
                key={rk}
                type="button"
                onClick={() => setRoleFilter(rk)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  active ? 'bg-sky-500/25 border-sky-400/35 text-sky-300' : 'glass-panel opacity-80'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 opacity-60 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'fa' ? 'جستجوی کاربر یا فعالیت...' : 'Search user or action...'}
              className="glass-input rounded-xl py-2 ps-9 pe-8 text-xs w-full"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute top-1/2 -translate-y-1/2 end-2 p-0.5 rounded opacity-65 hover:opacity-100 cursor-pointer"
                aria-label="Clear"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <ExportButton
            filename="activity_history"
            lang={lang}
            rows={filtered}
            onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل تاریخچه (${n} ردیف) آماده شد.` : `Exported ${n} events.`)}
            columns={[
              { header: lang === 'fa' ? 'زمان' : 'Time', value: (r) => formatDateTime(r.timestamp, lang) },
              { header: lang === 'fa' ? 'کاربر' : 'User', value: (r) => r.actor },
              { header: lang === 'fa' ? 'نقش' : 'Role', value: (r) => (ROLE_LABELS[r.role]?.[lang === 'fa' ? 0 : 1] || r.role) },
              { header: lang === 'fa' ? 'فعالیت' : 'Action', value: (r) => (lang === 'fa' ? r.action_fa : r.action_en) },
              { header: lang === 'fa' ? 'جزئیات' : 'Details', value: (r) => (lang === 'fa' ? r.detail_fa : r.detail_en) },
              { header: lang === 'fa' ? 'وضعیت' : 'Result', value: (r) => r.ok ? (lang === 'fa' ? 'موفق' : 'OK') : (lang === 'fa' ? 'ناموفق' : 'Failed') },
            ]}
          />
          <button
            type="button"
            onClick={() => load(true)}
            disabled={refreshing}
            className="glass-panel px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-white/10 disabled:opacity-60 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing || loading ? 'animate-spin' : ''}`} />
            {t('refresh', lang)}
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-bold mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4 text-sky-400" />
          {lang === 'fa' ? 'تاریخچه فعالیت‌های کاربران و مدیر' : 'Users & Admin Activity History'}
        </h2>
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10">
              <tr>
                <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'زمان' : 'Time'}</th>
                <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'کاربر' : 'User'}</th>
                <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'نقش' : 'Role'}</th>
                <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'فعالیت' : 'Action'}</th>
                <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'توضیحات' : 'Details'}</th>
                <th className="py-2.5 px-3 text-start">{t('status', lang)}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && !items.length ? (
                <tr><td colSpan={6} className="py-10 text-center opacity-60">{t('loading', lang)}</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center opacity-60">{t('noData', lang)}</td></tr>
              ) : (
                filtered.map((it, idx) => {
                  const roleMeta = ROLE_LABELS[it.role] || ROLE_LABELS.guest;
                  return (
                    <tr key={`${it.timestamp}-${idx}`} className="hover:bg-white/5 transition">
                      <td className="py-2.5 px-3 tabular-nums opacity-80 whitespace-nowrap">{formatDateTime(it.timestamp, lang)}</td>
                      <td className="py-2.5 px-3 font-bold whitespace-nowrap">{it.actor}</td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${roleMeta[2]}`}>
                          {lang === 'fa' ? roleMeta[0] : roleMeta[1]}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{lang === 'fa' ? it.action_fa : it.action_en}</td>
                      <td className="py-2.5 px-3 opacity-80">{lang === 'fa' ? it.detail_fa : it.detail_en}</td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                          it.ok ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                        }`}>
                          {it.ok ? <CheckCircle2 className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                          {it.ok ? (lang === 'fa' ? 'موفق' : 'OK') : (lang === 'fa' ? 'ناموفق' : 'Failed')}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}