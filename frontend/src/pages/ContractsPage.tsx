import { useEffect, useState, type FormEvent } from 'react';
import { Calculator, CheckCircle2, Eye, Plus, Sparkles } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { GlassModal } from '../components/GlassModal';
import { StatusBadge } from '../components/StatusBadge';
import { t } from '../i18n/translations';
import type { Contract, ContractDetail, Customer, Installment, Lang, Product } from '../types';
import { formatDate, formatMoney, formatNumber } from '../utils/format';

interface Props { lang: Lang; isAdmin: boolean; onSuccess: (msg: string) => void; onError: (msg: string) => void; }

export function ContractsPage({ lang, isAdmin, onSuccess, onError }: Props) {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [detail, setDetail] = useState<ContractDetail | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [payInst, setPayInst] = useState<Installment | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'Cash' | 'Wallet'>('Cash');
  const [settleContract, setSettleContract] = useState<ContractDetail | null>(null);
  const [discount, setDiscount] = useState('50');
  const [settleMethod, setSettleMethod] = useState<'Cash' | 'Wallet'>('Cash');

  const [form, setForm] = useState({ customer_id: '', product_id: '', quantity: '1', down_payment: '0', monthly_interest_rate: '2.5', installment_count: '6', pay_from_wallet: false });

  const load = async () => {
    try {
      const [ct, cu, pr] = await Promise.all([
        apiRequest<Contract[]>('/api/v1/contracts'),
        apiRequest<Customer[]>('/api/v1/customers'),
        apiRequest<Product[]>('/api/v1/products?active_only=true'),
      ]);
      setContracts(ct); setCustomers(cu); setProducts(pr);
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };
  useEffect(() => { load(); }, []);

  const openDetail = async (id: number) => {
    try { setDetail(await apiRequest<ContractDetail>(`/api/v1/contracts/${id}`)); }
    catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  const selectedProduct = products.find((p) => String(p.ProductID) === form.product_id);
  const totalCash = (selectedProduct?.CashPrice || 0) * Math.max(1, Number(form.quantity || 1));
  const principal = Math.max(0, totalCash - Number(form.down_payment || 0));
  const months = Math.max(1, Math.min(60, Number(form.installment_count || 1)));
  const rate = Math.max(0, Number(form.monthly_interest_rate || 0));
  const estInterest = Math.round(principal * (rate / 100) * months);
  const estFinal = principal + estInterest;
  const estMonthly = Math.round(estFinal / months);

  const submitCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ CreatedContractID: number }>('/api/v1/contracts', {
        method: 'POST',
        body: JSON.stringify({
          customer_id: Number(form.customer_id),
          product_id: Number(form.product_id),
          quantity: Number(form.quantity),
          down_payment: Number(form.down_payment),
          monthly_interest_rate: Number(form.monthly_interest_rate),
          installment_count: Number(form.installment_count),
          pay_down_payment_from_wallet: form.pay_from_wallet,
        }),
      });
      setCreateOpen(false);
      onSuccess(lang === 'fa' ? `قرارداد #${res.CreatedContractID} با موفقیت ثبت و اقساط صادر شد.` : `Contract #${res.CreatedContractID} created.`);
      load();
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  const submitPay = async (e: FormEvent) => {
    e.preventDefault();
    if (!payInst) return;
    try {
      await apiRequest(`/api/v1/contracts/installments/${payInst.InstallmentID}/pay`, {
        method: 'POST',
        body: JSON.stringify({ paid_amount: Number(payAmount), payment_method: payMethod }),
      });
      const cid = payInst.ContractID;
      setPayInst(null);
      onSuccess(lang === 'fa' ? 'پرداخت قسط با موفقیت انجام شد.' : 'Installment payment recorded.');
      await load();
      if (detail?.ContractID === cid) await openDetail(cid);
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  const submitSettle = async (e: FormEvent) => {
    e.preventDefault();
    if (!settleContract) return;
    try {
      const res = await apiRequest<{ FinalSettlementPaid: number }>(`/api/v1/contracts/${settleContract.ContractID}/early-settlement`, {
        method: 'POST',
        body: JSON.stringify({ interest_discount_percent: Number(discount), payment_method: settleMethod }),
      });
      const cid = settleContract.ContractID;
      setSettleContract(null);
      onSuccess(lang === 'fa' ? `تسویه زودهنگام انجام شد (${formatMoney(res.FinalSettlementPaid, lang)}).` : `Early settlement completed (${formatMoney(res.FinalSettlementPaid, lang)}).`);
      await load();
      if (detail?.ContractID === cid) await openDetail(cid);
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-end gap-2">
        <ExportButton
          filename="contracts"
          lang={lang}
          rows={contracts}
          onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل قراردادها (${n} ردیف) آماده شد.` : `Exported ${n} contracts.`)}
          columns={[
            { header: t('contractId', lang), value: (c) => c.ContractID },
            { header: t('fullName', lang), value: (c) => c.CustomerName },
            { header: t('city', lang), value: (c) => c.City },
            { header: lang === 'fa' ? 'کالاها' : 'Items', value: (c) => c.ProductSummary },
            { header: t('downPayment', lang), value: (c) => c.DownPayment },
            { header: t('finalTotal', lang), value: (c) => c.FinalTotalAmount },
            { header: t('openDebt', lang), value: (c) => c.RemainingDebt },
            { header: t('installmentCount', lang), value: (c) => c.InstallmentCount },
            { header: t('status', lang), value: (c) => c.Status },
          ]}
        />
        {isAdmin && (
          <button onClick={() => setCreateOpen(true)} className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" />{t('newContract', lang)}
          </button>
        )}
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10 bg-white/[0.02]">
              <tr>
                <th className="py-3 px-3 text-start">#</th>
                <th className="py-3 px-3 text-start">{t('fullName', lang)}</th>
                <th className="py-3 px-3 text-start">{lang === 'fa' ? 'کالاها' : 'Items'}</th>
                <th className="py-3 px-3 text-start">{t('finalTotal', lang)}</th>
                <th className="py-3 px-3 text-start">{t('openDebt', lang)}</th>
                <th className="py-3 px-3 text-start">{lang === 'fa' ? 'اقساط' : 'Progress'}</th>
                <th className="py-3 px-3 text-start">{t('status', lang)}</th>
                <th className="py-3 px-3 text-start">{t('actions', lang)}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {contracts.map((c) => (
                <tr key={c.ContractID} className="hover:bg-white/5 transition">
                  <td className="py-3 px-3 font-bold tabular-nums">#{formatNumber(c.ContractID, lang)}</td>
                  <td className="py-3 px-3"><p className="font-bold">{c.CustomerName}</p><p className="text-[10px] opacity-60">{c.City}</p></td>
                  <td className="py-3 px-3 max-w-[200px] truncate opacity-85">{c.ProductSummary || '—'}</td>
                  <td className="py-3 px-3 tabular-nums">{formatMoney(c.FinalTotalAmount, lang)}</td>
                  <td className="py-3 px-3 tabular-nums font-semibold text-amber-300">{formatMoney(c.RemainingDebt, lang)}</td>
                  <td className="py-3 px-3 tabular-nums">{formatNumber(c.PaidCount, lang)} / {formatNumber(c.InstallmentCount, lang)}</td>
                  <td className="py-3 px-3"><StatusBadge status={c.Status} lang={lang} /></td>
                  <td className="py-3 px-3">
                    <button onClick={() => openDetail(c.ContractID)} className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 flex items-center gap-1 cursor-pointer"><Eye className="w-3.5 h-3.5" />{t('details', lang)}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <GlassModal open={createOpen} title={t('newContract', lang)} onClose={() => setCreateOpen(false)} maxWidth="max-w-xl">
        <form onSubmit={submitCreate} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="block mb-1 opacity-75">{t('fullName', lang)}</label>
              <select required value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2">
                <option value="">{lang === 'fa' ? 'انتخاب مشتری...' : 'Select customer...'}</option>
                {customers.map((c) => <option key={c.CustomerID} value={c.CustomerID}>{c.FullName} ({c.CreditScore}/100){!c.IsActive ? ' ⛔' : ''}</option>)}
              </select>
            </div>
            <div><label className="block mb-1 opacity-75">{t('productName', lang)}</label>
              <select required value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2">
                <option value="">{lang === 'fa' ? 'انتخاب کالا...' : 'Select product...'}</option>
                {products.map((p) => <option key={p.ProductID} value={p.ProductID}>{p.ProductName} ({p.StockQty})</option>)}
              </select>
            </div>
            <div><label className="block mb-1 opacity-75">{t('quantity', lang)}</label><input required type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
            <div><label className="block mb-1 opacity-75">{t('downPayment', lang)}</label><input required type="number" min={0} value={form.down_payment} onChange={(e) => setForm({ ...form, down_payment: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
            <div><label className="block mb-1 opacity-75">{t('monthlyRate', lang)}</label><input required type="number" step="0.1" min={0} value={form.monthly_interest_rate} onChange={(e) => setForm({ ...form, monthly_interest_rate: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
            <div><label className="block mb-1 opacity-75">{t('installmentCount', lang)}</label><input required type="number" min={1} max={60} value={form.installment_count} onChange={(e) => setForm({ ...form, installment_count: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.pay_from_wallet} onChange={(e) => setForm({ ...form, pay_from_wallet: e.target.checked })} className="accent-emerald-500" /><span>{t('payFromWallet', lang)}</span></label>
          {selectedProduct && (
            <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 p-4 grid grid-cols-2 gap-2">
              <div className="col-span-2 flex items-center gap-1.5 font-bold text-sky-300 mb-1"><Calculator className="w-4 h-4" />{lang === 'fa' ? 'پیش‌نمایش محاسبات (منطبق با SP)' : 'Live Installment Preview'}</div>
              <div><span className="opacity-65">{lang === 'fa' ? 'قیمت کل نقدی' : 'Total Cash'}:</span> <b className="tabular-nums">{formatMoney(totalCash, lang)}</b></div>
              <div><span className="opacity-65">{lang === 'fa' ? 'سود کل' : 'Total Interest'}:</span> <b className="tabular-nums">{formatMoney(estInterest, lang)}</b></div>
              <div><span className="opacity-65">{t('finalTotal', lang)}:</span> <b className="tabular-nums text-emerald-300">{formatMoney(estFinal, lang)}</b></div>
              <div><span className="opacity-65">{lang === 'fa' ? 'قسط ماهانه تقریبی' : 'Est. Monthly'}:</span> <b className="tabular-nums text-amber-300">{formatMoney(estMonthly, lang)}</b></div>
            </div>
          )}
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button><button type="submit" className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 cursor-pointer">{t('save', lang)}</button></div>
        </form>
      </GlassModal>

      <GlassModal open={!!detail} title={`${t('contractId', lang)} #${detail?.ContractID || ''} — ${detail?.CustomerName || ''}`} onClose={() => setDetail(null)} maxWidth="max-w-4xl">
        {detail && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/5 border border-white/10 p-4">
              <div className="flex flex-wrap gap-4">
                <div><span className="opacity-60">{t('status', lang)}: </span><StatusBadge status={detail.Status} lang={lang} /></div>
                <div><span className="opacity-60">{t('finalTotal', lang)}: </span><b className="tabular-nums">{formatMoney(detail.FinalTotalAmount, lang)}</b></div>
                <div><span className="opacity-60">{t('dueDate', lang)}: </span><b className="tabular-nums">{formatDate(detail.ContractDate, lang)}</b></div>
              </div>
              {isAdmin && detail.Status === 'Active' && (
                <button onClick={() => setSettleContract(detail)} className="px-3.5 py-2 rounded-xl font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/30 flex items-center gap-1.5 cursor-pointer">
                  <Sparkles className="w-3.5 h-3.5" />{t('earlySettlement', lang)}
                </button>
              )}
            </div>
            <div className="overflow-x-auto custom-scroll">
              <table className="w-full text-xs">
                <thead className="opacity-70 border-b border-white/10">
                  <tr><th className="py-2 px-2 text-start">#</th><th className="py-2 px-2 text-start">{lang === 'fa' ? 'اصل' : 'Principal'}</th><th className="py-2 px-2 text-start">{lang === 'fa' ? 'سود' : 'Interest'}</th><th className="py-2 px-2 text-start">{lang === 'fa' ? 'جمع' : 'Total'}</th><th className="py-2 px-2 text-start">{t('dueDate', lang)}</th><th className="py-2 px-2 text-start">{lang === 'fa' ? 'پرداختی' : 'Paid'}</th><th className="py-2 px-2 text-start">{t('status', lang)}</th><th className="py-2 px-2 text-start">{t('actions', lang)}</th></tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {detail.installments.map((inst) => (
                    <tr key={inst.InstallmentID}>
                      <td className="py-2 px-2 tabular-nums">{inst.InstallmentNumber}</td>
                      <td className="py-2 px-2 tabular-nums">{formatMoney(inst.PrincipalAmount, lang)}</td>
                      <td className="py-2 px-2 tabular-nums">{formatMoney(inst.InterestAmount, lang)}</td>
                      <td className="py-2 px-2 tabular-nums font-bold">{formatMoney(inst.TotalAmount, lang)}</td>
                      <td className="py-2 px-2 tabular-nums">{formatDate(inst.DueDate, lang)}</td>
                      <td className="py-2 px-2 tabular-nums text-emerald-300">{formatMoney(inst.PaidAmount, lang)}</td>
                      <td className="py-2 px-2"><StatusBadge status={inst.Status} lang={lang} /></td>
                      <td className="py-2 px-2">
                        {isAdmin && inst.Status !== 'Paid' && (
                          <button onClick={() => { setPayInst(inst); setPayAmount(String(inst.TotalAmount - inst.PaidAmount + (inst.CurrentCalculatedPenalty || 0))); setPayMethod('Cash'); }} className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 flex items-center gap-1 cursor-pointer">
                            <CheckCircle2 className="w-3.5 h-3.5" />{t('payInstallment', lang)}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </GlassModal>

      <GlassModal open={!!payInst} title={`${t('payInstallment', lang)} #${payInst?.InstallmentNumber || ''}`} onClose={() => setPayInst(null)} maxWidth="max-w-md">
        <form onSubmit={submitPay} className="space-y-4 text-xs">
          <div><label className="block mb-1 opacity-75">{t('amount', lang)}</label><input required type="number" min={1} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
          <div className="grid grid-cols-2 gap-2">
            {(['Cash', 'Wallet'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setPayMethod(m)} className={`py-2 rounded-xl font-bold border cursor-pointer ${payMethod === m ? 'bg-sky-500/25 border-sky-400/40 text-sky-300' : 'bg-white/5 border-white/10 opacity-70'}`}>{m === 'Cash' ? t('cash', lang) : t('wallet', lang)}</button>
            ))}
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setPayInst(null)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button><button type="submit" className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 cursor-pointer">{t('save', lang)}</button></div>
        </form>
      </GlassModal>

      <GlassModal open={!!settleContract} title={`${t('earlySettlement', lang)} — #${settleContract?.ContractID || ''}`} onClose={() => setSettleContract(null)} maxWidth="max-w-md">
        <form onSubmit={submitSettle} className="space-y-4 text-xs">
          <div><label className="block mb-1 opacity-75">{t('discountPercent', lang)}</label><input required type="number" min={0} max={100} value={discount} onChange={(e) => setDiscount(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
          <div className="grid grid-cols-2 gap-2">
            {(['Cash', 'Wallet'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setSettleMethod(m)} className={`py-2 rounded-xl font-bold border cursor-pointer ${settleMethod === m ? 'bg-emerald-500/25 border-emerald-400/40 text-emerald-300' : 'bg-white/5 border-white/10 opacity-70'}`}>{m === 'Cash' ? t('cash', lang) : t('wallet', lang)}</button>
            ))}
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSettleContract(null)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button><button type="submit" className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-500 cursor-pointer">{t('save', lang)}</button></div>
        </form>
      </GlassModal>
    </div>
  );
}