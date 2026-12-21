import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Send, CheckCircle2 } from 'lucide-react';
import { crmApi } from '../api';

export default function EmailPage() {
  const [searchParams] = useSearchParams();
  const preCustomerId = searchParams.get('customer_id') || '';

  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState(preCustomerId);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [logFollowup, setLogFollowup] = useState(true);

  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    crmApi
      .customers()
      .then((data) => {
        const list = Array.isArray(data) ? data : data.results || [];
        setCustomers(list);
        if (preCustomerId) {
          const found = list.find((c) => String(c.id) === String(preCustomerId));
          if (found) {
            setRecipientEmail(found.email);
          }
        } else if (list.length) {
          setCustomerId(String(list[0].id));
          setRecipientEmail(list[0].email);
        }
      })
      .catch((err) => setError(err.message));
  }, [preCustomerId]);

  function handleCustomerChange(id) {
    setCustomerId(id);
    const found = customers.find((c) => String(c.id) === String(id));
    if (found) {
      setRecipientEmail(found.email);
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    setSending(true);
    setError('');
    setSuccess('');

    try {
      const res = await crmApi.sendEmail({
        customer_id: customerId ? Number(customerId) : null,
        recipient_email: recipientEmail,
        subject,
        message,
        log_followup: logFollowup,
      });
      setSuccess(res.message || `Email sent successfully to ${recipientEmail}!`);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">
          Send Email via SMTP
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Send professional emails directly to customers and optionally log them as completed follow-ups.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSend} className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Select Customer (Optional)</label>
            <select
              value={customerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">-- Custom Recipient --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Recipient Email *</label>
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="client@example.com"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Subject *</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Proposal Follow-Up & Next Steps"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Message *</label>
          <textarea
            rows={6}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your email message here..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 pt-1">
          <input
            type="checkbox"
            id="log_followup"
            checked={logFollowup}
            onChange={(e) => setLogFollowup(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <label htmlFor="log_followup" className="text-xs font-semibold text-slate-700">
            Automatically log this email as a completed follow-up on the customer's lead
          </label>
        </div>

        <div className="flex justify-end pt-3">
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>{sending ? 'Sending via SMTP...' : 'Send Email'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
