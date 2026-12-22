import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Edit2, FileSpreadsheet, Plus, Search, UserCheck, UserX, X } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { GlassModal } from '../components/GlassModal';
import { StatusBadge } from '../components/StatusBadge';
import { t } from '../i18n/translations';
import type { Customer, CustomerStatementRow, Lang } from '../types';
import { formatDate, formatMoney, formatNumber, scoreBarBg, scoreColor } from '../utils/format';

interface Props { lang: Lang; isAdmin: boolean; onSuccess: (msg: string) => void; onError: (msg: string) => void; }

export function CustomersPage({ lang, isAdmin, onSuccess, onError }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [statementCustomer, setStatementCustomer] = useState<Customer | null>(null);
  const [statement, setStatement] = useState<CustomerStatementRow[]>([]);
  const [form, setForm] = useState({ full_name: '', national_code: '', mobile: '', city: 'تهران', credit_limit: '100000000', guarantor_id: '', is_active: true });

  const reqSeq = useRef(0);
  const load = async (q = search) => {
    const seq = ++reqSeq.current;
    setLoading(true);
    try {
      const rows = await apiRequest<Customer[]>(`/api/v1/customers${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ''}`);
      if (seq === reqSeq.current) setCustomers(rows);
    } catch (err) {
      if (seq === reqSeq.current) onError(err instanceof ApiError ? err.localized(lang) : String(err));
    } finally {
      if (seq === reqSeq.current) setLoading(false);
    }
  };
  useEffect(() => {
    const timer = setTimeout(() => { load(search); }, search.trim() ? 220 : 0);
    return () => clearTimeout(timer);
  }, [search]);

  const openCreate = () => {
    setEditing(null);
    setForm({ full_name: '', national_code: '', mobile: '', city: 'تهران', credit_limit: '100000000', guarantor_id: '', is_active: true });
    setModalOpen(true);
  };
  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({ full_name: c.FullName, national_code: c.NationalCode, mobile: c.Mobile, city: c.City, credit_limit: String(c.CreditLimit), guarantor_id: c.GuarantorID ? String(c.GuarantorID) : '', is_active: c.IsActive });
    setModalOpen(true);
  };
  const openStatement = async (c: Customer) => {
    setStatementCustomer(c); setStatement([]);
    try { setStatement(await apiRequest<CustomerStatementRow[]>(`/api/v1/customers/${c.CustomerID}/statement`)); }
    catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };
  const submitForm = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiRequest(`/api/v1/customers/${editing.CustomerID}`, {
          method: 'PATCH',
          body: JSON.stringify({ full_name: form.full_name, mobile: form.mobile, city: form.city, credit_limit: Number(form.credit_limit), is_active: form.is_active, guarantor_id: form.guarantor_id ? Number(form.guarantor_id) : undefined, clear_guarantor: !form.guarantor_id }),
        });
      } else {
        await apiRequest('/api/v1/customers', {
          method: 'POST',
          body: JSON.stringify({ full_name: form.full_name, national_code: form.national_code, mobile: form.mobile, city: form.city, credit_limit: Number(form.credit_limit), is_active: form.is_active, guarantor_id: form.guarantor_id ? Number(form.guarantor_id) : null }),
        });
      }
      setModalOpen(false);
      onSuccess(lang === 'fa' ? 'اطلاعات مشتری با موفقیت ذخیره شد.' : 'Customer saved.');
      load();
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={(e) => { e.preventDefault(); load(search); }} className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 opacity-60 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'fa' ? 'جستجوی نام، کد ملی، موبایل، شهر یا ضامن...' : 'Search name, national code, mobile, city...'}
            className="glass-input w-full rounded-xl py-2.5 ps-10 pe-9 text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={lang === 'fa' ? 'پاک کردن جستجو' : 'Clear search'}
              className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 rounded-lg opacity-65 hover:opacity-100 hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
        <div className="flex items-center gap-2">
          <ExportButton
            filename="customers"
            lang={lang}
            rows={customers}
            onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل مشتریان (${n} ردیف) آماده شد.` : `Exported ${n} customers.`)}
            columns={[
              { header: lang === 'fa' ? 'شناسه' : 'ID', value: (c) => c.CustomerID },
              { header: t('fullName', lang), value: (c) => c.FullName },
              { header: t('nationalCode', lang), value: (c) => c.NationalCode },
              { header: t('mobile', lang), value: (c) => c.Mobile },
              { header: t('city', lang), value: (c) => c.City },
              { header: t('guarantor', lang), value: (c) => c.GuarantorName },
              { header: t('creditScore', lang), value: (c) => c.CreditScore },
              { header: t('creditLimit', lang), value: (c) => c.CreditLimit },
              { header: t('openDebt', lang), value: (c) => c.OpenDebt },
              { header: t('remainingCredit', lang), value: (c) => c.RemainingCredit },
              { header: t('status', lang), value: (c) => c.IsActive ? t('active', lang) : t('blocked', lang) },
            ]}
          />
          {isAdmin && (
            <button onClick={openCreate} className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 hover:brightness-110 transition flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />{t('addCustomer', lang)}
            </button>
          )}
        </div>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10 bg-white/[0.02]">
              <tr>
                <th className="py-3 px-4 text-start">{t('fullName', lang)}</th>
                <th className="py-3 px-3 text-start">{t('nationalCode', lang)}</th>
                <th className="py-3 px-3 text-start">{t('city', lang)}</th>
                <th className="py-3 px-3 text-start">{t('guarantor', lang)}</th>
                <th className="py-3 px-3 text-start">{t('creditScore', lang)}</th>
                <th className="py-3 px-3 text-start">{t('remainingCredit', lang)}</th>
                <th className="py-3 px-3 text-start">{t('status', lang)}</th>
                <th className="py-3 px-4 text-start">{t('actions', lang)}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? <tr><td colSpan={8} className="py-10 text-center opacity-60">{t('loading', lang)}</td></tr>
              : customers.length === 0 ? <tr><td colSpan={8} className="py-10 text-center opacity-60">{t('noData', lang)}</td></tr>
              : customers.map((c) => (
                <tr key={c.CustomerID} className="hover:bg-white/5 transition">
                  <td className="py-3 px-4"><p className="font-bold">{c.FullName}</p><p className="text-[11px] opacity-60 tabular-nums" dir="ltr">{c.Mobile}</p></td>
                  <td className="py-3 px-3 tabular-nums" dir="ltr">{c.NationalCode}</td>
                  <td className="py-3 px-3">{c.City}</td>
                  <td className="py-3 px-3">{c.GuarantorName || <span className="opacity-45">—</span>}</td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${scoreBarBg(c.CreditScore)}`} style={{ width: `${c.CreditScore}%` }} /></div>
                      <span className={`font-bold tabular-nums ${scoreColor(c.CreditScore)}`}>{formatNumber(c.CreditScore, lang)}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 tabular-nums"><p className="font-semibold text-emerald-300">{formatMoney(c.RemainingCredit, lang)}</p><p className="text-[10px] opacity-55">{t('creditLimit', lang)}: {formatMoney(c.CreditLimit, lang)}</p></td>
                  <td className="py-3 px-3">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] border ${c.IsActive ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-rose-500/15 text-rose-300 border-rose-400/30'}`}>
                      {c.IsActive ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}{c.IsActive ? t('active', lang) : t('blocked', lang)}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => openStatement(c)} className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 transition flex items-center gap-1 cursor-pointer"><FileSpreadsheet className="w-3.5 h-3.5" />{t('statement', lang)}</button>
                      {isAdmin && <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <GlassModal open={modalOpen} title={editing ? t('editCustomer', lang) : t('addCustomer', lang)} onClose={() => setModalOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={submitForm} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="block mb-1 opacity-75">{t('fullName', lang)}</label><input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2" /></div>
            <div><label className="block mb-1 opacity-75">{t('nationalCode', lang)}</label><input required disabled={!!editing} maxLength={10} value={form.national_code} onChange={(e) => setForm({ ...form, national_code: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums disabled:opacity-50" dir="ltr" /></div>
            <div><label className="block mb-1 opacity-75">{t('mobile', lang)}</label><input required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
            <div><label className="block mb-1 opacity-75">{t('city', lang)}</label><input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2" /></div>
            <div><label className="block mb-1 opacity-75">{t('creditLimit', lang)}</label><input required type="number" min={0} value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
            <div><label className="block mb-1 opacity-75">{t('guarantor', lang)}</label>
              <select value={form.guarantor_id} onChange={(e) => setForm({ ...form, guarantor_id: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2">
                <option value="">{lang === 'fa' ? 'بدون ضامن' : 'None'}</option>
                {customers.filter((c) => !editing || c.CustomerID !== editing.CustomerID).map((c) => <option key={c.CustomerID} value={c.CustomerID}>{c.FullName}</option>)}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="accent-emerald-500" /><span>{t('active', lang)}</span></label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button>
            <button type="submit" className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 cursor-pointer">{t('save', lang)}</button>
          </div>
        </form>
      </GlassModal>

      <GlassModal open={!!statementCustomer} title={`${t('statement', lang)} — ${statementCustomer?.FullName || ''}`} onClose={() => setStatementCustomer(null)}>
        <div className="flex justify-end mb-3">
          <ExportButton
            filename={`statement_${statementCustomer?.CustomerID || 'customer'}`}
            lang={lang}
            rows={statement}
            onExported={(n) => onSuccess(lang === 'fa' ? `خروجی صورت‌حساب (${n} ردیف) آماده شد.` : `Exported ${n} statement rows.`)}
            columns={[
              { header: t('contractId', lang), value: (r) => r.ContractID },
              { header: lang === 'fa' ? 'تاریخ' : 'Date', value: (r) => formatDate(r.ContractDate, lang) },
              { header: t('status', lang), value: (r) => r.ContractStatus },
              { header: t('finalTotal', lang), value: (r) => r.FinalTotalAmount },
              { header: lang === 'fa' ? 'پرداخت‌شده' : 'Paid', value: (r) => r.TotalPaidAmount },
              { header: t('openDebt', lang), value: (r) => r.RemainingDebt },
              { header: lang === 'fa' ? 'جریمه' : 'Penalty', value: (r) => r.TotalLatePenalty },
            ]}
          />
        </div>
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10">
              <tr>
                <th className="py-2 px-2 text-start">{t('contractId', lang)}</th>
                <th className="py-2 px-2 text-start">{lang === 'fa' ? 'تاریخ' : 'Date'}</th>
                <th className="py-2 px-2 text-start">{t('status', lang)}</th>
                <th className="py-2 px-2 text-start">{t('finalTotal', lang)}</th>
                <th className="py-2 px-2 text-start">{lang === 'fa' ? 'پرداخت‌شده' : 'Paid'}</th>
                <th className="py-2 px-2 text-start">{t('openDebt', lang)}</th>
                <th className="py-2 px-2 text-start">{lang === 'fa' ? 'جریمه' : 'Penalty'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {statement.length === 0 ? <tr><td colSpan={7} className="py-6 text-center opacity-60">{t('noData', lang)}</td></tr> : statement.map((row) => (
                <tr key={row.ContractID}>
                  <td className="py-2 px-2 font-bold tabular-nums">#{formatNumber(row.ContractID, lang)}</td>
                  <td className="py-2 px-2 tabular-nums">{formatDate(row.ContractDate, lang)}</td>
                  <td className="py-2 px-2"><StatusBadge status={row.ContractStatus} lang={lang} /></td>
                  <td className="py-2 px-2 tabular-nums">{formatMoney(row.FinalTotalAmount, lang)}</td>
                  <td className="py-2 px-2 tabular-nums text-emerald-300">{formatMoney(row.TotalPaidAmount, lang)}</td>
                  <td className="py-2 px-2 tabular-nums">{formatMoney(row.RemainingDebt, lang)}</td>
                  <td className="py-2 px-2 tabular-nums text-rose-300">{formatMoney(row.TotalLatePenalty, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassModal>
    </div>
  );
}