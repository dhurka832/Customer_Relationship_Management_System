import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../AuthContext';

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    username: 'Admin',
    password: 'Dhurka@345',
    badge: 'Full CRM & SMTP Access',
    ring: 'hover:border-emerald-400/50 hover:bg-emerald-500/10',
    iconBg: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
    icon: ShieldCheck,
  },
  {
    role: 'Sales',
    username: 'Radhi',
    password: 'Radhi@345',
    badge: 'Assigned Pipeline & SMTP',
    ring: 'hover:border-sky-400/50 hover:bg-sky-500/10',
    iconBg: 'bg-sky-500/15 text-sky-300 ring-sky-400/30',
    icon: UserCheck,
  },
];

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: 'Role-Based Security',
    desc: 'Strict Admin & Sales scoping across every API endpoint.',
  },
  {
    icon: Mail,
    title: 'Direct SMTP Outreach',
    desc: 'Send customer emails and auto-log completed follow-ups.',
  },
  {
    icon: BarChart3,
    title: 'Pipeline Clarity',
    desc: 'Track leads, conversion rates, and upcoming tasks in one view.',
  },
];

export default function SignInPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const passwordChecks = useMemo(
    () => [
      { label: 'At least 6 characters', ok: password.length >= 6 },
      { label: 'One uppercase letter', ok: /[A-Z]/.test(password) },
      { label: 'One number', ok: /[0-9]/.test(password) },
      { label: 'One special (!@#$%^&*)', ok: /[!@#$%^&*]/.test(password) },
    ],
    [password],
  );

  const passwordsMatch = password2.length > 0 && password === password2;

  function switchMode(nextMode) {
    setError('');
    setMode(nextMode);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(username, password);
      } else {
        await register(username, password, password2);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(demo) {
    setMode('login');
    setUsername(demo.username);
    setPassword(demo.password);
    setError('');
    setSubmitting(true);
    try {
      await login(demo.username, demo.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 p-4 sm:p-8">
      {/* Ambient background glow + subtle grid */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.28),_transparent_48%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.18),_transparent_48%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-slate-900/80 shadow-2xl shadow-black/40 backdrop-blur-2xl lg:grid-cols-12">
        {/* Left Brand & Showcase Panel */}
        <div className="flex flex-col justify-between border-b border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-indigo-950/60 p-7 text-white sm:p-9 lg:col-span-6 lg:border-b-0 lg:border-r lg:p-10">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30 ring-1 ring-white/20">
                <Layers className="h-5 w-5" />
              </div>
              <span className="text-xl font-extrabold tracking-tight">PulseCRM</span>
              <span className="rounded-full border border-indigo-400/25 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                React + Django
              </span>
            </div>

            <h1 className="mt-8 text-3xl font-extrabold leading-[1.15] tracking-tight sm:text-4xl">
              Manage relationships.{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
                Close deals faster.
              </span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              A clean, modern CRM workspace for customer accounts, sales pipelines, follow-up
              scheduling, and direct SMTP email outreach.
            </p>

            {/* Feature Highlights */}
            <div className="mt-7 space-y-3">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl border border-white/5 bg-white/[0.03] px-3.5 py-2.5"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-400/20">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-100">{item.title}</div>
                      <div className="text-xs text-slate-400">{item.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Demo Credentials */}
          <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="mb-2.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
              <KeyRound className="h-3.5 w-3.5" />
              <span>One-Click Demo Access</span>
            </div>
            <div className="grid gap-2.5">
              {DEMO_ACCOUNTS.map((demo) => {
                const Icon = demo.icon;
                return (
                  <button
                    key={demo.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin(demo)}
                    className={`group flex w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3.5 py-2.5 text-left transition ${demo.ring} disabled:opacity-60`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-lg ring-1 ${demo.iconBg}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-white">
                          <span>{demo.role}</span>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-200">
                            {demo.username} / {demo.password}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{demo.badge}</div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-white" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Authentication Form Panel */}
        <div className="flex flex-col justify-center bg-white p-7 text-slate-900 sm:p-9 lg:col-span-6 lg:p-11">
          {/* Segmented Mode Toggle */}
          <div className="mb-7 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/70'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/70'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Register
            </button>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === 'login'
                ? 'Enter your credentials to access your CRM workspace.'
                : 'New accounts are automatically assigned the Sales role.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username (e.g. Admin or Radhi)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'Enter password' : 'Create a strong password'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-11 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-100 bg-slate-50 p-3">
                  {passwordChecks.map((rule) => (
                    <div
                      key={rule.label}
                      className={`flex items-center gap-1.5 text-[11px] font-medium transition ${
                        rule.ok ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                          rule.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200/80'
                        }`}
                      >
                        <Check className="h-2.5 w-2.5" />
                      </span>
                      <span>{rule.label}</span>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={password2}
                      onChange={(e) => setPassword2(e.target.value)}
                      placeholder="Re-enter password"
                      className={`w-full rounded-xl border bg-slate-50 py-3 pl-10 pr-10 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-4 ${
                        password2.length === 0
                          ? 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/10'
                          : passwordsMatch
                            ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/10'
                            : 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/10'
                      }`}
                    />
                    {passwordsMatch && (
                      <Check className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" />
                    )}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:brightness-110 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === 'login' ? 'Signing in...' : 'Creating account...'}</span>
                </>
              ) : (
                <>
                  <span>
                    {mode === 'login' ? 'Sign In to Workspace' : 'Create Sales Account'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === 'login' ? (
              <>
                New to PulseCRM?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  Sign in instead
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
