import { useEffect, useState, type FormEvent } from 'react';
import { Edit2, Package, Plus } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { GlassModal } from '../components/GlassModal';
import { t } from '../i18n/translations';
import type { Lang, Product } from '../types';
import { formatMoney, formatNumber } from '../utils/format';

interface Props { lang: Lang; isAdmin: boolean; onSuccess: (msg: string) => void; onError: (msg: string) => void; }

export function ProductsPage({ lang, isAdmin, onSuccess, onError }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({ product_name: '', cash_price: '', stock_qty: '1', is_active: true });

  const load = async () => {
    try { setProducts(await apiRequest<Product[]>('/api/v1/products')); }
    catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm({ product_name: '', cash_price: '', stock_qty: '10', is_active: true }); setModalOpen(true); };
  const openEdit = (p: Product) => { setEditing(p); setForm({ product_name: p.ProductName, cash_price: String(p.CashPrice), stock_qty: String(p.StockQty), is_active: p.IsActive }); setModalOpen(true); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload = { product_name: form.product_name, cash_price: Number(form.cash_price), stock_qty: Number(form.stock_qty), is_active: form.is_active };
      if (editing) await apiRequest(`/api/v1/products/${editing.ProductID}`, { method: 'PATCH', body: JSON.stringify(payload) });
      else await apiRequest('/api/v1/products', { method: 'POST', body: JSON.stringify(payload) });
      setModalOpen(false);
      onSuccess(lang === 'fa' ? 'کالا با موفقیت ذخیره شد.' : 'Product saved.');
      load();
    } catch (err) { onError(err instanceof ApiError ? err.localized(lang) : String(err)); }
  };

  return (
    <div className="space-y-5">
            <div className="flex flex-wrap justify-end gap-2">
        <ExportButton
          filename="products"
          lang={lang}
          rows={products}
          onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل کالاها (${n} ردیف) آماده شد.` : `Exported ${n} products.`)}
          columns={[
            { header: '#', value: (pr) => pr.ProductID },
            { header: t('productName', lang), value: (pr) => pr.ProductName },
            { header: t('cashPrice', lang), value: (pr) => pr.CashPrice },
            { header: t('stockQty', lang), value: (pr) => pr.StockQty },
            { header: t('status', lang), value: (pr) => pr.IsActive ? t('active', lang) : t('blocked', lang) },
          ]}
        />
        {isAdmin && <button onClick={openNew} className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 flex items-center gap-1.5 cursor-pointer"><Plus className="w-4 h-4" />{t('addProduct', lang)}</button>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {products.map((p) => (
          <div key={p.ProductID} className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/25 flex items-center justify-center shrink-0"><Package className="w-5 h-5 text-indigo-300" /></div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.IsActive ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' : 'bg-slate-500/20 text-slate-300 border-slate-400/25'}`}>{p.IsActive ? t('active', lang) : t('blocked', lang)}</span>
            </div>
            <div>
              <h3 className="font-bold text-sm leading-snug">{p.ProductName}</h3>
              <p className="text-base font-extrabold text-sky-300 mt-1.5 tabular-nums">{formatMoney(p.CashPrice, lang)}</p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
              <span className={`tabular-nums font-semibold ${p.StockQty <= 3 ? 'text-rose-400' : 'opacity-75'}`}>{t('stockQty', lang)}: {formatNumber(p.StockQty, lang)}</span>
              {isAdmin && <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>}
            </div>
          </div>
        ))}
      </div>
      <GlassModal open={modalOpen} title={editing ? t('productName', lang) : t('addProduct', lang)} onClose={() => setModalOpen(false)} maxWidth="max-w-md">
        <form onSubmit={submit} className="space-y-4 text-xs">
          <div><label className="block mb-1 opacity-75">{t('productName', lang)}</label><input required value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block mb-1 opacity-75">{t('cashPrice', lang)}</label><input required type="number" min={1} value={form.cash_price} onChange={(e) => setForm({ ...form, cash_price: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
            <div><label className="block mb-1 opacity-75">{t('stockQty', lang)}</label><input required type="number" min={0} value={form.stock_qty} onChange={(e) => setForm({ ...form, stock_qty: e.target.value })} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" /></div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="accent-emerald-500" /><span>{t('active', lang)}</span></label>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button><button type="submit" className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 cursor-pointer">{t('save', lang)}</button></div>
        </form>
      </GlassModal>
    </div>
  );
}