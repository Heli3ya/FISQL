import { useEffect, useState, type FormEvent } from 'react';
import { Check, Plus, XCircle } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { GlassModal } from '../components/GlassModal';
import { StatusBadge } from '../components/StatusBadge';
import { statusLabel, t } from '../i18n/translations';
import type { Contract, Lang, SayadiCheck } from '../types';
import { formatDate, formatMoney } from '../utils/format';

interface Props { lang: Lang; isAdmin: boolean; onSuccess: (msg: string) => void; onError: (msg: string) => void; }

export function ChecksPage({ lang, isAdmin, onSuccess, onError }: Props) {
  const [checks, setChecks] = useState<SayadiCheck[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ contract_id: '', sayadi_code: '', bank_name: 'ملت', amount: '', due_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) });

  const load = async (st = filter) => {
    try {
      const [ch, ct] = await Promise.all([
        apiRequest<SayadiCheck[]>(`/api/v1/checks${st ? `?status=${encodeURIComponent(st)}` : ''}`),
        apiRequest<Contract[]>('/api/v1/contracts'),
      ]);
      setChecks(ch); setContracts(ct);
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };
  useEffect(() => { load(''); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/checks', { method: 'POST', body: JSON.stringify({ contract_id: Number(form.contract_id), sayadi_code: form.sayadi_code.trim(), bank_name: form.bank_name, amount: Number(form.amount), due_date: form.due_date }) });
      setOpen(false);
      onSuccess(lang === 'fa' ? 'چک صیادی با موفقیت ثبت شد.' : 'Sayadi check registered.');
      load();
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  const process = async (checkId: number, newStatus: 'Passed' | 'Bounced') => {
    try {
      await apiRequest(`/api/v1/checks/${checkId}/process`, { method: 'POST', body: JSON.stringify({ new_status: newStatus }) });
      onSuccess(newStatus === 'Passed' ? (lang === 'fa' ? 'چک پاس شد و قسط متناظر تسویه گردید.' : 'Check marked Passed.') : (lang === 'fa' ? 'چک برگشت خورد، مشتری مسدود و هشدار ممیزی ثبت شد.' : 'Check Bounced; customer auto-blocked & audited.'));
      load();
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['', 'InProgress', 'Passed', 'Bounced', 'Replaced'].map((st) => (
            <button key={st || 'all'} onClick={() => { setFilter(st); load(st); }} className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition ${filter === st ? 'bg-sky-500/25 border-sky-400/35 text-sky-300' : 'glass-panel opacity-75'}`}>
              {st ? statusLabel(st, lang) : t('all', lang)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <ExportButton
            filename="sayadi_checks"
            lang={lang}
            rows={checks}
            onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل چک‌ها (${n} ردیف) آماده شد.` : `Exported ${n} checks.`)}
            columns={[
              { header: t('sayadiCode', lang), value: (ch) => ch.SayadiCode },
              { header: t('fullName', lang), value: (ch) => ch.CustomerName || '' },
              { header: t('bankName', lang), value: (ch) => ch.BankName },
              { header: t('amount', lang), value: (ch) => ch.Amount },
              { header: t('dueDate', lang), value: (ch) => formatDate(ch.DueDate, lang) },
              { header: t('status', lang), value: (ch) => ch.Status },
            ]}
          />
          {isAdmin && <button onClick={() => setOpen(true)} className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 flex items-center gap-1.5 cursor-pointer"><Plus className="w-4 h-4" />{t('registerCheck', lang)}</button>}
        </div>
      </div>
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10 bg-white/[0.02]">
              <tr><th className="py-3 px-3 text-start">{t('sayadiCode', lang)}</th><th className="py-3 px-3 text-start">{t('fullName', lang)}</th><th className="py-3 px-3 text-start">{t('bankName', lang)}</th><th className="py-3 px-3 text-start">{t('amount', lang)}</th><th className="py-3 px-3 text-start">{t('dueDate', lang)}</th><th className="py-3 px-3 text-start">{t('status', lang)}</th><th className="py-3 px-3 text-start">{t('actions', lang)}</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {checks.map((ch) => (
                <tr key={ch.CheckID} className="hover:bg-white/5 transition">
                  <td className="py-3 px-3 font-mono tracking-wider tabular-nums" dir="ltr">{ch.SayadiCode}</td>
                  <td className="py-3 px-3"><p className="font-bold">{ch.CustomerName}</p><p className="text-[10px] opacity-60">#{ch.ContractID}</p></td>
                  <td className="py-3 px-3">{ch.BankName}</td>
                  <td className="py-3 px-3 font-bold tabular-nums">{formatMoney(ch.Amount, lang)}</td>
                  <td className="py-3 px-3 tabular-nums">{formatDate(ch.DueDate, lang)}</td>
                  <td className="py-3 px-3"><StatusBadge status={ch.Status} lang={lang} /></td>
                  <td className="py-3 px-3">
                    {isAdmin && ch.Status === 'InProgress' ? (
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => process(ch.CheckID, 'Passed')} className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 flex items-center gap-1 cursor-pointer"><Check className="w-3.5 h-3.5" />{t('markPassed', lang)}</button>
                        <button onClick={() => process(ch.CheckID, 'Bounced')} className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 flex items-center gap-1 cursor-pointer"><XCircle className="w-3.5 h-3.5" />{t('markBounced', lang)}</button>
                      </div>
                    ) : <span className="opacity-40">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <GlassModal open={open} title={t('registerCheck', lang)} onClose={() => setOpen(false)} maxWidth="max-w-md">
        <form onSubmit={submit} className="space-y-4 text-xs">
          <div><label className="block mb-1 opacity-75">{t('contractId', lang)}</label>
            <select required value={form.contract_id} onChange={(e) => setForm({ ...form, contract_id: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2">
              <option value="">{lang === 'fa' ? 'انتخاب قرارداد...' : 'Select contract...'}</option>
              {contracts.map((c) => <option key={c.ContractID} value={c.ContractID}>#{c.ContractID} — {c.CustomerName}</option>)}
            </select>
          </div>
          <div><label className="block mb-1 opacity-75">{t('sayadiCode', lang)}</label><input required maxLength={16} value={form.sayadi_code} onChange={(e) => setForm({ ...form, sayadi_code: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 font-mono tabular-nums" dir="ltr" placeholder="1234567890123456" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block mb-1 opacity-75">{t('bankName', lang)}</label><input required value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2" /></div>
            <div><label className="block mb-1 opacity-75">{t('amount', lang)}</label><input required type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
          </div>
          <div><label className="block mb-1 opacity-75">{t('dueDate', lang)}</label><input required type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button><button type="submit" className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 cursor-pointer">{t('save', lang)}</button></div>
        </form>
      </GlassModal>
    </div>
  );
}