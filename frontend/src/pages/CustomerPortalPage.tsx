import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  CreditCard,
  FileSpreadsheet,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Sun,
  TrendingUp,
  User,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { FiSQLLogo } from '../components/FiSQLLogo';
import { GlassModal } from '../components/GlassModal';
import { StatusBadge } from '../components/StatusBadge';
import { t } from '../i18n/translations';
import type {
  AuthUser,
  Contract,
  Customer,
  CustomerStatementRow,
  Installment,
  Lang,
  Product,
  SayadiCheck,
  Theme,
  WalletTransaction,
} from '../types';
import { formatDate, formatDateTime, formatMoney, formatNumber, scoreBarBg, scoreColor } from '../utils/format';

type PortalTab = 'summary' | 'contracts' | 'wallet' | 'checks' | 'catalog';

interface PortalOverview {
  profile: Customer;
  contracts: Contract[];
  installments: Installment[];
  checks: SayadiCheck[];
  transactions: WalletTransaction[];
  statement: CustomerStatementRow[];
}

interface Props {
  user: AuthUser;
  lang: Lang;
  theme: Theme;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const PORTAL_NAV: { key: PortalTab; fa: string; en: string; icon: typeof LayoutDashboard }[] = [
  { key: 'summary', fa: 'مدیریت حساب من', en: 'My Overview', icon: LayoutDashboard },
  { key: 'contracts', fa: 'قراردادها و اقساط من', en: 'My Contracts & Dues', icon: ReceiptText },
  { key: 'wallet', fa: 'کیف‌پول من', en: 'My Wallet', icon: WalletIcon },
  { key: 'checks', fa: 'چک‌های صیادی من', en: 'My Sayadi Checks', icon: FileSpreadsheet },
  { key: 'catalog', fa: 'فروشگاه کالاها', en: 'Catalog', icon: Package },
];

export function CustomerPortalPage({
  user,
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
  onLogout,
  onSuccess,
  onError,
}: Props) {
  const [tab, setTab] = useState<PortalTab>('summary');
  const [history, setHistory] = useState<PortalTab[]>([]);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [data, setData] = useState<PortalOverview | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modals
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState('1000000');
  const [depositDesc, setDepositDesc] = useState('');
  const [payingInst, setPayingInst] = useState<Installment | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'Wallet' | 'Cash'>('Wallet');
  const [submitting, setSubmitting] = useState(false);
  const [buyingProduct, setBuyingProduct] = useState<Product | null>(null);
  const [buyQty, setBuyQty] = useState('1');
  const [buyDown, setBuyDown] = useState('');
  const [buyMonths, setBuyMonths] = useState('6');
  const [buyFromWallet, setBuyFromWallet] = useState(false);

  const navigateTo = (next: PortalTab) => {
    if (next === tab) return;
    setHistory((prev) => [...prev.slice(-29), tab]);
    setTab(next);
  };

  const goBack = () => {
    if (history.length > 0) {
      setTab(history[history.length - 1]);
      setHistory((prev) => prev.slice(0, -1));
    } else if (tab !== 'summary') {
      setTab('summary');
    }
  };

  const closePage = () => {
    setHistory([]);
    setTab('summary');
  };

  const load = async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    const started = Date.now();
    try {
      const [ov, prods] = await Promise.all([
        apiRequest<PortalOverview>('/api/v1/portal/overview'),
        apiRequest<Product[]>('/api/v1/portal/products'),
      ]);
      setData(ov);
      setProducts(prods);
      if (manual) onSuccess(lang === 'fa' ? 'اطلاعات حساب شما بروزرسانی شد.' : 'Your account was refreshed.');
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

  const submitDeposit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/v1/portal/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(depositAmount), description: depositDesc || undefined }),
      });
      setDepositOpen(false);
      setDepositDesc('');
      onSuccess(lang === 'fa' ? 'کیف‌پول شما با موفقیت شارژ شد.' : 'Wallet topped up successfully.');
      load(false);
    } catch (err) {
      onError(err instanceof ApiError ? err.localized(lang) : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const submitPay = async (e: FormEvent) => {
    e.preventDefault();
    if (!payingInst) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/v1/portal/installments/${payingInst.InstallmentID}/pay`, {
        method: 'POST',
        body: JSON.stringify({ paid_amount: Number(payAmount), payment_method: payMethod }),
      });
      setPayingInst(null);
      onSuccess(lang === 'fa' ? 'پرداخت قسط با موفقیت ثبت شد.' : 'Installment payment completed.');
      load(false);
    } catch (err) {
      onError(err instanceof ApiError ? err.localized(lang) : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openBuyModal = (p: Product) => {
    setBuyingProduct(p);
    setBuyQty('1');
    const suggestedDown = Math.round(p.CashPrice * 0.2);
    setBuyDown(String(suggestedDown));
    setBuyMonths('6');
    setBuyFromWallet((data?.profile?.WalletBalance ?? 0) >= suggestedDown && suggestedDown > 0);
  };

  const buyTotalCash = buyingProduct ? buyingProduct.CashPrice * Math.max(1, Number(buyQty) || 1) : 0;
  const buyDownNum = Math.max(0, Number(buyDown) || 0);
  const buyMonthsNum = Math.max(1, Math.min(24, Number(buyMonths) || 1));
  const buyPrincipal = Math.max(0, buyTotalCash - buyDownNum);
  const buyFinalTotal = Math.round(buyDownNum + buyPrincipal * (1 + 0.025 * buyMonthsNum));
  const buyPerMonth = buyMonthsNum > 0 ? Math.round((buyFinalTotal - buyDownNum) / buyMonthsNum) : 0;

  const submitPurchase = async (e: FormEvent) => {
    e.preventDefault();
    if (!buyingProduct) return;
    setSubmitting(true);
    try {
      await apiRequest('/api/v1/portal/purchase', {
        method: 'POST',
        body: JSON.stringify({
          product_id: buyingProduct.ProductID,
          quantity: Number(buyQty),
          down_payment: Number(buyDown),
          installment_count: Number(buyMonths),
          pay_down_payment_from_wallet: buyFromWallet,
        }),
      });
      setBuyingProduct(null);
      onSuccess(lang === 'fa' ? 'خرید اقساطی شما ثبت شد و در قراردادها قابل مشاهده است.' : 'Installment purchase created successfully.');
      await load(false);
      navigateTo('contracts');
    } catch (err) {
      onError(err instanceof ApiError ? err.localized(lang) : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const currentNav = PORTAL_NAV.find((n) => n.key === tab)!;
  const profile = data?.profile;
  const displayName = profile?.FullName || user.display_name || user.username;
  const avatarChar = (displayName[0] || 'U').toUpperCase();
  const ArrowIcon = lang === 'fa' ? ArrowUpLeft : ArrowUpRight;

  const openInstallments = (data?.installments || []).filter((i) => i.Status !== 'Paid');
  const nextDue = openInstallments[0] || null;
  const activeContractsCount = (data?.contracts || []).filter((c) => c.Status === 'Active').length;

  return (
    <div className="relative z-10 flex min-h-screen p-3 md:p-5 gap-4 max-w-[1600px] mx-auto">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 glass-panel rounded-3xl p-4 h-[calc(100vh-2.5rem)] sticky top-5">
        <div className="flex items-center justify-center gap-3 px-2 pb-4 border-b border-white/10">
          <FiSQLLogo size={42} />
          <div className="min-w-0 text-start">
            <p className="text-xl font-black tracking-tight leading-none">
              <span dir="ltr" className="inline-block">
                <span>Fi</span>
                <span className="brand-sql-text">SQL</span>
              </span>
            </p>
            <p className="text-[11px] opacity-70 truncate mt-1">{lang === 'fa' ? 'پورتال مشتریان' : 'Customer Portal'}</p>
          </div>
        </div>

        <nav className="flex-1 py-4 space-y-1.5 overflow-y-auto custom-scroll">
          {PORTAL_NAV.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTo(item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-sky-500/25 to-emerald-500/20 text-sky-300 border border-sky-400/30 shadow-inner'
                    : 'opacity-80 hover:opacity-100 hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{lang === 'fa' ? item.fa : item.en}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center text-xs font-extrabold shrink-0">
              {avatarChar}
            </div>
            <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
              <span className="text-xs font-bold truncate">{displayName}</span>
              <span className="text-[11px] opacity-65 shrink-0">{lang === 'fa' ? 'مشتری' : 'Customer'}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-400/25 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t('signOut', lang)}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/60 backdrop-blur-sm">
          <div className="glass-panel-strong w-72 h-full p-5 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <FiSQLLogo size={32} showWordmark wordmarkClass="text-lg" />
              <button onClick={() => setMobileMenu(false)} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1.5 overflow-y-auto">
              {PORTAL_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => { navigateTo(item.key); setMobileMenu(false); }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      tab === item.key ? 'bg-sky-500/25 text-sky-300 border border-sky-400/30' : 'opacity-80 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {lang === 'fa' ? item.fa : item.en}
                  </button>
                );
              })}
            </nav>
            <button onClick={onLogout} className="w-full py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/25 cursor-pointer">
              {t('signOut', lang)}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <header className="glass-panel rounded-3xl px-5 py-3.5 flex items-center justify-between gap-3 sticky top-3 md:top-5 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMobileMenu(true)} className="lg:hidden p-2 rounded-xl bg-white/10 border border-white/10 cursor-pointer" aria-label="Menu">
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base md:text-lg font-extrabold truncate">{lang === 'fa' ? currentNav.fa : currentNav.en}</h1>
              <p className="text-xs opacity-65 hidden sm:block truncate">
                {lang === 'fa' ? `خوش آمدید، ${displayName}` : `Welcome, ${displayName}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {tab !== 'summary' && (
              <button
                type="button"
                onClick={goBack}
                title={lang === 'fa' ? 'بازگشت به صفحه قبلی' : 'Go back'}
                className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                {lang === 'fa' ? <ArrowRight className="w-3.5 h-3.5 text-sky-400" /> : <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />}
                <span className="hidden sm:inline">{lang === 'fa' ? 'بازگشت' : 'Back'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLang}
              className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Globe className="w-4 h-4 text-sky-400" />
              {lang === 'fa' ? 'English' : 'فارسی'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 flex items-center justify-center transition cursor-pointer"
              aria-label="Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>
            {tab !== 'summary' && (
              <button
                type="button"
                onClick={closePage}
                title={lang === 'fa' ? 'بستن صفحه' : 'Close page'}
                className="h-9 w-9 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 text-rose-300 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 pb-8 space-y-5">
          <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDepositOpen(true)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 hover:brightness-110 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'شارژ کیف‌پول' : 'Top Up Wallet'}
              </button>
              <button
                type="button"
                onClick={() => load(true)}
                disabled={refreshing}
                className="glass-panel px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-white/10 disabled:opacity-60 transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                {t('refresh', lang)}
              </button>
          </div>

          {loading && !data ? (
            <div className="glass-panel rounded-2xl p-10 text-center opacity-75">{t('loading', lang)}</div>
          ) : !profile ? null : (
            <>
              {tab === 'summary' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <button type="button" onClick={() => navigateTo('wallet')} className="glass-panel rounded-2xl p-4 text-start w-full min-h-[124px] flex flex-col justify-between gap-3 hover:-translate-y-0.5 hover:bg-white/10 transition cursor-pointer group">
                      <div className="flex items-center justify-between gap-2 w-full">
                        <p className="text-xs opacity-75 font-semibold">{lang === 'fa' ? 'موجودی کیف‌پول من' : 'My Wallet Balance'}</p>
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/25 to-teal-500/10 text-emerald-300 border border-white/10 flex items-center justify-center"><WalletIcon className="w-4.5 h-4.5" /></div>
                      </div>
                      <div className="flex items-end justify-between w-full">
                        <div>
                          <p className="text-lg xl:text-xl font-extrabold tabular-nums text-emerald-300">{formatMoney(profile.WalletBalance, lang)}</p>
                          <p className="text-xs opacity-65 mt-1">{formatNumber(data!.transactions.length, lang)} {lang === 'fa' ? 'تراکنش' : 'transactions'}</p>
                        </div>
                        <ArrowIcon className="w-4 h-4 opacity-40 group-hover:opacity-100 transition" />
                      </div>
                    </button>

                    <button type="button" onClick={() => navigateTo('contracts')} className="glass-panel rounded-2xl p-4 text-start w-full min-h-[124px] flex flex-col justify-between gap-3 hover:-translate-y-0.5 hover:bg-white/10 transition cursor-pointer group">
                      <div className="flex items-center justify-between gap-2 w-full">
                        <p className="text-xs opacity-75 font-semibold">{lang === 'fa' ? 'بدهی باز من' : 'My Open Debt'}</p>
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500/25 to-blue-500/10 text-sky-300 border border-white/10 flex items-center justify-center"><TrendingUp className="w-4.5 h-4.5" /></div>
                      </div>
                      <div className="flex items-end justify-between w-full">
                        <div>
                          <p className="text-lg xl:text-xl font-extrabold tabular-nums">{formatMoney(profile.OpenDebt, lang)}</p>
                          <p className="text-xs opacity-65 mt-1">{formatNumber(activeContractsCount, lang)} {lang === 'fa' ? 'قرارداد فعال' : 'active contracts'}</p>
                        </div>
                        <ArrowIcon className="w-4 h-4 opacity-40 group-hover:opacity-100 transition" />
                      </div>
                    </button>

                    <div className="glass-panel rounded-2xl p-4 min-h-[124px] flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2 w-full">
                        <p className="text-xs opacity-75 font-semibold">{t('remainingCredit', lang)}</p>
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/25 to-sky-500/10 text-indigo-300 border border-white/10 flex items-center justify-center"><CreditCard className="w-4.5 h-4.5" /></div>
                      </div>
                      <div>
                        <p className="text-lg xl:text-xl font-extrabold tabular-nums text-sky-300">{formatMoney(profile.RemainingCredit, lang)}</p>
                        <p className="text-xs opacity-65 mt-1 tabular-nums">{t('creditLimit', lang)}: {formatMoney(profile.CreditLimit, lang)}</p>
                      </div>
                    </div>

                    <div className="glass-panel rounded-2xl p-4 min-h-[124px] flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2 w-full">
                        <p className="text-xs opacity-75 font-semibold">{t('creditScore', lang)}</p>
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/25 to-yellow-500/10 text-amber-300 border border-white/10 flex items-center justify-center"><User className="w-4.5 h-4.5" /></div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-baseline justify-between">
                          <span className={`text-2xl font-extrabold tabular-nums ${scoreColor(profile.CreditScore)}`}>{formatNumber(profile.CreditScore, lang)}</span>
                          <span className="text-xs opacity-65">/ {formatNumber(100, lang)}</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                          <div className={`h-full ${scoreBarBg(profile.CreditScore)}`} style={{ width: `${profile.CreditScore}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="glass-panel rounded-2xl p-5 space-y-3">
                      <h2 className="text-sm font-bold">{lang === 'fa' ? 'اطلاعات پرونده شخصی' : 'Personal Profile'}</h2>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="opacity-65">{t('fullName', lang)}</p><p className="font-bold mt-1">{profile.FullName}</p></div>
                        <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="opacity-65">{t('city', lang)}</p><p className="font-bold mt-1">{profile.City}</p></div>
                        <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="opacity-65">{t('mobile', lang)}</p><p className="font-bold mt-1 tabular-nums" dir="ltr">{profile.Mobile}</p></div>
                        <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="opacity-65">{t('nationalCode', lang)}</p><p className="font-bold mt-1 tabular-nums" dir="ltr">{profile.NationalCode}</p></div>
                      </div>
                    </div>

                    <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
                      <div>
                        <h2 className="text-sm font-bold">{lang === 'fa' ? 'قسط پیش‌رو' : 'Next Upcoming Installment'}</h2>
                        {!nextDue ? (
                          <p className="text-xs opacity-65 mt-3">{lang === 'fa' ? 'همه اقساط شما پرداخت شده است!' : 'All your installments are paid!'}</p>
                        ) : (
                          <div className="rounded-xl bg-white/5 border border-white/10 p-4 mt-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-bold">{lang === 'fa' ? `قرارداد #${nextDue.ContractID} — قسط ${formatNumber(nextDue.InstallmentNumber, lang)}` : `Contract #${nextDue.ContractID} — #${nextDue.InstallmentNumber}`}</p>
                              <p className="text-xs opacity-65 mt-1 tabular-nums">{t('dueDate', lang)}: {formatDate(nextDue.DueDate, lang)}</p>
                            </div>
                            <div className="text-end">
                              <p className="text-sm font-extrabold text-amber-300 tabular-nums">{formatMoney(nextDue.RemainingAmount ?? (nextDue.TotalAmount - nextDue.PaidAmount), lang)}</p>
                              <StatusBadge status={nextDue.Status} lang={lang} />
                            </div>
                          </div>
                        )}
                      </div>
                      {nextDue && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingInst(nextDue);
                            setPayAmount(String(nextDue.RemainingAmount ?? (nextDue.TotalAmount - nextDue.PaidAmount)));
                            setPayMethod('Wallet');
                          }}
                          className="w-full py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 hover:brightness-110 transition cursor-pointer"
                        >
                          {lang === 'fa' ? 'پرداخت سریع این قسط' : 'Pay This Installment Now'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'contracts' && (
                <div className="space-y-5">
                  <div className="glass-panel rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <h2 className="text-sm font-bold">{lang === 'fa' ? 'قراردادهای من' : 'My Contracts'}</h2>
                      <ExportButton
                        filename="my_contracts"
                        lang={lang}
                        rows={data!.contracts}
                        onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل قراردادهای شما (${n} ردیف) آماده شد.` : `Exported ${n} contracts.`)}
                        columns={[
                          { header: t('contractId', lang), value: (c) => c.ContractID },
                          { header: lang === 'fa' ? 'کالاها' : 'Items', value: (c) => c.ProductSummary },
                          { header: t('finalTotal', lang), value: (c) => c.FinalTotalAmount },
                          { header: t('openDebt', lang), value: (c) => c.RemainingDebt },
                          { header: t('status', lang), value: (c) => c.Status },
                        ]}
                      />
                    </div>
                    <div className="overflow-x-auto custom-scroll">
                      <table className="w-full text-xs">
                        <thead className="opacity-70 border-b border-white/10">
                          <tr>
                            <th className="py-2.5 px-3 text-start">{t('contractId', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'کالاها' : 'Items'}</th>
                            <th className="py-2.5 px-3 text-start">{t('finalTotal', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{t('openDebt', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{t('status', lang)}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {data!.contracts.length === 0 ? <tr><td colSpan={5} className="py-8 text-center opacity-60">{t('noData', lang)}</td></tr> : data!.contracts.map((c) => (
                            <tr key={c.ContractID} className="hover:bg-white/5 transition">
                              <td className="py-2.5 px-3 font-bold tabular-nums">#{formatNumber(c.ContractID, lang)}</td>
                              <td className="py-2.5 px-3">{c.ProductSummary || '—'}</td>
                              <td className="py-2.5 px-3 tabular-nums">{formatMoney(c.FinalTotalAmount, lang)}</td>
                              <td className="py-2.5 px-3 tabular-nums font-semibold text-amber-300">{formatMoney(c.RemainingDebt, lang)}</td>
                              <td className="py-2.5 px-3"><StatusBadge status={c.Status} lang={lang} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="glass-panel rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <h2 className="text-sm font-bold">{lang === 'fa' ? 'برنامه اقساط من' : 'My Installment Schedule'}</h2>
                      <ExportButton
                        filename="my_installments"
                        lang={lang}
                        rows={data!.installments}
                        onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل اقساط شما (${n} ردیف) آماده شد.` : `Exported ${n} installments.`)}
                        columns={[
                          { header: t('contractId', lang), value: (i) => i.ContractID },
                          { header: lang === 'fa' ? 'شماره قسط' : '#', value: (i) => i.InstallmentNumber },
                          { header: t('dueDate', lang), value: (i) => formatDate(i.DueDate, lang) },
                          { header: t('amount', lang), value: (i) => i.TotalAmount },
                          { header: lang === 'fa' ? 'باقی‌مانده' : 'Remaining', value: (i) => i.RemainingAmount ?? (i.TotalAmount - i.PaidAmount) },
                          { header: t('status', lang), value: (i) => i.Status },
                        ]}
                      />
                    </div>
                    <div className="overflow-x-auto custom-scroll">
                      <table className="w-full text-xs">
                        <thead className="opacity-70 border-b border-white/10">
                          <tr>
                            <th className="py-2.5 px-3 text-start">{t('contractId', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'شماره قسط' : '#'}</th>
                            <th className="py-2.5 px-3 text-start">{t('dueDate', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{t('amount', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'باقی‌مانده' : 'Remaining'}</th>
                            <th className="py-2.5 px-3 text-start">{t('status', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{t('actions', lang)}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {data!.installments.length === 0 ? <tr><td colSpan={7} className="py-8 text-center opacity-60">{t('noData', lang)}</td></tr> : data!.installments.map((inst) => {
                            const rem = inst.RemainingAmount ?? (inst.TotalAmount - inst.PaidAmount);
                            return (
                              <tr key={inst.InstallmentID} className="hover:bg-white/5 transition">
                                <td className="py-2.5 px-3 font-bold tabular-nums">#{formatNumber(inst.ContractID, lang)}</td>
                                <td className="py-2.5 px-3 tabular-nums">{formatNumber(inst.InstallmentNumber, lang)}</td>
                                <td className="py-2.5 px-3 tabular-nums">{formatDate(inst.DueDate, lang)}</td>
                                <td className="py-2.5 px-3 tabular-nums">{formatMoney(inst.TotalAmount, lang)}</td>
                                <td className="py-2.5 px-3 tabular-nums font-semibold text-amber-300">{formatMoney(rem, lang)}</td>
                                <td className="py-2.5 px-3"><StatusBadge status={inst.Status} lang={lang} /></td>
                                <td className="py-2.5 px-3">
                                  {inst.Status !== 'Paid' && (
                                    <button
                                      type="button"
                                      onClick={() => { setPayingInst(inst); setPayAmount(String(rem)); setPayMethod('Wallet'); }}
                                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/30 transition cursor-pointer"
                                    >
                                      {t('payInstallment', lang)}
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'wallet' && (
                <div className="space-y-5">
                  <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs opacity-70">{lang === 'fa' ? 'موجودی فعلی کیف‌پول شما' : 'Your Current Wallet Balance'}</p>
                      <p className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">{formatMoney(profile.WalletBalance, lang)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDepositOpen(true)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {lang === 'fa' ? 'شارژ کیف‌پول' : 'Top Up Wallet'}
                    </button>
                  </div>

                  <div className="glass-panel rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <h2 className="text-sm font-bold">{lang === 'fa' ? 'ریزتراکنش‌های کیف‌پول من' : 'My Wallet Ledger'}</h2>
                      <ExportButton
                        filename="my_wallet_transactions"
                        lang={lang}
                        rows={data!.transactions}
                        onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل تراکنش‌های شما (${n} ردیف) آماده شد.` : `Exported ${n} transactions.`)}
                        columns={[
                          { header: '#', value: (tx) => tx.TransactionID },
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
                          <tr>
                            <th className="py-2.5 px-3 text-start">#</th>
                            <th className="py-2.5 px-3 text-start">{t('status', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{t('amount', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{t('balanceAfter', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{t('description', lang)}</th>
                            <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'زمان' : 'Time'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {data!.transactions.length === 0 ? <tr><td colSpan={6} className="py-8 text-center opacity-60">{t('noData', lang)}</td></tr> : data!.transactions.map((tx) => {
                            const incoming = tx.TransactionType === 'Deposit' || tx.TransactionType === 'Refund';
                            return (
                              <tr key={tx.TransactionID} className="hover:bg-white/5 transition">
                                <td className="py-2.5 px-3 tabular-nums opacity-65">{tx.TransactionID}</td>
                                <td className="py-2.5 px-3"><StatusBadge status={tx.TransactionType} lang={lang} /></td>
                                <td className={`py-2.5 px-3 font-bold tabular-nums inline-flex items-center gap-1 ${incoming ? 'text-emerald-300' : 'text-amber-300'}`}>
                                  {incoming ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                                  {formatMoney(tx.Amount, lang)}
                                </td>
                                <td className="py-2.5 px-3 tabular-nums">{formatMoney(tx.BalanceAfter, lang)}</td>
                                <td className="py-2.5 px-3">{tx.Description}</td>
                                <td className="py-2.5 px-3 tabular-nums opacity-75">{formatDateTime(tx.CreatedAt, lang)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'checks' && (
                <div className="glass-panel rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h2 className="text-sm font-bold">{lang === 'fa' ? 'چک‌های صیادی من' : 'My Sayadi Checks'}</h2>
                    <ExportButton
                      filename="my_sayadi_checks"
                      lang={lang}
                      rows={data!.checks}
                      onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل چک‌های شما (${n} ردیف) آماده شد.` : `Exported ${n} checks.`)}
                      columns={[
                        { header: t('sayadiCode', lang), value: (ch) => ch.SayadiCode },
                        { header: t('contractId', lang), value: (ch) => ch.ContractID },
                        { header: t('bankName', lang), value: (ch) => ch.BankName },
                        { header: t('amount', lang), value: (ch) => ch.Amount },
                        { header: t('dueDate', lang), value: (ch) => formatDate(ch.DueDate, lang) },
                        { header: t('status', lang), value: (ch) => ch.Status },
                      ]}
                    />
                  </div>
                  <div className="overflow-x-auto custom-scroll">
                    <table className="w-full text-xs">
                      <thead className="opacity-70 border-b border-white/10">
                        <tr>
                          <th className="py-2.5 px-3 text-start">{t('sayadiCode', lang)}</th>
                          <th className="py-2.5 px-3 text-start">{t('contractId', lang)}</th>
                          <th className="py-2.5 px-3 text-start">{t('bankName', lang)}</th>
                          <th className="py-2.5 px-3 text-start">{t('amount', lang)}</th>
                          <th className="py-2.5 px-3 text-start">{t('dueDate', lang)}</th>
                          <th className="py-2.5 px-3 text-start">{t('status', lang)}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {data!.checks.length === 0 ? <tr><td colSpan={6} className="py-8 text-center opacity-60">{t('noData', lang)}</td></tr> : data!.checks.map((ch) => (
                          <tr key={ch.CheckID} className="hover:bg-white/5 transition">
                            <td className="py-2.5 px-3 font-mono tabular-nums" dir="ltr">{ch.SayadiCode}</td>
                            <td className="py-2.5 px-3 tabular-nums">#{formatNumber(ch.ContractID, lang)}</td>
                            <td className="py-2.5 px-3">{ch.BankName}</td>
                            <td className="py-2.5 px-3 font-bold tabular-nums">{formatMoney(ch.Amount, lang)}</td>
                            <td className="py-2.5 px-3 tabular-nums">{formatDate(ch.DueDate, lang)}</td>
                            <td className="py-2.5 px-3"><StatusBadge status={ch.Status} lang={lang} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'catalog' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {products.map((p) => (
                    <div key={p.ProductID} className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3">
                      <div>
                        <p className="font-bold text-sm">{p.ProductName}</p>
                        <p className="text-base font-extrabold text-sky-300 mt-1.5 tabular-nums">{formatMoney(p.CashPrice, lang)}</p>
                      </div>
                      <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                        <p className="text-xs opacity-70 tabular-nums">
                          {p.StockQty > 0 ? (lang === 'fa' ? `موجودی: ${formatNumber(p.StockQty, lang)}` : `Stock: ${p.StockQty}`) : (lang === 'fa' ? 'ناموجود' : 'Out of stock')}
                        </p>
                        <button
                          type="button"
                          disabled={p.StockQty <= 0}
                          onClick={() => openBuyModal(p)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1.5 transition cursor-pointer shrink-0"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          {lang === 'fa' ? 'خرید اقساطی' : 'Buy'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Top Up Modal */}
      <GlassModal open={depositOpen} title={lang === 'fa' ? 'شارژ کیف‌پول من' : 'Top Up My Wallet'} onClose={() => setDepositOpen(false)} maxWidth="max-w-md">
        <form onSubmit={submitDeposit} className="space-y-4 text-xs">
          <div>
            <label className="block mb-1 opacity-75">{t('amount', lang)} ({lang === 'fa' ? 'تومان' : 'Toman'})</label>
            <input required type="number" min={1000} max={500000000} value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" />
          </div>
          <div>
            <label className="block mb-1 opacity-75">{t('description', lang)}</label>
            <input value={depositDesc} onChange={(e) => setDepositDesc(e.target.value)} placeholder={lang === 'fa' ? 'مثلاً افزایش موجودی برای پرداخت قسط' : 'Optional note'} className="glass-input w-full rounded-xl px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDepositOpen(false)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 disabled:opacity-60 cursor-pointer">{t('save', lang)}</button>
          </div>
        </form>
      </GlassModal>

      {/* Purchase Modal */}
      <GlassModal open={!!buyingProduct} title={lang === 'fa' ? `خرید اقساطی — ${buyingProduct?.ProductName || ''}` : `Buy — ${buyingProduct?.ProductName || ''}`} onClose={() => setBuyingProduct(null)} maxWidth="max-w-lg">
        <form onSubmit={submitPurchase} className="space-y-4 text-xs">
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center justify-between gap-2">
            <span className="opacity-75">{lang === 'fa' ? 'قیمت نقدی واحد' : 'Unit Cash Price'}</span>
            <span className="font-extrabold text-sky-300 tabular-nums">{formatMoney(buyingProduct?.CashPrice, lang)}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block mb-1 opacity-75">{t('quantity', lang)}</label>
              <input required type="number" min={1} max={buyingProduct?.StockQty || 1} value={buyQty} onChange={(e) => setBuyQty(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" />
            </div>
            <div>
              <label className="block mb-1 opacity-75">{t('installmentCount', lang)}</label>
              <input required type="number" min={1} max={24} value={buyMonths} onChange={(e) => setBuyMonths(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" />
            </div>
            <div>
              <label className="block mb-1 opacity-75">{t('downPayment', lang)}</label>
              <input required type="number" min={0} max={Math.max(0, buyTotalCash - 1)} value={buyDown} onChange={(e) => setBuyDown(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={buyFromWallet} onChange={(e) => setBuyFromWallet(e.target.checked)} className="accent-emerald-500" />
            <span>{lang === 'fa' ? `کسر پیش‌پرداخت از کیف‌پول من (موجودی: ${formatMoney(profile?.WalletBalance, lang)})` : `Deduct down payment from my wallet (${formatMoney(profile?.WalletBalance, lang)})`}</span>
          </label>
          <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 p-3.5 space-y-1.5 tabular-nums">
            <div className="flex justify-between"><span className="opacity-75">{lang === 'fa' ? 'مبلغ کل نقدی' : 'Cash Subtotal'}</span><span className="font-bold">{formatMoney(buyTotalCash, lang)}</span></div>
            <div className="flex justify-between"><span className="opacity-75">{lang === 'fa' ? 'کارمزد ماهانه فروشگاه' : 'Monthly Rate'}</span><span className="font-bold">۲٫۵٪</span></div>
            <div className="flex justify-between"><span className="opacity-75">{lang === 'fa' ? 'مبلغ نهایی با کارمزد' : 'Final Total'}</span><span className="font-extrabold text-sky-300">{formatMoney(buyFinalTotal, lang)}</span></div>
            <div className="flex justify-between pt-1 border-t border-white/10"><span className="opacity-75">{lang === 'fa' ? 'قسط تقریبی هر ماه' : 'Est. Monthly Payment'}</span><span className="font-extrabold text-emerald-300">{formatMoney(buyPerMonth, lang)}</span></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBuyingProduct(null)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 disabled:opacity-60 cursor-pointer flex items-center gap-1.5">
              <ShoppingCart className="w-3.5 h-3.5" />
              {submitting ? t('loading', lang) : (lang === 'fa' ? 'تأیید و ثبت خرید' : 'Confirm Purchase')}
            </button>
          </div>
        </form>
      </GlassModal>

      {/* Pay Installment Modal */}
      <GlassModal open={!!payingInst} title={lang === 'fa' ? `پرداخت قسط ${payingInst ? formatNumber(payingInst.InstallmentNumber, lang) : ''}` : 'Pay Installment'} onClose={() => setPayingInst(null)} maxWidth="max-w-md">
        <form onSubmit={submitPay} className="space-y-4 text-xs">
          <div>
            <label className="block mb-1 opacity-75">{t('amount', lang)}</label>
            <input required type="number" min={1} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="glass-input w-full rounded-xl px-3 py-2 tabular-nums" dir="ltr" />
          </div>
          <div>
            <label className="block mb-1 opacity-75">{t('paymentMethod', lang)}</label>
            <div className="grid grid-cols-2 gap-2">
              {(['Wallet', 'Cash'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`py-2 rounded-xl font-bold border transition cursor-pointer ${
                    payMethod === m ? 'bg-sky-500/25 border-sky-400/40 text-sky-300' : 'bg-white/5 border-white/10 opacity-75'
                  }`}
                >
                  {m === 'Wallet' ? t('wallet', lang) : t('cash', lang)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayingInst(null)} className="px-4 py-2 rounded-xl bg-white/10 cursor-pointer">{t('cancel', lang)}</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-500 to-emerald-500 disabled:opacity-60 cursor-pointer">{t('payInstallment', lang)}</button>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}