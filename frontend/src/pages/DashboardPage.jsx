import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlarmClock,
  ArrowUpRight,
  CheckCircle2,
  DollarSign,
  GitBranch,
  Sparkles,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { crmApi } from '../api';
import { useAuth } from '../AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    crmApi
      .dashboard()
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm font-medium text-slate-500">
        Loading executive metrics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-medium text-rose-700">
        {error}
      </div>
    );
  }

  const isAdmin = Boolean(data?.is_admin);
  const winRate =
    data?.total_leads > 0 ? Math.round((data.won_leads / data.total_leads) * 100) : 0;

  const kpis = [
    ...(isAdmin
      ? [
          {
            label: 'Total Customers',
            value: data.total_customers,
            badge: 'Accounts',
            icon: Users,
            tone: 'bg-indigo-50 text-indigo-600 ring-indigo-200',
          },
        ]
      : []),
    {
      label: isAdmin ? 'Total Leads' : 'My Assigned Leads',
      value: data.total_leads,
      badge: 'Pipeline',
      icon: GitBranch,
      tone: 'bg-sky-50 text-sky-600 ring-sky-200',
    },
    {
      label: 'Won Deals',
      value: data.won_leads,
      badge: 'Closed',
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600 ring-emerald-200',
    },
    {
      label: 'Lost Opportunities',
      value: data.lost_leads,
      badge: 'Lost',
      icon: XCircle,
      tone: 'bg-rose-50 text-rose-600 ring-rose-200',
    },
    {
      label: 'Active Follow-Ups',
      value: data.active_followups,
      badge: 'Pending',
      icon: AlarmClock,
      tone: 'bg-amber-50 text-amber-600 ring-amber-200',
    },
    {
      label: 'Potential Revenue',
      value: `$${Number(data.potential_revenue || 0).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      badge: 'Valuation',
      icon: DollarSign,
      tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back, {user?.username}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'Full organization pipeline, customer directory, and AI CRM automation.'
              : 'Your assigned sales pipeline, scheduled follow-ups, and AI assistant.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/agent"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-600/25 transition hover:brightness-110"
          >
            <Sparkles className="h-4 w-4" />
            <span>Open CRM AI Agent</span>
          </Link>
          <Link
            to="/leads"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <span>View Pipeline</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${item.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  {item.badge}
                </span>
              </div>
              <div className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {item.label}
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
                {item.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pipeline Conversion + Pending Follow-Ups */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <TrendingUp className="h-5 w-5 text-indigo-600" />
              <span>Pipeline Conversion Rate</span>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
              {winRate}% Win Rate
            </span>
          </div>
          <p className="mt-3 text-sm text-slate-500">
            Ratio of closed-won deals across your visible pipeline ({data.won_leads} won of{' '}
            {data.total_leads} total).
          </p>
          <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${winRate}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs font-medium text-slate-400">
            <span>0% Initial</span>
            <span>50% Target</span>
            <span>100% Closed</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <AlarmClock className="h-5 w-5 text-amber-500" />
              <span>Upcoming Follow-Ups</span>
            </div>
            <Link to="/followups" className="text-xs font-bold text-indigo-600 hover:underline">
              Manage all
            </Link>
          </div>
          {data.pending_followups?.length ? (
            <div className="divide-y divide-slate-100">
              {data.pending_followups.map((f) => (
                <div key={f.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{f.lead_customer_name}</div>
                    <div className="text-xs text-slate-500">{f.notes}</div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-amber-50 px-2.5 py-1 font-mono text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                    {f.Followup_date}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No pending follow-ups right now.</p>
          )}
        </div>
      </div>
    </div>
  );
}
