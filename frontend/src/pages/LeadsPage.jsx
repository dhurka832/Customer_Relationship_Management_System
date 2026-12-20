import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { crmApi } from '../api';
import { useAuth } from '../AuthContext';

const LEAD_STAGES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost'];

const STAGE_STYLES = {
  New: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Contacted: 'bg-sky-50 text-sky-700 ring-sky-200',
  Qualified: 'bg-violet-50 text-violet-700 ring-violet-200',
  Proposal: 'bg-amber-50 text-amber-700 ring-amber-200',
  Won: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Lost: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export default function LeadsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = Boolean(user?.is_superuser);

  const [leads, setLeads] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [form, setForm] = useState({
    customer: '',
    assigned_to: '',
    status: 'New',
    expected_value: '',
  });
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [leadsRes, custRes, usersRes] = await Promise.all([
        crmApi.leads(),
        crmApi.customers(),
        crmApi.users(),
      ]);
      setLeads(Array.isArray(leadsRes) ? leadsRes : leadsRes.results || []);
      setCustomers(Array.isArray(custRes) ? custRes : custRes.results || []);
      setUsers(Array.isArray(usersRes) ? usersRes : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = leads.filter((l) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (l.customer_name || '').toLowerCase().includes(q) ||
      (l.assigned_to_username || '').toLowerCase().includes(q);
    const matchesStage = !stageFilter || l.status === stageFilter;
    return matchesSearch && matchesStage;
  });

  function openCreate() {
    setEditingLead(null);
    setForm({
      customer: customers[0]?.id || '',
      assigned_to: isAdmin ? '' : user?.id || '',
      status: 'New',
      expected_value: '25000',
    });
    setModalOpen(true);
  }

  function openEdit(lead) {
    setEditingLead(lead);
    setForm({
      customer: lead.customer,
      assigned_to: lead.assigned_to || '',
      status: lead.status,
      expected_value: lead.expected_value,
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        customer: Number(form.customer),
        status: form.status,
        expected_value: Number(form.expected_value),
        assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
      };
      if (editingLead) {
        await crmApi.updateLead(editingLead.id, payload);
      } else {
        await crmApi.createLead(payload);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(lead) {
    if (!window.confirm(`Delete Lead #${lead.id} for ${lead.customer_name}?`)) return;
    try {
      await crmApi.deleteLead(lead.id);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Leads &amp; Sales Pipeline
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'View and manage every deal across your sales team.'
              : 'Viewing and managing leads assigned to you.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>Create Lead</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer or assigned rep..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-500"
        >
          <option value="">All Stages</option>
          {LEAD_STAGES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <span className="text-xs font-semibold text-slate-500">{filtered.length} lead(s)</span>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading pipeline...</div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Stage</th>
                  <th className="px-5 py-3.5">Expected Value</th>
                  <th className="px-5 py-3.5">Assigned Rep</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{lead.customer_name}</div>
                      <div className="text-xs text-slate-500">{lead.customer_company}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${
                          STAGE_STYLES[lead.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {lead.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-800">
                      ${Number(lead.expected_value).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{lead.assigned_to_username}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/email?customer_id=${lead.customer}`)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>Email</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(lead)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          title="Edit Lead"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(lead)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Delete Lead"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingLead ? `Update Lead #${editingLead.id}` : 'Create Lead'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Customer</label>
                <select
                  required
                  value={form.customer}
                  onChange={(e) => setForm({ ...form, customer: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.company})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Stage</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  >
                    {LEAD_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Expected Value ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.expected_value}
                    onChange={(e) => setForm({ ...form, expected_value: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              {isAdmin && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Assigned Rep</label>
                  <select
                    value={form.assigned_to}
                    onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.username} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}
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
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  {saving ? 'Saving...' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
