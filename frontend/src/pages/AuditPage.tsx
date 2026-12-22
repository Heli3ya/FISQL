import { useEffect, useState } from 'react';
import { Archive, History, RefreshCw } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { StatusBadge } from '../components/StatusBadge';
import { t } from '../i18n/translations';
import type { AuditLog, Lang } from '../types';
import { formatDate, formatDateTime, formatMoney } from '../utils/format';

interface ArchiveRow { ContractID: number; CustomerName: string; FinalTotalAmount: number; ContractDate: string; Status: string; InstallmentCount: number; }

export function AuditPage({ lang, onSuccess, onError }: { lang: Lang; onSuccess: (msg: string) => void; onError: (msg: string) => void }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [archived, setArchived] = useState<ArchiveRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async (manual = false) => {
    if (manual) setRefreshing(true);
    const started = Date.now();
    try {
      const [l, a] = await Promise.all([
        apiRequest<AuditLog[]>('/api/v1/analytics/audit-logs?limit=100'),
        apiRequest<ArchiveRow[]>('/api/v1/analytics/archive'),
      ]);
      setLogs(l); setArchived(a);
      if (manual) onSuccess(lang === 'fa' ? `ممیزی و آرشیو بروزرسانی شد (${l.length} رویداد).` : `Audit & archive refreshed (${l.length}).`);
    } catch (err) {
      onError(err instanceof ApiError ? err.localized(lang) : String(err));
    } finally {
      if (manual) {
        const wait = Math.max(0, 350 - (Date.now() - started));
        if (wait) await new Promise((r) => setTimeout(r, wait));
        setRefreshing(false);
      }
    }
  };
  useEffect(() => { load(false); }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button type="button" onClick={() => load(true)} disabled={refreshing} className="glass-panel px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-white/10 disabled:opacity-60 transition cursor-pointer"><RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />{t('refresh', lang)}</button>
      </div>
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-bold flex items-center gap-2"><History className="w-4 h-4 text-sky-400" />{lang === 'fa' ? 'تاریخچه ممیزی خودکار' : 'Financial Audit Logs'}</h2>
          <ExportButton
            filename="audit_logs"
            lang={lang}
            rows={logs}
            onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل ممیزی (${n} ردیف) آماده شد.` : `Exported ${n} audit logs.`)}
            columns={[
              { header: '#', value: (l) => l.LogID },
              { header: lang === 'fa' ? 'جدول' : 'Table', value: (l) => l.TableName },
              { header: lang === 'fa' ? 'عملیات' : 'Op', value: (l) => l.OperationType },
              { header: lang === 'fa' ? 'مقدار قبلی' : 'Old', value: (l) => l.OldValue },
              { header: lang === 'fa' ? 'مقدار جدید' : 'New', value: (l) => l.NewValue },
              { header: t('description', lang), value: (l) => l.Description },
              { header: lang === 'fa' ? 'زمان' : 'Time', value: (l) => formatDateTime(l.LoggedAt, lang) },
            ]}
          />
        </div>
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10">
              <tr><th className="py-2 px-3 text-start">#</th><th className="py-2 px-3 text-start">{lang === 'fa' ? 'جدول' : 'Table'}</th><th className="py-2 px-3 text-start">{lang === 'fa' ? 'عملیات' : 'Op'}</th><th className="py-2 px-3 text-start">{lang === 'fa' ? 'مقدار قبلی' : 'Old'}</th><th className="py-2 px-3 text-start">{lang === 'fa' ? 'مقدار جدید' : 'New'}</th><th className="py-2 px-3 text-start">{t('description', lang)}</th><th className="py-2 px-3 text-start">{lang === 'fa' ? 'زمان' : 'Time'}</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {logs.map((l) => (
                <tr key={l.LogID} className="hover:bg-white/5 transition">
                  <td className="py-2 px-3 tabular-nums opacity-60">{l.LogID}</td>
                  <td className="py-2 px-3 font-mono text-[11px]">{l.TableName} (#{l.RecordID})</td>
                  <td className="py-2 px-3"><StatusBadge status={l.OperationType} lang={lang} /></td>
                  <td className="py-2 px-3 opacity-70 text-[11px]" dir="ltr">{l.OldValue || '—'}</td>
                  <td className="py-2 px-3 text-emerald-300 text-[11px]" dir="ltr">{l.NewValue || '—'}</td>
                  <td className="py-2 px-3">{l.Description}</td>
                  <td className="py-2 px-3 tabular-nums opacity-70">{formatDateTime(l.LoggedAt, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-bold flex items-center gap-2"><Archive className="w-4 h-4 text-emerald-400" />{lang === 'fa' ? 'آرشیو قراردادهای تسویه‌شده' : 'Archived Settled Contracts'}</h2>
          <ExportButton
            filename="archived_contracts"
            lang={lang}
            rows={archived}
            onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل آرشیو (${n} ردیف) آماده شد.` : `Exported ${n} archived contracts.`)}
            columns={[
              { header: '#', value: (a) => a.ContractID },
              { header: t('fullName', lang), value: (a) => a.CustomerName },
              { header: t('finalTotal', lang), value: (a) => a.FinalTotalAmount },
              { header: t('installmentCount', lang), value: (a) => a.InstallmentCount },
              { header: lang === 'fa' ? 'تاریخ' : 'Date', value: (a) => formatDate(a.ContractDate, lang) },
              { header: t('status', lang), value: (a) => a.Status },
            ]}
          />
        </div>
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10">
              <tr><th className="py-2 px-3 text-start">#</th><th className="py-2 px-3 text-start">{t('fullName', lang)}</th><th className="py-2 px-3 text-start">{t('finalTotal', lang)}</th><th className="py-2 px-3 text-start">{t('installmentCount', lang)}</th><th className="py-2 px-3 text-start">{lang === 'fa' ? 'تاریخ' : 'Date'}</th><th className="py-2 px-3 text-start">{t('status', lang)}</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {archived.length === 0 ? <tr><td colSpan={6} className="py-6 text-center opacity-60">{t('noData', lang)}</td></tr> : archived.map((a) => (
                <tr key={a.ContractID}>
                  <td className="py-2 px-3 font-bold tabular-nums">#{a.ContractID}</td>
                  <td className="py-2 px-3">{a.CustomerName}</td>
                  <td className="py-2 px-3 tabular-nums">{formatMoney(a.FinalTotalAmount, lang)}</td>
                  <td className="py-2 px-3 tabular-nums">{a.InstallmentCount}</td>
                  <td className="py-2 px-3 tabular-nums">{formatDate(a.ContractDate, lang)}</td>
                  <td className="py-2 px-3"><StatusBadge status={a.Status} lang={lang} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}