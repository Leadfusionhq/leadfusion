'use client';

// Tools > CSV Logs: every list file loaded into the new texting database, with its counts,
// a download of the rejected rows, and Pull (stops anyone from that file who hasn't been texted yet).
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { Download, RefreshCw, Undo2, Upload } from 'lucide-react';
import { RootState } from '@/redux/store';
import axiosWrapper from '@/utils/api';
import { LIST_UPLOAD_API } from '@/utils/apiUrl';

type Row = {
  id: number; name: string; file_name: string; received_at: string; uploaded_by: string | null; status: string; notes: string | null;
  list: string | null; data_type: string | null; supplier: string | null;
  rows_in: number | null; loaded: number | null; new: number | null; fixed: number | null; duplicate: number | null; filtered: number | null; rejected: number | null;
};

const th = 'px-3 py-2 font-medium text-left whitespace-nowrap';
const thr = 'px-3 py-2 font-medium text-right whitespace-nowrap';
const td = 'px-3 py-2 text-gray-700 align-top';
const tdr = 'px-3 py-2 text-gray-700 text-right align-top tabular-nums';
const n = (v: number | null | undefined) => (v === null || v === undefined ? '—' : v.toLocaleString());
const when = (v: string) => new Date(v).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
const STATUS: Record<string, [string, string]> = {
  live: ['Loaded', 'bg-green-100 text-green-800'],
  pulled: ['Pulled', 'bg-gray-200 text-gray-700'],
  replaced: ['Replaced', 'bg-gray-200 text-gray-700'],
  preview: ['Not loaded', 'bg-amber-100 text-amber-800'],
  cancelled: ['Cancelled', 'bg-gray-100 text-gray-500'],
};

export default function UploadLogs() {
  const token = useSelector((s: RootState) => s.auth.token) ?? undefined;
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [all, setAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pulling, setPulling] = useState<Row | null>(null);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const limit = 25;

  const load = useCallback(async () => {
    try {
      setLoading(true); setError('');
      const r = await axiosWrapper('get', LIST_UPLOAD_API.UPLOADS, { page, limit, ...(all ? { all: '1' } : {}) }, token) as { uploads: Row[]; total: number };
      setRows(r.uploads || []); setTotal(r.total || 0);
    } catch (e) {
      setError((e as { message?: string })?.message || 'Could not load the logs');
    } finally {
      setLoading(false);
    }
  }, [page, all, token]);
  useEffect(() => { load(); }, [load]);

  const download = async (r: Row) => {
    try {
      setBusy(r.id);
      const res = await axios.get(LIST_UPLOAD_API.REJECTS.replace(':id', String(r.id)), { headers: { Authorization: `Bearer ${token}` }, responseType: 'blob' });
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rejected rows - ${r.file_name.replace(/\.[^.]+$/, '')}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch { /* toast shows the reason */ } finally {
      setBusy(null);
    }
  };

  const pull = async () => {
    if (!pulling || !why.trim()) return;
    try {
      setBusy(pulling.id);
      await axiosWrapper('post', LIST_UPLOAD_API.PULL.replace(':id', String(pulling.id)), { reason: why.trim() }, token);
      setPulling(null); setWhy('');
      load();
    } catch { /* toast shows the reason */ } finally {
      setBusy(null);
    }
  };

  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">CSV Logs</h1>
          <p className="text-sm text-gray-500 mt-1">Every list file loaded for texting. Pull stops everyone from that file who hasn&apos;t been texted yet; conversations already going carry on.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-600 inline-flex items-center gap-1"><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); setPage(1); }} /> Show files not loaded</label>
          <button onClick={load} className="text-sm text-gray-500 hover:text-gray-800 inline-flex items-center gap-1"><RefreshCw size={14} /> Refresh</button>
          <Link href="/import-csv" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-black text-white text-sm font-semibold"><Upload size={15} /> Upload CSV</Link>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        {error ? <div className="p-6 text-sm text-red-600">{error}</div> : loading ? <div className="p-6 text-sm text-gray-500">Loading...</div> : rows.length === 0 ? (
          <div className="p-6 text-sm text-gray-500">No files loaded yet.</div>
        ) : (
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className={th}>Date</th><th className={th}>File</th><th className={th}>Supplier / list</th><th className={th}>Loaded by</th>
                <th className={thr}>Rows</th><th className={thr}>Loaded</th><th className={thr}>New</th><th className={thr}>Fixed</th><th className={thr}>Duplicate</th><th className={thr}>Rejected</th>
                <th className={th}>Status</th><th className={th}></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => {
                const [label, color] = STATUS[r.status] || [r.status, 'bg-gray-100 text-gray-600'];
                return (
                  <tr key={r.id}>
                    <td className={`${td} whitespace-nowrap`}>{when(r.received_at)}</td>
                    <td className={td}><div className="max-w-[220px] break-words">{r.file_name}</div><div className="text-xs text-gray-400">#{r.id}</div></td>
                    <td className={td}>{r.supplier || '—'}<div className="text-xs text-gray-500">{r.list}{r.data_type ? ` · ${r.data_type}` : ''}</div></td>
                    <td className={td}>{r.uploaded_by || '—'}</td>
                    <td className={tdr}>{n(r.rows_in)}</td>
                    <td className={tdr}>{n(r.loaded)}</td>
                    <td className={tdr}>{n(r.new)}</td>
                    <td className={tdr}>{n(r.fixed)}</td>
                    <td className={tdr}>{n(r.duplicate)}{r.filtered ? <div className="text-xs text-gray-400">+{n(r.filtered)} filtered</div> : null}</td>
                    <td className={tdr}>
                      {n(r.rejected)}
                      {!!r.rejected && (
                        <button onClick={() => download(r)} disabled={busy === r.id} title="Download the rejected rows" className="ml-2 inline-flex items-center text-gray-500 hover:text-gray-900 disabled:opacity-40"><Download size={14} /></button>
                      )}
                    </td>
                    <td className={td}>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${color}`}>{label}</span>
                      {r.status === 'pulled' && r.notes && <div className="text-xs text-gray-400 mt-1 max-w-[200px]">{r.notes}</div>}
                    </td>
                    <td className="px-3 py-2 text-right align-top">
                      {r.status === 'live' && (
                        <button onClick={() => { setPulling(r); setWhy(''); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs"><Undo2 size={13} /> Pull</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 rounded border border-gray-300 disabled:opacity-40">Previous</button>
          <span className="text-gray-600">Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-3 py-1.5 rounded border border-gray-300 disabled:opacity-40">Next</button>
        </div>
      )}

      {pulling && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6 space-y-3">
            <h2 className="text-lg font-semibold text-gray-900">Pull {pulling.file_name}?</h2>
            <p className="text-sm text-gray-600">Everyone from this file who hasn&apos;t been texted yet is stopped. Conversations already going carry on. This can&apos;t be undone from here.</p>
            <textarea className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full h-20" placeholder="Why is it being pulled? (required)" value={why} onChange={(e) => setWhy(e.target.value)} />
            <div className="flex justify-end gap-2">
              <button onClick={() => setPulling(null)} disabled={busy === pulling.id} className="px-4 py-2 rounded-lg border border-gray-300 text-sm">Cancel</button>
              <button onClick={pull} disabled={!why.trim() || busy === pulling.id} className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold disabled:opacity-50">{busy === pulling.id ? 'Pulling...' : 'Pull file'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
