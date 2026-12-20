import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import { crmApi } from '../api';
import { useAuth } from '../AuthContext';

function formatMessage(text) {
  return (text || '').split('\n').map((line, i) => (
    <span key={i} className="block">
      {line.split(/(\*\*.*?\*\*)/g).map((part, idx) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={idx}>{part.slice(2, -2)}</strong>
        ) : (
          part
        )
      )}
    </span>
  ));
}

export default function AgentPage() {
  const { user } = useAuth();
  const isAdmin = Boolean(user?.is_superuser);
  const roleLabel = isAdmin ? 'admin' : 'sales';

  const [threadId, setThreadId] = useState(() => `web-${Date.now()}`);
  const [messages, setMessages] = useState([
    {
      sender: 'agent',
      text: isAdmin
        ? `Hello **${user?.username}**! I am your LangGraph CRM Agent (**Admin** role). I can fetch any customer & their leads, add customers, create/assign leads, schedule follow-ups, and send emails to customers.`
        : `Hello **${user?.username}**! I am your LangGraph CRM Agent (**Sales** role). I can look up customers, fetch and update your assigned leads, create leads assigned to you, add follow-ups on your deals, and send emails to customers.`,
      tools: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const quickPrompts = [
    'Fetch customer Divya Nair and show all her leads and follow-ups.',
    'Give me a CRM summary of leads, revenue, and pending follow-ups.',
    ...(isAdmin
      ? [
          'Add a new customer named Rohan Mehta, email rohan@acme.com, phone 9876543210, company Acme Corp, city Mumbai.',
          'Create a Qualified lead for Rahul Kumar worth 45000 assigned to Radhi.',
        ]
      : ['Create a New lead for Priya Sharma worth 30000.']),
    'Add a follow-up for Divya Nair tomorrow with note: Share updated proposal.',
    'Send an email to Divya Nair with subject "Partnership Follow-Up" and a polite check-in message.',
  ];

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setMessages((prev) => [...prev, { sender: 'user', text: trimmed, tools: [] }]);
    setInput('');
    setSending(true);

    try {
      const res = await crmApi.agentChat(trimmed, threadId);
      setMessages((prev) => [
        ...prev,
        {
          sender: 'agent',
          text: res.reply,
          tools: res.tools_used || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'agent',
          text: `Error: ${err.message || 'Unable to reach CRM Agent.'}`,
          tools: [],
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleReset() {
    try {
      const res = await crmApi.agentReset();
      setThreadId(res.thread_id || `web-${Date.now()}`);
      setMessages([
        {
          sender: 'agent',
          text: 'Started a fresh conversation thread. How can I assist with your CRM tasks?',
          tools: [],
        },
      ]);
    } catch {
      setThreadId(`web-${Date.now()}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
            <Sparkles className="h-3.5 w-3.5" />
            <span>LangGraph CRM Assistant</span>
          </div>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">
            CRM AI Agent
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Authenticated natural-language assistant for customers, leads, follow-ups, and email dispatch.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${
              isAdmin
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-sky-50 text-sky-700 ring-sky-200'
            }`}
          >
            {isAdmin ? <ShieldCheck className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
            {isAdmin ? 'Admin: Full Access' : 'Sales: Scoped Access'}
          </span>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>New Chat</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Chat Card */}
        <div className="flex h-[640px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Bot className="h-5 w-5 text-indigo-600" />
              <span>Agent Conversation</span>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
              {roleLabel} &bull; {threadId}
            </span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-5">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                    msg.sender === 'user'
                      ? 'bg-slate-800 text-white'
                      : 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm'
                  }`}
                >
                  {msg.sender === 'user' ? (
                    user?.username?.[0]?.toUpperCase() || 'U'
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'rounded-tr-xs bg-indigo-600 text-white shadow-sm'
                      : 'rounded-tl-xs border border-slate-200 bg-white text-slate-800 shadow-xs'
                  }`}
                >
                  <div className="space-y-1">{formatMessage(msg.text)}</div>
                  {msg.tools?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                      {msg.tools.map((tool) => (
                        <span
                          key={tool}
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200"
                        >
                          <Wrench className="h-3 w-3" />
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                  <Sparkles className="h-4 w-4 animate-spin" />
                </div>
                <div className="rounded-2xl rounded-tl-xs border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-500 shadow-xs">
                  Thinking &amp; running CRM tools...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-end gap-3 border-t border-slate-200 bg-white p-4"
          >
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(input);
                }
              }}
              placeholder="Ask about a customer, add a lead, log a follow-up, or send an email..."
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>Send</span>
            </button>
          </form>
        </div>

        {/* Right Side: RBAC & Prompts */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              <span>Role Permissions ({isAdmin ? 'Admin' : 'Sales'})</span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Fetch Customers &amp; Leads</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                  {isAdmin ? 'All Records' : 'Assigned Leads'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Add Customers</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-bold ${
                    isAdmin ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {isAdmin ? 'Allowed' : 'Admin Only'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Create / Update Leads</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                  {isAdmin ? 'Any Rep' : 'Self Only'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Schedule Follow-Ups</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                  {isAdmin ? 'Any Lead' : 'Own Leads'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Send Customer Emails</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                  Allowed
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Zap className="h-4 w-4 text-amber-500" />
              <span>Quick Prompts</span>
            </div>
            <div className="space-y-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setInput(prompt)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
