import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, Trash2, X } from 'lucide-react';
import { crmApi } from '../api';

export default function FollowUpsPage() {
  const [followups, setFollowups] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    lead: '',
    Followup_date: new Date().toISOString().slice(0, 10),
    notes: '',
    completed: false,
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [fuRes, leadsRes] = await Promise.all([crmApi.followups(), crmApi.leads()]);
      setFollowups(Array.isArray(fuRes) ? fuRes : fuRes.results || []);
      const leadList = Array.isArray(leadsRes) ? leadsRes : leadsRes.results || [];
      setLeads(leadList);
      if (leadList.length && !form.lead) {
        setForm((prev) => ({ ...prev, lead: leadList[0].id }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    try {
      await crmApi.createFollowUp({
        ...form,
        lead: Number(form.lead),
      });
      setModalOpen(false);
      setForm((prev) => ({ ...prev, notes: '' }));
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleComplete(item) {
    try {
      await crmApi.updateFollowUp(item.id, { completed: !item.completed });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(item) {
    if (!window.confirm('Delete this follow-up?')) return;
    try {
      await crmApi.deleteFollowUp(item.id);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Follow-Ups</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track upcoming sales touchpoints and mark completed activities.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          disabled={!leads.length}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>Schedule Follow-Up</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading follow-ups...</div>
      ) : (
        <div className="space-y-3">
          {followups.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
            >
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() => toggleComplete(item)}
                  className={`mt-0.5 rounded-full p-1.5 transition ${
                    item.completed
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700 hover:bg-emerald-50 hover:text-emerald-600'
                  }`}
                  title="Toggle status"
                >
                  {item.completed ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                </button>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{item.lead_customer_name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                      Lead #{item.lead} ({item.lead_status})
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{item.notes}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                  <Calendar className="h-3.5 w-3.5" />
                  {item.Followup_date}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">Schedule Follow-Up</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Lead</label>
                <select
                  required
                  value={form.lead}
                  onChange={(e) => setForm({ ...form, lead: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      #{l.id} {l.customer_name} ({l.status} - ${l.expected_value})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Date</label>
                <input
                  type="date"
                  required
                  value={form.Followup_date}
                  onChange={(e) => setForm({ ...form, Followup_date: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Notes / Agenda</label>
                <textarea
                  rows={3}
                  required
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Call agenda or next step..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  Save Follow-Up
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
