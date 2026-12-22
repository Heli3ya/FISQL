import { useState, type FormEvent } from 'react';
import { Globe, Lock, Moon, Sun, User } from 'lucide-react';
import type { AuthUser, Lang, Theme } from '../types';
import { apiRequest, ApiError } from '../api/client';
import { FiSQLLogo } from '../components/FiSQLLogo';
import { t } from '../i18n/translations';

interface Props {
  lang: Lang;
  theme: Theme;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onLogin: (user: AuthUser) => void;
}

export function LoginPage({ lang, theme, onToggleLang, onToggleTheme, onLogin }: Props) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        access_token: string;
        username: string;
        role: 'admin' | 'auditor' | 'customer';
        customer_id?: number | null;
        display_name?: string | null;
      }>(
        '/api/v1/auth/login',
        { method: 'POST', body: JSON.stringify({ username, password }) }
      );
      onLogin({
        token: res.access_token,
        username: res.username,
        role: res.role,
        customer_id: res.customer_id,
        display_name: res.display_name,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.localized(lang) : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative z-10 login-stage">
      <div className="fixed top-5 end-5 flex items-center gap-2 z-20">
        <button onClick={onToggleLang} className="glass-panel px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:scale-105 transition cursor-pointer">
          <Globe className="w-4 h-4 text-sky-400" />
          {lang === 'fa' ? 'EN' : 'فارسی'}
        </button>
        <button onClick={onToggleTheme} className="glass-panel p-2 rounded-xl hover:scale-105 transition cursor-pointer" aria-label="Theme">
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-indigo-600" />}
        </button>
      </div>

      <div className="glass-panel-strong login-card-accent w-full max-w-sm rounded-3xl p-8">
        <div className="flex flex-col items-center text-center mb-7">
          <FiSQLLogo size={72} />
          <div className="text-3xl font-black tracking-tight mt-3.5" dir="ltr">
            <span>Fi</span>
            <span className="brand-sql-text">SQL</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold opacity-80 mb-1.5">{t('username', lang)}</label>
            <div className="relative">
              <User className="w-4 h-4 opacity-50 absolute top-3.5 start-3.5" />
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required className="glass-input w-full rounded-xl py-2.5 ps-10 pe-4 text-sm" autoComplete="username" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold opacity-80 mb-1.5">{t('password', lang)}</label>
            <div className="relative">
              <Lock className="w-4 h-4 opacity-50 absolute top-3.5 start-3.5" />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required className="glass-input w-full rounded-xl py-2.5 ps-10 pe-4 text-sm" autoComplete="current-password" />
            </div>
          </div>
          {error && <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-4 py-2.5 text-xs text-rose-300">{error}</div>}
          <button type="submit" disabled={loading} className="w-full py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-sky-500 via-blue-500 to-emerald-500 hover:brightness-110 transition shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer mt-2">
            {loading ? t('loading', lang) : (lang === 'fa' ? 'ورود' : 'Sign In')}
          </button>
        </form>
      </div>
    </div>
  );
}