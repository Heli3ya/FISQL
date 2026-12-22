import type { Lang } from '../types';
import { statusLabel } from '../i18n/translations';

const STYLES: Record<string, string> = {
  Active: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  Settled: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  Paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  Passed: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  Deposit: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  Refund: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  PartiallyPaid: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
  InProgress: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  Replaced: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
  Cancelled: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
  Overdue: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  Bounced: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  Defaulted: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  Withdraw: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  InstallmentPayment: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
  Penalty: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  SECURITY_BLOCK: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
  UPDATE: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
};

export function StatusBadge({ status, lang }: { status: string; lang: Lang }) {
  const cls = STYLES[status] || 'bg-slate-500/15 text-slate-300 border-slate-400/30';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cls}`}>
      {statusLabel(status, lang)}
    </span>
  );
}