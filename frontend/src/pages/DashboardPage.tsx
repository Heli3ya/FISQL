import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowUpLeft, ArrowUpRight, Award, CalendarClock, FileText, RefreshCw, ShieldAlert, TrendingUp, Users, Wallet as WalletIcon } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest, ApiError } from '../api/client';
import { ExportButton } from '../components/ExportButton';
import { t } from '../i18n/translations';
import type { DashboardData, Lang, PageKey, Theme } from '../types';
import { formatDate, formatMoney, formatNumber, scoreBarBg, scoreColor } from '../utils/format';

export function DashboardPage({ lang, theme, onNavigate, onSuccess, onError }: { lang: Lang; theme: Theme; onNavigate: (page: PageKey) => void; onSuccess: (msg: string) => void; onError: (msg: string) => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [highlightOverdue, setHighlightOverdue] = useState(false);
  const [tab, setTab] = useState<'ranking' | 'golden' | 'highrisk'>('ranking');
  const overdueRef = useRef<HTMLDivElement | null>(null);

  const load = async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    const started = Date.now();
    try {
      const fresh = await apiRequest<DashboardData>('/api/v1/analytics/dashboard');
      setData(fresh);
      if (manual) onSuccess(lang === 'fa' ? 'اطلاعات داشبورد بروزرسانی شد.' : 'Dashboard refreshed.');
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
  useEffect(() => { load(false); }, []);

  const scrollToOverdue = () => {
    overdueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightOverdue(true);
    setTimeout(() => setHighlightOverdue(false), 1800);
  };

  if (loading && !data) return <div className="glass-panel rounded-2xl p-10 text-center opacity-75">{t('loading', lang)}</div>;
  if (!data) return null;

  const { kpis } = data;
  const chartData = data.cash_flow_forecast.map((r) => ({
    label: `${r.CashYear}/${String(r.CashMonth).padStart(2, '0')}`,
    installments: r.InstallmentInflow,
    checks: r.CheckInflow,
  }));

  const cards = [
    { label: t('totalOpenDebt', lang), value: formatMoney(kpis.TotalOpenDebt, lang), sub: `${formatNumber(kpis.ActiveContracts, lang)} ${t('activeContracts', lang)}`, icon: TrendingUp, tone: 'from-sky-500/25 to-blue-500/10 text-sky-300', hint: t('navContracts', lang), onClick: () => onNavigate('contracts') },
    { label: t('totalWallets', lang), value: formatMoney(kpis.TotalWalletBalance, lang), sub: `${formatNumber(kpis.ActiveCustomers, lang)} / ${formatNumber(kpis.TotalCustomers, lang)} ${t('active', lang)}`, icon: WalletIcon, tone: 'from-emerald-500/25 to-teal-500/10 text-emerald-300', hint: t('navWallets', lang), onClick: () => onNavigate('wallets') },
    { label: t('overdueCount', lang), value: formatNumber(kpis.OverdueInstallmentsCount, lang), sub: formatMoney(kpis.OverdueAmount, lang), icon: AlertTriangle, tone: 'from-rose-500/25 to-orange-500/10 text-rose-300', hint: t('overdueWatchlist', lang), onClick: scrollToOverdue },
    { label: t('upcomingChecks', lang), value: formatNumber(kpis.UpcomingChecks30Days, lang), sub: `${formatNumber(kpis.BouncedChecks, lang)} ${t('bouncedChecks', lang)}`, icon: CalendarClock, tone: 'from-amber-500/25 to-yellow-500/10 text-amber-300', hint: t('navChecks', lang), onClick: () => onNavigate('checks') },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="glass-panel px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 hover:bg-white/10 hover:-translate-y-0.5 transition cursor-pointer group"
            title={t('navCustomers', lang)}
          >
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span>{t('customersTotal', lang)}:</span>
            <b className="tabular-nums">{formatNumber(kpis.TotalCustomers, lang)}</b>
            {lang === 'fa' ? <ArrowUpLeft className="w-3.5 h-3.5 opacity-55 group-hover:opacity-100 group-hover:text-sky-400 transition" /> : <ArrowUpRight className="w-3.5 h-3.5 opacity-55 group-hover:opacity-100 group-hover:text-sky-400 transition" />}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="glass-panel px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 hover:bg-white/10 hover:-translate-y-0.5 transition cursor-pointer group"
            title={t('navAudit', lang)}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t('auditLogs', lang)}:</span>
            <b className="tabular-nums">{formatNumber(kpis.AuditLogsCount, lang)}</b>
            {lang === 'fa' ? <ArrowUpLeft className="w-3.5 h-3.5 opacity-55 group-hover:opacity-100 group-hover:text-emerald-400 transition" /> : <ArrowUpRight className="w-3.5 h-3.5 opacity-55 group-hover:opacity-100 group-hover:text-emerald-400 transition" />}
          </button>
        </div>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={refreshing}
          className="glass-panel px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-white/10 disabled:opacity-60 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing || loading ? 'animate-spin' : ''}`} />{t('refresh', lang)}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          const ArrowIcon = lang === 'fa' ? ArrowUpLeft : ArrowUpRight;
          return (
            <button
              key={c.label}
              type="button"
              onClick={c.onClick}
              title={c.hint}
              className="glass-panel rounded-2xl p-4 text-start w-full min-h-[124px] flex flex-col justify-between gap-3 hover:-translate-y-0.5 hover:border-sky-400/35 hover:bg-white/10 active:translate-y-0 transition-all cursor-pointer group focus:outline-none focus:ring-2 focus:ring-sky-400/40"
            >
              <div className="w-full flex items-center justify-between gap-2">
                <p className="text-xs opacity-75 font-semibold truncate">{c.label}</p>
                <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${c.tone} flex items-center justify-center border border-white/10 shrink-0 group-hover:scale-105 transition-transform`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
              </div>
              <div className="w-full flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-lg xl:text-xl font-extrabold tabular-nums leading-tight truncate">{c.value}</p>
                  <p className="text-xs opacity-65 mt-1 tabular-nums truncate">{c.sub}</p>
                </div>
                <ArrowIcon className="w-4 h-4 opacity-40 group-hover:opacity-100 group-hover:text-sky-400 transition shrink-0 mb-0.5" />
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="glass-panel rounded-2xl p-5 xl:col-span-2">
          <h2 className="text-sm font-bold mb-4">{t('cashFlowTitle', lang)}</h2>
          {chartData.length === 0 ? <div className="h-64 flex items-center justify-center opacity-60 text-sm">{t('noData', lang)}</div> : (
            <div className="h-72 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? 'rgba(148,163,184,0.15)' : 'rgba(15,23,42,0.1)'} />
                  <XAxis dataKey="label" stroke={theme === 'dark' ? '#94a3b8' : '#475569'} fontSize={12} />
                  <YAxis stroke={theme === 'dark' ? '#94a3b8' : '#475569'} fontSize={11} tickFormatter={(v) => `${Math.round(v / 1_000_000)}M`} />
                  <Tooltip contentStyle={{ background: theme === 'dark' ? 'rgba(15,23,42,0.94)' : 'rgba(248,250,252,0.98)', border: theme === 'dark' ? '1px solid rgba(148,163,184,0.22)' : '1px solid rgba(15,23,42,0.14)', borderRadius: 12, color: theme === 'dark' ? '#f8fafc' : '#141e2e', fontSize: 12, boxShadow: '0 8px 24px -8px rgba(15,23,42,0.22)' }} formatter={(value: number) => formatMoney(value, lang)} />
                  <Legend wrapperStyle={{ fontSize: 12, color: theme === 'dark' ? '#e2e8f0' : '#334155' }} />
                  <Bar dataKey="installments" name={t('installments', lang)} fill={theme === 'dark' ? '#38bdf8' : '#0284c7'} radius={[6, 6, 0, 0]} stackId="cf" />
                  <Bar dataKey="checks" name={t('checks', lang)} fill={theme === 'dark' ? '#10b981' : '#0f766e'} radius={[6, 6, 0, 0]} stackId="cf" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-bold mb-4 flex items-center gap-2"><CalendarClock className="w-4 h-4 text-amber-400" />{t('upcomingCalendar', lang)}</h2>
          <div className="space-y-3 max-h-72 overflow-y-auto custom-scroll pe-1">
            {data.upcoming_checks.length === 0 ? <p className="text-xs opacity-60">{t('noData', lang)}</p> : data.upcoming_checks.map((ch) => (
              <div key={ch.CheckID} className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{ch.CustomerName}</p>
                  <p className="text-[11px] opacity-65 tabular-nums mt-0.5">{ch.BankName} • {formatDate(ch.DueDate, lang)}</p>
                </div>
                <div className="text-end shrink-0">
                  <p className="text-xs font-bold text-amber-300 tabular-nums">{formatMoney(ch.Amount, lang)}</p>
                  <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25">{ch.UrgencyLevel}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div ref={overdueRef} className={`glass-panel rounded-2xl p-5 transition-all duration-300 ${highlightOverdue ? 'ring-2 ring-rose-400/60' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-rose-400" />{t('overdueWatchlist', lang)}</h2>
          <ExportButton
            filename="overdue_installments"
            lang={lang}
            rows={data.overdue_installments}
            onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل اقساط معوق (${n} ردیف) آماده شد.` : `Exported ${n} overdue rows.`)}
            columns={[
              { header: t('fullName', lang), value: (o) => o.CustomerName },
              { header: t('mobile', lang), value: (o) => o.CustomerMobile },
              { header: t('guarantor', lang), value: (o) => o.GuarantorName },
              { header: t('dueDate', lang), value: (o) => formatDate(o.DueDate, lang) },
              { header: lang === 'fa' ? 'تاخیر (روز)' : 'Delay (d)', value: (o) => o.DelayDays },
              { header: t('openDebt', lang), value: (o) => o.RemainingAmount },
              { header: lang === 'fa' ? 'جریمه لحظه‌ای' : 'Live Penalty', value: (o) => o.CurrentPenalty },
            ]}
          />
        </div>
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-xs">
            <thead className="opacity-70 border-b border-white/10">
              <tr>
                <th className="py-2.5 px-3 text-start">{t('fullName', lang)}</th>
                <th className="py-2.5 px-3 text-start">{t('mobile', lang)}</th>
                <th className="py-2.5 px-3 text-start">{t('guarantor', lang)}</th>
                <th className="py-2.5 px-3 text-start">{t('dueDate', lang)}</th>
                <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'تاخیر (روز)' : 'Delay (d)'}</th>
                <th className="py-2.5 px-3 text-start">{t('openDebt', lang)}</th>
                <th className="py-2.5 px-3 text-start">{lang === 'fa' ? 'جریمه لحظه‌ای' : 'Live Penalty'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.overdue_installments.length === 0 ? <tr><td colSpan={7} className="py-6 text-center opacity-60">{t('noData', lang)}</td></tr> : data.overdue_installments.map((o) => (
                <tr key={o.InstallmentID} className="hover:bg-white/5 transition">
                  <td className="py-2.5 px-3 font-semibold">{o.CustomerName}</td>
                  <td className="py-2.5 px-3 tabular-nums" dir="ltr">{o.CustomerMobile}</td>
                  <td className="py-2.5 px-3">{o.GuarantorName} <span className="opacity-60 tabular-nums" dir="ltr">({o.GuarantorMobile})</span></td>
                  <td className="py-2.5 px-3 tabular-nums">{formatDate(o.DueDate, lang)}</td>
                  <td className="py-2.5 px-3 text-rose-400 font-bold tabular-nums">{formatNumber(o.DelayDays, lang)}</td>
                  <td className="py-2.5 px-3 tabular-nums">{formatMoney(o.RemainingAmount, lang)}</td>
                  <td className="py-2.5 px-3 text-amber-300 tabular-nums">{formatMoney(o.CurrentPenalty, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setTab('ranking')} className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${tab === 'ranking' ? 'bg-sky-500/25 text-sky-300 border border-sky-400/35' : 'bg-white/5 opacity-75'}`}>{t('cityRanking', lang)}</button>
            <button onClick={() => setTab('golden')} className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${tab === 'golden' ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/35' : 'bg-white/5 opacity-75'}`}><Award className="w-3.5 h-3.5" />{t('goldenCustomers', lang)} ({formatNumber(data.golden_customers.length, lang)})</button>
            <button onClick={() => setTab('highrisk')} className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${tab === 'highrisk' ? 'bg-rose-500/25 text-rose-300 border border-rose-400/35' : 'bg-white/5 opacity-75'}`}><ShieldAlert className="w-3.5 h-3.5" />{t('highRiskCustomers', lang)} ({formatNumber(data.high_risk_customers.length, lang)})</button>
          </div>
          {tab === 'ranking' && (
            <ExportButton
              filename="city_credit_ranking"
              lang={lang}
              rows={data.city_risk_ranking}
              onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل رتبه‌بندی (${n} ردیف) آماده شد.` : `Exported ${n} ranking rows.`)}
              columns={[
                { header: t('city', lang), value: (r) => r.City },
                { header: lang === 'fa' ? 'رتبه شهر' : 'Rank', value: (r) => r.CityCreditRank },
                { header: t('fullName', lang), value: (r) => r.FullName },
                { header: t('creditScore', lang), value: (r) => r.CreditScore },
                { header: t('openDebt', lang), value: (r) => r.OpenDebt },
                { header: t('remainingCredit', lang), value: (r) => r.RemainingCredit },
              ]}
            />
          )}
          {tab === 'golden' && (
            <ExportButton
              filename="golden_customers"
              lang={lang}
              rows={data.golden_customers}
              onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل مشتریان طلایی (${n} ردیف) آماده شد.` : `Exported ${n} golden customers.`)}
              columns={[
                { header: t('fullName', lang), value: (g) => g.FullName },
                { header: t('city', lang), value: (g) => g.City },
                { header: t('creditScore', lang), value: (g) => g.CreditScore },
                { header: lang === 'fa' ? 'تعداد قرارداد' : 'Contracts', value: (g) => g.ContractCount },
              ]}
            />
          )}
          {tab === 'highrisk' && (
            <ExportButton
              filename="high_risk_customers"
              lang={lang}
              rows={data.high_risk_customers}
              onExported={(n) => onSuccess(lang === 'fa' ? `خروجی اکسل مشتریان پرریسک (${n} ردیف) آماده شد.` : `Exported ${n} high-risk customers.`)}
              columns={[
                { header: t('fullName', lang), value: (h) => h.FullName },
                { header: t('city', lang), value: (h) => h.City },
                { header: t('openDebt', lang), value: (h) => h.OpenDebt },
                { header: t('creditScore', lang), value: (h) => h.CreditScore },
              ]}
            />
          )}
        </div>
        <div className="overflow-x-auto custom-scroll">
          {tab === 'ranking' && (
            <table className="w-full text-xs">
              <thead className="opacity-70 border-b border-white/10">
                <tr>
                  <th className="py-2 px-3 text-start">{t('city', lang)}</th>
                  <th className="py-2 px-3 text-start">{lang === 'fa' ? 'رتبه شهر' : 'Rank'}</th>
                  <th className="py-2 px-3 text-start">{t('fullName', lang)}</th>
                  <th className="py-2 px-3 text-start">{t('creditScore', lang)}</th>
                  <th className="py-2 px-3 text-start">{t('openDebt', lang)}</th>
                  <th className="py-2 px-3 text-start">{t('remainingCredit', lang)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.city_risk_ranking.map((r) => (
                  <tr key={r.CustomerID} className="hover:bg-white/5 transition">
                    <td className="py-2 px-3">{r.City}</td>
                    <td className="py-2 px-3 font-bold tabular-nums text-sky-300">#{formatNumber(r.CityCreditRank, lang)}</td>
                    <td className="py-2 px-3 font-semibold">{r.FullName}</td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${scoreBarBg(r.CreditScore)}`} style={{ width: `${r.CreditScore}%` }} /></div>
                        <span className={`font-bold tabular-nums ${scoreColor(r.CreditScore)}`}>{formatNumber(r.CreditScore, lang)}</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 tabular-nums">{formatMoney(r.OpenDebt, lang)}</td>
                    <td className="py-2 px-3 tabular-nums text-emerald-300">{formatMoney(r.RemainingCredit, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'golden' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.golden_customers.length === 0 ? <p className="opacity-60 text-xs">{t('noData', lang)}</p> : data.golden_customers.map((g) => (
                <div key={g.CustomerID} className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-4 flex items-center justify-between">
                  <div><p className="font-bold text-sm">{g.FullName}</p><p className="text-xs opacity-70">{g.City} • {formatNumber(g.ContractCount, lang)} {lang === 'fa' ? 'قرارداد' : 'contracts'}</p></div>
                  <div className="text-emerald-300 font-extrabold text-lg tabular-nums">{formatNumber(g.CreditScore, lang)}</div>
                </div>
              ))}
            </div>
          )}
          {tab === 'highrisk' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.high_risk_customers.length === 0 ? <p className="opacity-60 text-xs">{t('noData', lang)}</p> : data.high_risk_customers.map((h) => (
                <div key={h.CustomerID} className="rounded-xl bg-rose-500/10 border border-rose-400/25 p-4 flex items-center justify-between">
                  <div><p className="font-bold text-sm">{h.FullName}</p><p className="text-xs opacity-70">{h.City}</p></div>
                  <div className="text-end"><p className="text-rose-300 font-bold text-xs tabular-nums">{formatMoney(h.OpenDebt, lang)}</p><p className="text-[11px] opacity-70 tabular-nums">{t('creditScore', lang)}: {formatNumber(h.CreditScore, lang)}</p></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}