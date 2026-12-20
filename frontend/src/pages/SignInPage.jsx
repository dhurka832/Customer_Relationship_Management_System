import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../AuthContext';

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    username: 'Admin',
    password: 'Dhurka@345',
    badge: 'Full CRM + Agent Access',
    color: 'from-emerald-500/20 to-teal-500/10 border-emerald-400/30 text-emerald-200',
    icon: ShieldCheck,
  },
  {
    role: 'Sales',
    username: 'Radhi',
    password: 'Radhi@345',
    badge: 'Assigned Pipeline + Agent',
    color: 'from-sky-500/20 to-indigo-500/10 border-sky-400/30 text-sky-200',
    icon: UserCheck,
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
    <div className="flex min-h-screen items-center justify-center bg-slate-950 bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.22),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.14),_transparent_50%)] p-4 sm:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-slate-900/85 shadow-2xl backdrop-blur-xl lg:grid-cols-12">
        {/* Showcase Panel */}
        <div className="flex flex-col justify-between border-b border-white/10 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 p-8 text-white lg:col-span-6 lg:border-b-0 lg:border-r lg:p-10">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30">
                <Layers className="h-5 w-5" />
              </div>
              <span className="text-xl font-extrabold tracking-tight">CRM</span>
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300 ring-1 ring-indigo-400/30">
                React + LangGraph
              </span>
            </div>

            <h1 className="mt-8 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Close deals faster with{' '}
              <span className="bg-gradient-to-r from-indigo-400 to-emerald-400 bg-clip-text text-transparent">
                role-aware AI.
              </span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Unified React workspace for customer dossiers, pipeline deals, follow-ups, and an
              authenticated LangGraph CRM agent with strict Admin &amp; Sales role enforcement.
            </p>

            {/* Demo Credentials Panel */}
            <div className="mt-7 rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-300">
                <KeyRound className="h-4 w-4" />
                <span>Demo Credentials (Click to Sign In)</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {DEMO_ACCOUNTS.map((demo) => {
                  const Icon = demo.icon;
                  return (
                    <button
                      key={demo.role}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoLogin(demo)}
                      className={`group flex w-full items-center justify-between rounded-xl border bg-gradient-to-r p-3.5 text-left transition hover:scale-[1.01] hover:brightness-110 disabled:opacity-60 ${demo.color}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-black/25">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 text-sm font-bold text-white">
                            <span>{demo.role} Role</span>
                            <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px]">
                              {demo.username} / {demo.password}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-300">{demo.badge}</div>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 opacity-70 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 text-xs text-slate-400">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            <span>Sign in is required before accessing the CRM AI Agent or customer records.</span>
          </div>
        </div>

        {/* Auth Form Panel */}
        <div className="flex flex-col justify-center bg-white p-8 text-slate-900 lg:col-span-6 lg:p-10">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {mode === 'login' ? 'Welcome back' : 'Create Sales Account'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'login'
                  ? 'Sign in with your Admin or Sales credentials.'
                  : 'New accounts are registered with the Sales role.'}
              </p>
            </div>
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
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username (e.g. Admin or Radhi)"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-10 text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password2}
                    onChange={(e) => setPassword2(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <span>{submitting ? 'Signing in...' : mode === 'login' ? 'Sign In to Workspace' : 'Create Sales Account'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-600">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('register');
                  }}
                  className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  Create account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('login');
                  }}
                  className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
