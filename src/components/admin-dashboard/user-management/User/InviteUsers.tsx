'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { Mail, RefreshCw, X, Send } from 'lucide-react';
import { RootState } from '@/redux/store';
import axiosWrapper from '@/utils/api';
import { INVITE_API } from '@/utils/apiUrl';

type PendingInvite = {
  _id: string;
  name: string;
  email: string;
  expiresAt: string;
  lastSentAt?: string;
  sendCount?: number;
  createdAt: string;
  invitedBy?: { name?: string; email?: string } | null;
};

const formatDate = (value?: string) =>
  value
    ? new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York' })
    : '—';

const errMessage = (err: unknown, fallback: string) =>
  (err as { message?: string })?.message || fallback;

export default function InviteUsers() {
  const token = useSelector((state: RootState) => state.auth.token);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axiosWrapper('get', INVITE_API.LIST, undefined, token ?? undefined) as { data: PendingInvite[] };
      setInvites(res?.data || []);
    } catch (err) {
      toast.error(errMessage(err, 'Failed to load pending invites'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadInvites();
  }, [loadInvites]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length < 2) return toast.error('Please enter the person\'s name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) return toast.error('Please enter a valid email');

    try {
      setSending(true);
      const res = await axiosWrapper('post', INVITE_API.CREATE, { name: trimmedName, email: trimmedEmail }, token ?? undefined) as { message?: string; emailed?: boolean };
      toast.dismiss();
      if (res?.emailed === false) toast.warn(res?.message || 'Invite created, but the email failed. Try Resend.');
      else toast.success(res?.message || 'Invite sent');
      setName('');
      setEmail('');
      loadInvites();
    } catch (err) {
      toast.dismiss();
      toast.error(errMessage(err, 'Failed to send invite'));
    } finally {
      setSending(false);
    }
  };

  const handleResend = async (invite: PendingInvite) => {
    try {
      setBusyId(invite._id);
      const res = await axiosWrapper('post', INVITE_API.RESEND.replace(':inviteId', invite._id), {}, token ?? undefined) as { message?: string; emailed?: boolean };
      toast.dismiss();
      if (res?.emailed === false) toast.warn(res?.message || 'The email failed. Please try again.');
      else toast.success(res?.message || 'Invite resent');
      loadInvites();
    } catch (err) {
      toast.dismiss();
      toast.error(errMessage(err, 'Failed to resend invite'));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (invite: PendingInvite) => {
    try {
      setBusyId(invite._id);
      const res = await axiosWrapper('delete', INVITE_API.CANCEL.replace(':inviteId', invite._id), undefined, token ?? undefined) as { message?: string };
      toast.dismiss();
      toast.success(res?.message || 'Invite cancelled');
      setInvites((prev) => prev.filter((i) => i._id !== invite._id));
    } catch (err) {
      toast.dismiss();
      toast.error(errMessage(err, 'Failed to cancel invite'));
    } finally {
      setBusyId(null);
    }
  };

  const isExpired = (invite: PendingInvite) => new Date(invite.expiresAt) < new Date();

  return (
    <div className="space-y-6">
      {/* Invite form */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-1">
          <Mail size={18} className="text-gray-700" />
          <h2 className="text-lg font-semibold text-gray-900">Invite a user</h2>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          They&apos;ll get an email with a link to set their password and fill in their company, phone and address. The link works for 7 days.
        </p>
        <form onSubmit={handleInvite} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className="h-[44px] w-full border border-gray-300 rounded-lg px-4 text-sm focus:border-black outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="h-[44px] w-full border border-gray-300 rounded-lg px-4 text-sm focus:border-black outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="h-[44px] inline-flex items-center justify-center gap-2 px-5 rounded-lg bg-black text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-60"
          >
            <Send size={16} />
            {sending ? 'Sending...' : 'Send Invite'}
          </button>
        </form>
      </div>

      {/* Pending invites */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Pending invites</h2>
          <button onClick={loadInvites} className="text-sm text-gray-500 hover:text-gray-800 inline-flex items-center gap-1">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-gray-500">Loading...</div>
        ) : invites.length === 0 ? (
          <div className="p-6 text-sm text-gray-500">No pending invites.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-gray-600 text-left">
                <tr>
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Email</th>
                  <th className="px-6 py-3 font-medium">Last sent</th>
                  <th className="px-6 py-3 font-medium">Expires</th>
                  <th className="px-6 py-3 font-medium">Invited by</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invites.map((invite) => (
                  <tr key={invite._id}>
                    <td className="px-6 py-3 text-gray-900">{invite.name}</td>
                    <td className="px-6 py-3 text-gray-700">{invite.email}</td>
                    <td className="px-6 py-3 text-gray-700">
                      {formatDate(invite.lastSentAt || invite.createdAt)}
                      {invite.sendCount && invite.sendCount > 1 ? (
                        <span className="text-gray-400"> ({invite.sendCount}×)</span>
                      ) : null}
                    </td>
                    <td className={`px-6 py-3 ${isExpired(invite) ? 'text-red-600 font-medium' : 'text-gray-700'}`}>
                      {isExpired(invite) ? 'Expired' : formatDate(invite.expiresAt)}
                    </td>
                    <td className="px-6 py-3 text-gray-700">{invite.invitedBy?.name || '—'}</td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleResend(invite)}
                          disabled={busyId === invite._id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                          <RefreshCw size={14} /> Resend
                        </button>
                        <button
                          onClick={() => handleCancel(invite)}
                          disabled={busyId === invite._id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <X size={14} /> Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
