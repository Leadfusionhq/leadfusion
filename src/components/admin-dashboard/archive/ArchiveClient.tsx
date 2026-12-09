'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { Archive, RotateCcw, RefreshCw, AlertTriangle } from 'lucide-react';
import { RootState } from '@/redux/store';
import axiosWrapper from '@/utils/api';
import { ARCHIVE_API } from '@/utils/apiUrl';

type Owner = { _id: string; name?: string; email?: string } | null;
type ArchUser = { _id: string; name: string; email: string; companyName?: string; createdAt: string; archivedAt?: string };
type ArchCampaign = {
  _id: string; name: string; campaign_id?: string; status: string; archivePrevStatus?: string;
  createdAt: string; archivedAt?: string; user_id?: Owner;
};

const fmt = (v?: string) =>
  v ? new Date(v).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'America/New_York' }) : '—';
const errMessage = (err: unknown, fallback: string) => (err as { message?: string })?.message || fallback;

const th = 'px-4 py-2 font-medium text-left';
const td = 'px-4 py-2 text-gray-700';

export default function ArchiveClient() {
  const token = useSelector((state: RootState) => state.auth.token) ?? undefined;
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<{ users: ArchUser[]; campaigns: ArchCampaign[]; inactiveDays: number }>({ users: [], campaigns: [], inactiveDays: 90 });
  const [archived, setArchived] = useState<{ users: ArchUser[]; campaigns: ArchCampaign[] }>({ users: [], campaigns: [] });
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [p, a] = await Promise.all([
        axiosWrapper('get', ARCHIVE_API.PREVIEW, undefined, token) as Promise<{ users: ArchUser[]; campaigns: ArchCampaign[]; inactiveDays: number }>,
        axiosWrapper('get', ARCHIVE_API.LIST, undefined, token) as Promise<{ users: ArchUser[]; campaigns: ArchCampaign[] }>,
      ]);
      setPreview({ users: p?.users || [], campaigns: p?.campaigns || [], inactiveDays: p?.inactiveDays || 90 });
      setArchived({ users: a?.users || [], campaigns: a?.campaigns || [] });
    } catch (err) {
      toast.error(errMessage(err, 'Failed to load archive data'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const runArchive = async () => {
    try {
      setRunning(true);
      const res = await axiosWrapper('post', ARCHIVE_API.RUN, {}, token) as { message?: string };
      toast.dismiss();
      toast.success(res?.message || 'Archived');
      setConfirming(false);
      load();
    } catch (err) {
      toast.dismiss();
      toast.error(errMessage(err, 'Archive failed'));
    } finally {
      setRunning(false);
    }
  };

  const restore = async (kind: 'user' | 'campaign', id: string) => {
    try {
      setBusyId(id);
      const url = (kind === 'user' ? ARCHIVE_API.RESTORE_USER : ARCHIVE_API.RESTORE_CAMPAIGN).replace(':id', id);
      const res = await axiosWrapper('post', url, {}, token) as { message?: string };
      toast.dismiss();
      toast.success(res?.message || 'Restored');
      load();
    } catch (err) {
      toast.dismiss();
      toast.error(errMessage(err, 'Restore failed'));
    } finally {
      setBusyId(null);
    }
  };

  const total = preview.users.length + preview.campaigns.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Archive</h1>
          <p className="text-sm text-gray-500 mt-1">
            Users with no leads and no billing in {preview.inactiveDays} days, and campaigns with no leads in {preview.inactiveDays} days.
            Archiving pauses campaigns and deactivates users, and hides them from the lists. Nothing is deleted; Restore undoes it.
          </p>
        </div>
        <button onClick={load} className="text-sm text-gray-500 hover:text-gray-800 inline-flex items-center gap-1">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Ready to archive */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-gray-900">
            Ready to archive {loading ? '' : `(${preview.users.length} users, ${preview.campaigns.length} campaigns)`}
          </h2>
          {total > 0 && !loading && (
            confirming ? (
              <div className="flex items-center gap-2">
                <span className="text-sm text-amber-700 inline-flex items-center gap-1"><AlertTriangle size={15} /> Archive all {total}?</span>
                <button onClick={runArchive} disabled={running} className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60">
                  {running ? 'Archiving...' : 'Yes, archive'}
                </button>
                <button onClick={() => setConfirming(false)} disabled={running} className="px-4 py-2 rounded-lg border border-gray-300 text-sm">Cancel</button>
              </div>
            ) : (
              <button onClick={() => setConfirming(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-black text-white text-sm font-semibold hover:bg-gray-800">
                <Archive size={16} /> Archive these {total}
              </button>
            )
          )}
        </div>
        {loading ? (
          <div className="p-6 text-sm text-gray-500">Loading...</div>
        ) : total === 0 ? (
          <div className="p-6 text-sm text-gray-500">Nothing is inactive right now.</div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-gray-100">
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-gray-600"><tr><th className={th}>Campaign</th><th className={th}>Owner</th><th className={th}>Status</th><th className={th}>Created</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {preview.campaigns.map((c) => (
                    <tr key={c._id}><td className={td}>{c.name}</td><td className={td}>{c.user_id?.name || '—'}</td><td className={td}>{c.status}</td><td className={td}>{fmt(c.createdAt)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-gray-600"><tr><th className={th}>User</th><th className={th}>Email</th><th className={th}>Created</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {preview.users.map((u) => (
                    <tr key={u._id}><td className={td}>{u.name}</td><td className={td}>{u.email}</td><td className={td}>{fmt(u.createdAt)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Archived */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            Archived {loading ? '' : `(${archived.users.length} users, ${archived.campaigns.length} campaigns)`}
          </h2>
        </div>
        {!loading && archived.users.length + archived.campaigns.length === 0 ? (
          <div className="p-6 text-sm text-gray-500">Nothing archived yet.</div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-gray-100">
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-gray-600"><tr><th className={th}>Campaign</th><th className={th}>Owner</th><th className={th}>Archived</th><th className={th}></th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {archived.campaigns.map((c) => (
                    <tr key={c._id}>
                      <td className={td}>{c.name}<div className="text-xs text-gray-400">was {c.archivePrevStatus || '—'}</div></td>
                      <td className={td}>{c.user_id?.name || '—'}</td>
                      <td className={td}>{fmt(c.archivedAt)}</td>
                      <td className="px-4 py-2 text-right">
                        <button onClick={() => restore('campaign', c._id)} disabled={busyId === c._id} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                          <RotateCcw size={14} /> Restore
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-gray-600"><tr><th className={th}>User</th><th className={th}>Email</th><th className={th}>Archived</th><th className={th}></th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {archived.users.map((u) => (
                    <tr key={u._id}>
                      <td className={td}>{u.name}</td>
                      <td className={td}>{u.email}</td>
                      <td className={td}>{fmt(u.archivedAt)}</td>
                      <td className="px-4 py-2 text-right">
                        <button onClick={() => restore('user', u._id)} disabled={busyId === u._id} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                          <RotateCcw size={14} /> Restore
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
