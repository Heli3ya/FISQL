import { useState } from 'react';
import { Ban, CheckCircle2, CopyX, Play, RotateCcw, ShieldAlert, ShieldCheck, Syringe } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { t } from '../i18n/translations';
import type { DefenseResult, Lang } from '../types';

export function DefenseLabPage({ lang, onError }: { lang: Lang; onError: (msg: string) => void }) {
  const [sqliPayload, setSqliPayload] = useState("' OR 1=1 --");
  const [results, setResults] = useState<Record<string, DefenseResult>>({});
  const [running, setRunning] = useState<string | null>(null);

  const run = async (key: string, path: string, body: object = {}) => {
    setRunning(key);
    try {
      const res = await apiRequest<DefenseResult>(path, { method: 'POST', body: JSON.stringify(body) });
      setResults((prev) => ({ ...prev, [key]: res }));
    } catch (err) {
      onError(err instanceof ApiError ? err.localized(lang) : String(err));
    } finally {
      setRunning(null);
    }
  };

  const scenarios = [
    { key: 'delete', titleFa: '۱. قفل ضدحذف سند مالی', titleEn: '1. Anti-Delete Trigger (INSTEAD OF DELETE)', descFa: 'تلاش برای حذف یک قرارداد واقعی تا محافظ امنیتی ۵۰۰۰۱ فعال شود و هیچ داده‌ای پاک نشود.', descEn: 'Attempts DELETE on a live contract so trigger 50001 blocks it with 0 rows lost.', icon: Ban, path: '/api/v1/defense/test-prevent-delete' },
    { key: 'dup', titleFa: '۲. جلوگیری از ثبت چک صیادی تکراری', titleEn: '2. Duplicate 16-Digit Sayadi Code (UNIQUE)', descFa: 'تلاش برای ثبت یک شناسه ۱۶ رقمی تکراری و دریافت پیام خطای امن بدون ازکارافتادن سیستم.', descEn: 'Attempts inserting an existing 16-digit Sayadi code and handles 409 gracefully.', icon: CopyX, path: '/api/v1/defense/test-duplicate-check' },
    { key: 'bounced', titleFa: '۳. منع خرید برای مشتری با چک برگشتی', titleEn: '3. Blocked/Bounced Customer Purchase Guard', descFa: 'تلاش برای ثبت قرارداد جدید برای مشتری دارای چک برگشتی تا سامانه آن را مسدود کند.', descEn: 'Attempts creating a contract for a bounced-check customer; SP blocks it.', icon: ShieldAlert, path: '/api/v1/defense/test-bounced-check-block' },
    { key: 'rollback', titleFa: '۴. تست برگشت خودکار تراکنش کیف‌پول', titleEn: '4. ACID Wallet Insufficient-Balance ROLLBACK', descFa: 'تلاش برای پرداخت قسط از کیف‌پول کم‌موجودی؛ بررسی یکسانی مانده و وضعیت قبل و بعد.', descEn: 'Attempts paying an installment from an underfunded wallet; verifies full rollback.', icon: RotateCcw, path: '/api/v1/defense/test-wallet-rollback' },
  ];

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-5 flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0"><ShieldCheck className="w-6 h-6 text-emerald-300" /></div>
        <div>
          <h2 className="text-base font-extrabold">{t('defenseTitle', lang)}</h2>
          <p className="text-xs opacity-75 mt-1">{t('defenseSubtitle', lang)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {scenarios.map((s) => {
          const Icon = s.icon;
          const r = results[s.key];
          return (
            <div key={s.key} className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center shrink-0"><Icon className="w-5 h-5 text-sky-300" /></div>
                <div>
                  <h3 className="text-sm font-bold">{lang === 'fa' ? s.titleFa : s.titleEn}</h3>
                  <p className="text-xs opacity-70 mt-1">{lang === 'fa' ? s.descFa : s.descEn}</p>
                </div>
              </div>
              {r && (
                <div className={`rounded-xl p-3.5 text-xs border ${r.passed ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200' : 'bg-rose-500/10 border-rose-400/30 text-rose-200'}`}>
                  <div className="flex items-center justify-between font-bold mb-1">
                    <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />{r.passed ? t('testPassed', lang) : t('testFailed', lang)}</span>
                    {r.sql_error_number ? <span className="font-mono text-[11px] opacity-80">SQL #{r.sql_error_number}</span> : null}
                  </div>
                  <p>{lang === 'fa' ? r.message_fa : r.message_en}</p>
                </div>
              )}
              <button onClick={() => run(s.key, s.path)} disabled={running === s.key} className="self-start px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-indigo-500 hover:brightness-110 transition flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">
                <Play className="w-3.5 h-3.5" />{running === s.key ? t('loading', lang) : t('runTest', lang)}
              </button>
            </div>
          );
        })}

        <div className="glass-panel rounded-2xl p-5 lg:col-span-2 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center shrink-0"><Syringe className="w-5 h-5 text-amber-300" /></div>
            <div>
              <h3 className="text-sm font-bold">{lang === 'fa' ? '۵. تست نفوذ SQL Injection با کوئری پارامتریک' : '5. SQL Injection Penetration Probe (Parameterized)'}</h3>
              <p className="text-xs opacity-70 mt-1">{lang === 'fa' ? 'عبارت مخرب دلخواه را وارد کنید تا ببینید تمام کوئری‌ها فقط از پارامتر ? استفاده می‌کنند.' : 'Enter any malicious payload to confirm strict parameterized binding.'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <input value={sqliPayload} onChange={(e) => setSqliPayload(e.target.value)} className="glass-input flex-1 min-w-[220px] rounded-xl px-4 py-2.5 text-xs font-mono" dir="ltr" />
            <button onClick={() => run('sqli', '/api/v1/defense/test-sql-injection', { payload: sqliPayload })} disabled={running === 'sqli'} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-500 to-rose-500 flex items-center gap-1.5 cursor-pointer">
              <Play className="w-3.5 h-3.5" />{t('runTest', lang)}
            </button>
          </div>
          {results.sqli && (
            <div className={`rounded-xl p-3.5 text-xs border ${results.sqli.passed ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200' : 'bg-rose-500/10 border-rose-400/30 text-rose-200'}`}>
              <b>{results.sqli.passed ? t('testPassed', lang) : t('testFailed', lang)}</b> — {lang === 'fa' ? results.sqli.message_fa : results.sqli.message_en}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}