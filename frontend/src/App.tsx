import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Globe,
  Clock,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  ReceiptText,
  ShieldCheck,
  Sun,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { setAuthToken, setUnauthorizedHandler } from './api/client';
import { FiSQLLogo } from './components/FiSQLLogo';
import { t, type TranslationKey } from './i18n/translations';
import { AuditPage } from './pages/AuditPage';
import { ChecksPage } from './pages/ChecksPage';
import { ContractsPage } from './pages/ContractsPage';
import { CustomerPortalPage } from './pages/CustomerPortalPage';
import { CustomersPage } from './pages/CustomersPage';
import { DashboardPage } from './pages/DashboardPage';
import { DefenseLabPage } from './pages/DefenseLabPage';
import { HistoryPage } from './pages/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { ProductsPage } from './pages/ProductsPage';
import { WalletsPage } from './pages/WalletsPage';
import type { AuthUser, Lang, PageKey, Theme } from './types';

interface Toast { id: number; type: 'ok' | 'err'; text: string; }

const NAV: { key: PageKey; label: TranslationKey; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'navDashboard', icon: LayoutDashboard },
  { key: 'customers', label: 'navCustomers', icon: Users },
  { key: 'wallets', label: 'navWallets', icon: Wallet },
  { key: 'products', label: 'navProducts', icon: Package },
  { key: 'contracts', label: 'navContracts', icon: ReceiptText },
  { key: 'checks', label: 'navChecks', icon: FileSpreadsheet },
  { key: 'audit', label: 'navAudit', icon: History },
  { key: 'history', label: 'navHistory', icon: Clock },
  { key: 'defense', label: 'navDefense', icon: ShieldCheck },
];

export default function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('fc_lang') as Lang) || 'fa');
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('fc_theme') as Theme) || 'dark');
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = sessionStorage.getItem('fc_auth');
      if (!saved) return null;
      const parsed = JSON.parse(saved) as AuthUser;
      setAuthToken(parsed.token);
      return parsed;
    } catch {
      return null;
    }
  });
  const [page, setPage] = useState<PageKey>('dashboard');
  const [history, setHistory] = useState<PageKey[]>([]);

  const navigateTo = (next: PageKey) => {
    if (next === page) return;
    setHistory((prev) => [...prev.slice(-29), page]);
    setPage(next);
  };

  const goBack = () => {
    if (history.length > 0) {
      const prevPage = history[history.length - 1];
      setHistory((prev) => prev.slice(0, -1));
      setPage(prevPage);
    } else if (page !== 'dashboard') {
      setPage('dashboard');
    }
  };

  const closePage = () => {
    setHistory([]);
    setHistory([]);
    setPage('dashboard');
  };
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    localStorage.setItem('fc_lang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('fc_theme', theme);
  }, [theme]);

  const logout = () => {
    setAuthToken(null);
    sessionStorage.removeItem('fc_auth');
    setHistory([]);
    setPage('dashboard');
    setUser(null);
  };

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, []);

  const pushToast = (type: 'ok' | 'err', text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4500);
  };

  const handleLogin = (auth: AuthUser) => {
    setAuthToken(auth.token);
    sessionStorage.setItem('fc_auth', JSON.stringify(auth));
    setUser(auth);
    setHistory([]);
    setPage('dashboard');
  };

  const isAdmin = user?.role === 'admin';
  const currentNav = NAV.find((n) => n.key === page)!;
  const userInitial = (user?.username?.[0] || 'U').toUpperCase();

  return (
    <div className="min-h-screen relative overflow-x-clip">
      {/* Ambient Glass Orbs */}
      <div className="ambient-orb w-[420px] h-[420px] bg-sky-500 -top-24 -start-24" />
      <div className="ambient-orb w-[380px] h-[380px] bg-emerald-500 bottom-0 end-0" style={{ animationDelay: '-5s' }} />
      <div className="ambient-orb w-[300px] h-[300px] bg-indigo-500 top-1/2 start-1/2" style={{ animationDelay: '-9s' }} />

      {!user ? (
        <LoginPage
          lang={lang}
          theme={theme}
          onToggleLang={() => setLang((l) => (l === 'fa' ? 'en' : 'fa'))}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          onLogin={handleLogin}
        />
      ) : user.role === 'customer' ? (
        <CustomerPortalPage
          user={user}
          lang={lang}
          theme={theme}
          onToggleLang={() => setLang((l) => (l === 'fa' ? 'en' : 'fa'))}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          onLogout={logout}
          onSuccess={(m) => pushToast('ok', m)}
          onError={(m) => pushToast('err', m)}
        />
      ) : (
        <div className="relative z-10 flex min-h-screen p-3 md:p-5 gap-4 max-w-[1600px] mx-auto">
          {/* Desktop Glass Sidebar */}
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
                <p className="text-[11px] opacity-70 truncate mt-1">{t('dbConnected', lang)}</p>
              </div>
            </div>

            <nav className="flex-1 py-4 space-y-1.5 overflow-y-auto custom-scroll">
              {NAV.map((item) => {
                const Icon = item.icon;
                const active = page === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => navigateTo(item.key)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-sky-500/25 to-emerald-500/20 text-sky-300 border border-sky-400/30 shadow-inner'
                        : 'opacity-80 hover:opacity-100 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t(item.label, lang)}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
                <div className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/30 text-sky-300 flex items-center justify-center text-[11px] font-extrabold shrink-0">
                  {userInitial}
                </div>
                <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold truncate" dir="ltr">{user.username}</span>
                  <span className="text-[11px] opacity-65 shrink-0">{isAdmin ? t('roleAdmin', lang) : t('roleAuditor', lang)}</span>
                </div>
              </div>
              <button onClick={logout} className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-400/25 transition cursor-pointer">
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
                  <button onClick={() => setMobileMenu(false)} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button>
                </div>
                <nav className="flex-1 py-4 space-y-1.5 overflow-y-auto">
                  {NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        onClick={() => { navigateTo(item.key); setMobileMenu(false); }}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                          page === item.key ? 'bg-sky-500/25 text-sky-300 border border-sky-400/30' : 'opacity-80 hover:bg-white/5'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {t(item.label, lang)}
                      </button>
                    );
                  })}
                </nav>
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
                    <div className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/30 text-sky-300 flex items-center justify-center text-[11px] font-extrabold shrink-0">
                      {userInitial}
                    </div>
                    <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate" dir="ltr">{user.username}</span>
                      <span className="text-[11px] opacity-65 shrink-0">{isAdmin ? t('roleAdmin', lang) : t('roleAuditor', lang)}</span>
                    </div>
                  </div>
                  <button onClick={logout} className="w-full py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/25 cursor-pointer">{t('signOut', lang)}</button>
                </div>
              </div>
            </div>
          )}

          {/* Main Area */}
          <div className="flex-1 min-w-0 flex flex-col gap-4">
            <header className="glass-panel rounded-3xl px-5 py-3.5 flex items-center justify-between gap-3 sticky top-3 md:top-5 z-30">
              <div className="flex items-center gap-3 min-w-0">
                <button onClick={() => setMobileMenu(true)} className="lg:hidden p-2 rounded-xl bg-white/10 border border-white/10 cursor-pointer" aria-label="Menu">
                  <Menu className="w-5 h-5" />
                </button>

                <div className="min-w-0">
                  <h1 className="text-base md:text-lg font-extrabold truncate">{t(currentNav.label, lang)}</h1>
                  <p className="text-xs opacity-65 hidden sm:block truncate">{isAdmin ? t('appSub', lang) : t('readOnlyWarning', lang)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {page !== 'dashboard' && (
                  <button
                    type="button"
                    onClick={goBack}
                    title={lang === 'fa' ? 'بازگشت به صفحه قبلی' : 'Go back'}
                    aria-label={lang === 'fa' ? 'بازگشت به صفحه قبلی' : 'Go back'}
                    className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {lang === 'fa' ? <ArrowRight className="w-3.5 h-3.5 text-sky-400" /> : <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />}
                    <span className="hidden sm:inline">{lang === 'fa' ? 'بازگشت' : 'Back'}</span>
                  </button>
                )}
                <button
                  onClick={() => setLang((l) => (l === 'fa' ? 'en' : 'fa'))}
                  className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-sky-400" />
                  {lang === 'fa' ? 'English' : 'فارسی'}
                </button>
                <button
                  onClick={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
                  className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 flex items-center justify-center transition cursor-pointer"
                  aria-label="Theme"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-indigo-600" />}
                </button>
                {page !== 'dashboard' && (
                  <button
                    type="button"
                    onClick={closePage}
                    title={lang === 'fa' ? 'بستن صفحه و بازگشت به داشبورد' : 'Close page and return to dashboard'}
                    aria-label={lang === 'fa' ? 'بستن صفحه' : 'Close page'}
                    className="h-9 w-9 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 text-rose-300 flex items-center justify-center transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </header>

            <main className="flex-1 pb-8">
              {page === 'dashboard' && <DashboardPage lang={lang} theme={theme} onNavigate={navigateTo} onSuccess={(m) => pushToast('ok', m)} onError={(m) => pushToast('err', m)} />}
              {page === 'customers' && <CustomersPage lang={lang} isAdmin={isAdmin} onSuccess={(m) => pushToast('ok', m)} onError={(m) => pushToast('err', m)} />}
              {page === 'wallets' && <WalletsPage lang={lang} isAdmin={isAdmin} onSuccess={(m) => pushToast('ok', m)} onError={(m) => pushToast('err', m)} />}
              {page === 'products' && <ProductsPage lang={lang} isAdmin={isAdmin} onSuccess={(m) => pushToast('ok', m)} onError={(m) => pushToast('err', m)} />}
              {page === 'contracts' && <ContractsPage lang={lang} isAdmin={isAdmin} onSuccess={(m) => pushToast('ok', m)} onError={(m) => pushToast('err', m)} />}
              {page === 'checks' && <ChecksPage lang={lang} isAdmin={isAdmin} onSuccess={(m) => pushToast('ok', m)} onError={(m) => pushToast('err', m)} />}
              {page === 'audit' && <AuditPage lang={lang} onSuccess={(m) => pushToast('ok', m)} onError={(m) => pushToast('err', m)} />}
              {page === 'history' && <HistoryPage lang={lang} onSuccess={(m) => pushToast('ok', m)} onError={(m) => pushToast('err', m)} />}
              {page === 'defense' && <DefenseLabPage lang={lang} onError={(m) => pushToast('err', m)} />}
            </main>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-5 end-5 z-[60] space-y-2 max-w-sm w-full px-3 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`glass-panel-strong rounded-2xl px-4 py-3 text-xs font-semibold flex items-start gap-2.5 shadow-2xl border pointer-events-auto ${
              toast.type === 'ok' ? 'border-emerald-400/40 text-emerald-200' : 'border-rose-400/40 text-rose-200'
            }`}
          >
            {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />}
            <span>{toast.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}