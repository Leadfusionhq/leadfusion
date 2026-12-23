'use client';

// Admin: every buyer's CRM webhook deliveries; failed ones can be resent. Dec 23 2026.
import { useCallback, useEffect, useState } from 'react';
import axiosWrapper from '@/utils/api';
import { LF_ADMIN_API } from '@/utils/apiUrl';
import { PageShell, useToken, btn } from '@/components/lf-admin/LfTable';

type Row = {
  _id: string; lead_id?: string; campaign_code?: string; url?: string; status: string; attempts: number;
  last_status_code?: number; last_error?: string; last_response?: string; last_ms?: number; next_attempt_at?: string;
  resent_by?: string; createdAt: string; updatedAt: string; user?: { name?: string; email?: string; companyName?: string };
};
const VIEWS: [string, string][] = [['problems', 'Failed or retrying'], ['failed', 'Failed'], ['success', 'Delivered'], ['all', 'All']];
const et = (s?: string) => (s ? new Date(s).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET' : '—');

export default function CrmDeliveriesPage() {
  const token = useToken();
  const [view, setView] = useState('problems');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setRows(null);
    try {
      const r = (await axiosWrapper('get', LF_ADMIN_API.CRM_DELIVERIES, { status: view }, token)) as { rows?: Row[]; total?: number; data?: { rows: Row[]; total: number } };
      setRows(r?.rows || r?.data?.rows || []); setTotal(r?.total || r?.data?.total || 0);
    } catch { setRows([]); }
  }, [view, token]);
  useEffect(() => { load(); }, [load]);

  const resend = async (id: string) => {
    setBusy(id); setMsg('');
    try {
      const r = (await axiosWrapper('post', LF_ADMIN_API.CRM_RESEND.replace(':id', id), {}, token)) as { message?: string };
      setMsg(r?.message || 'Done');
    } catch (e) { setMsg((e as { message?: string })?.message || 'Resend failed'); }
    finally { setBusy(null); load(); }
  };

  return (
    <PageShell title="CRM Deliveries" sub="Leads sent to buyers' CRM webhooks (Campaign > Delivery Settings > CRM Integration). Failures retry on their own after 1, 5 and 30 minutes; after that they wait here for a Resend. A failed delivery never undoes the lead or the charge.">
      <div className="flex flex-wrap gap-1 items-center">
        {VIEWS.map(([k, l]) => (
          <button key={k} className={`${btn} ${view === k ? 'bg-blue-50 border-blue-400 text-blue-800' : ''}`} onClick={() => setView(k)}>{l}</button>
        ))}
        <button className={btn} onClick={load}>Refresh</button>
        <span className="text-xs text-gray-500 ml-2">{rows ? `${total} total` : ''}</span>
      </div>
      {msg && <div className="text-sm text-gray-800">{msg}</div>}
      <div className="overflow-x-auto bg-white border rounded">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>{['Last try', 'Buyer', 'Campaign', 'Lead', 'Result', 'HTTP', 'Tries', 'Next try', 'Error / response', ''].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows === null && <tr><td colSpan={10} className="px-3 py-3 text-gray-500">Loading…</td></tr>}
            {rows?.length === 0 && <tr><td colSpan={10} className="px-3 py-3 text-gray-500">Nothing here.</td></tr>}
            {rows?.map((r) => (
              <tr key={r._id} className="border-t align-top">
                <td className="px-3 py-2 whitespace-nowrap">{et(r.updatedAt)}</td>
                <td className="px-3 py-2">{r.user?.companyName || r.user?.name || '—'}<div className="text-xs text-gray-500">{r.user?.email}</div></td>
                <td className="px-3 py-2">{r.campaign_code}</td>
                <td className="px-3 py-2">{r.lead_id}</td>
                <td className={`px-3 py-2 ${r.status === 'success' ? 'text-green-700' : r.status === 'failed' ? 'text-red-700' : 'text-amber-700'}`}>{r.status === 'retrying' ? 'Will retry' : r.status}{r.resent_by ? <div className="text-xs text-gray-500">resent by {r.resent_by}</div> : null}</td>
                <td className="px-3 py-2">{r.last_status_code ?? '—'}</td>
                <td className="px-3 py-2">{r.attempts}</td>
                <td className="px-3 py-2 whitespace-nowrap">{r.status === 'retrying' ? et(r.next_attempt_at) : '—'}</td>
                <td className="px-3 py-2 max-w-[360px]">
                  <div className="break-words">{r.last_error || ''}</div>
                  {r.last_response && <details className="text-xs"><summary className="cursor-pointer text-gray-500">Response</summary><pre className="whitespace-pre-wrap break-words">{r.last_response}</pre></details>}
                  <div className="text-xs text-gray-400 break-all">{r.url}</div>
                </td>
                <td className="px-3 py-2">
                  {r.status !== 'success' && r.status !== 'sending' && (
                    <button className={btn} disabled={busy === r._id} onClick={() => resend(r._id)}>{busy === r._id ? 'Sending…' : 'Resend'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}
