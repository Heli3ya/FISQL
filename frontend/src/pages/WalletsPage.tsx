import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, RefreshCw, Wallet as WalletIcon } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { GlassModal } from '../components/GlassModal';
import { StatusBadge } from '../components/StatusBadge';
import { t } from '../i18n/translations';
import type { Lang, Wallet, WalletTransaction } from '../types';
import { formatDateTime, formatMoney, formatNumber } from '../utils/format';

interface Props { lang: Lang; isAdmin: boolean; onSuccess: (msg: string) => void; onError: (msg: string) => void; }

export function WalletsPage({ lang, isAdmin, onSuccess, onError }: Props) {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [txs, setTxs] = useState<WalletTransaction[]>([]);
  const [selected, setSelected] = useState<Wallet | null>(null);
  const [op, setOp] = useState<'Deposit' | 'Withdraw' | 'Refund'>('Deposit');
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = async (manual = false) => {
    if (manual) setRefreshing(true);
    const started = Date.now();
    try {
      const [w, tr] = await Promise.all([
        apiRequest<Wallet[]>('/api/v1/wallets'),
        apiRequest<WalletTransaction[]>('/api/v1/wallets/transactions?limit=80'),
      ]);
      setWallets(w); setTxs(tr);
      if (manual) onSuccess(lang === 'fa' ? `کیف‌پول‌ها و تراکنش‌ها بروزرسانی شد (${w.length} کیف‌پول).` : `Wallets refreshed (${w.length}).`);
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

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiRequest(`/api/v1/wallets/${selected.CustomerID}/operate`, { method: 'POST', body: JSON.stringify({ operation: op, amount: Number(amount), description: desc || undefined }) });
      setSelected(null); setAmount(''); setDesc('');
      onSuccess(lang === 'fa' ? 'تراکنش کیف‌پول ثبت شد.' : 'Wallet operation completed.');
      load();
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  return (
    <div className="space-y-6">
            <div className="flex flex-wrap justify-end gap-2">
        <ExportButton
          filename="wallets"
          lang={lang}
          rows={wallets}
          onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل کیف‌پول‌ها (${n} ردیف) آماده شد.` : `Exported ${n} wallets.`)}
          columns={[
            { header: t('fullName', lang), value: (w) => w.CustomerName },
            { header: t('nationalCode', lang), value: (w) => w.NationalCode },
            { header: t('city', lang), value: (w) => w.City },
            { header: lang === 'fa' ? 'موجودی' : 'Balance', value: (w) => w.Balance },
            { header: lang === 'fa' ? 'تعداد تراکنش' : 'Transactions', value: (w) => w.TransactionCount },
          ]}
        />
        <button type="button" onClick={() => load(true)} disabled={refreshing} className="glass-panel px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-white/10 disabled:opacity-60 transition cursor-pointer"><RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />{t('refresh', lang)}</button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {wallets.map((w) => (
          <div key={w.WalletID} className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between">
              <div><p className="font-bold text-sm">{w.CustomerName}</p><p className="text-[11px] opacity-60">{w.City} • {formatNumber(w.TransactionCount, lang)} {lang === 'fa' ? 'تراکنش' : 'tx'}</p></div>
              <WalletIcon className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="flex items-end justify-between gap-2 pt-2 border-t border-white/10">
              <div><p className="text-[10px] opacity-60">{lang === 'fa' ? 'موجودی فعلی' : 'Balance'}</p><p className="font-extrabold text-base text-emerald-300 tabular-nums">{formatMoney(w.Balance, lang)}</p></div>
              {isAdmin && <button onClick={() => { setSelected(w); setOp('Deposit'); }} className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/30 hover:bg-sky-500/30 cursor-pointer">{t('walletOperation', lang)}</button>}
            </div>
          </div>
        ))}
      </div>
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'ریزتراکنش‌های کیف‌پول' : 'Wallet Transactions Ledger'}</h2>
          <ExportButton
            filename="wallet_transactions"
            lang={lang}
            rows={txs}
            onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل تراکنش‌ها (${n} ردیف) آماده شد.` : `Exported ${n} transactions.`)}
            columns={[
              { header: '#', value: (tx) => tx.TransactionID },
              { header: t('fullName', lang), value: (tx) => tx.CustomerName },
              { header: t('status', lang), value: (tx) => tx.TransactionType },
              { header: t('amount', lang), value: (tx) => tx.Amount },
              { header: t('balanceAfter', lang), value: (tx) => tx.BalanceAfter },
              { header: t('description', lang), value: (tx) => tx.Description },
              { header: lang === 'fa' ? 'زمان' : 'Time', value: (tx) => formatDateTime(tx.CreatedAt, lang) },
            ]}
          />
        </div>
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10">
              <tr><th className="py-2.5 px-3 text-start">#</th><th className="py-2.5 px-3 text-start">{t('fullName', lang)}</th><th className="py-2.5 px-3 text-start">{t('status', lang)}</th><th className="py-2.5 px-3 text-start">{t('amount', lang)}</th><th className="py-2.5 px-3 text-start">{t('balanceAfter', lang)}</th><th className="py-2.5 px-3 text-start">{t('description', lang)}</th><th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'زمان' : 'Time'}</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {txs.map((tx) => (
                <tr key={tx.TransactionID} className="hover:bg-white/5 transition">
                  <td className="py-2.5 px-3 tabular-nums opacity-60">{tx.TransactionID}</td>
                  <td className="py-2.5 px-3 font-semibold">{tx.CustomerName}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={tx.TransactionType} lang={lang} /></td>
                  <td className="py-2.5 px-3 font-bold tabular-nums"><span className="inline-flex items-center gap-1">{tx.TransactionType === 'Deposit' || tx.TransactionType === 'Refund' ? <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" /> : <ArrowUpRight className="w-3.5 h-3.5 text-amber-400" />}{formatMoney(tx.Amount, lang)}</span></td>
                  <td className="py-2.5 px-3 tabular-nums">{formatMoney(tx.BalanceAfter, lang)}</td>
                  <td className="py-2.5 px-3 opacity-80">{tx.Description}</td>
                  <td className="py-2.5 px-3 tabular-nums opacity-70">{formatDateTime(tx.CreatedAt, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <GlassModal open={!!selected} title={`${t('walletOperation', lang)} — ${selected?.CustomerName || ''}`} onClose={() => setSelected(null)} maxWidth="max-w-md">
        <form onSubmit={submit} className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-2">
            {(['Deposit', 'Withdraw', 'Refund'] as const).map((item) => (
              <button key={item} type="button" onClick={() => setOp(item)} className={`py-2 rounded-xl font-bold border transition cursor-pointer ${op === item ? 'bg-sky-500/25 border-sky-400/40 text-sky-300' : 'bg-white/5 border-white/10 opacity-70'}`}>
                {t(item === 'Deposit' ? 'deposit' : item === 'Withdraw' ? 'withdraw' : 'refund', lang)}
              </button>
            ))}
          </div>
          <div><label className="block mb-1 opacity-75">{t('amount', lang)}</label><input required type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
          <div><label className="block mb-1 opacity-75">{t('description', lang)}</label><input value={desc} onChange={(e) => setDesc(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSelected(null)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button>
            <button type="submit" className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 cursor-pointer">{t('save', lang)}</button>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}