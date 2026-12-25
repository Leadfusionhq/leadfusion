'use client';

// Booking calendar for ONE campaign (Dec 25 2026, spec website/buyer_calendar_connect_spec.md).
// The buyer connects Google Calendar or Calendly here; the AI, Close callers and George then book
// appointments for this campaign onto it. Each campaign has its own connection.
import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import axiosWrapper from '@/utils/api';
import { CAMPAIGNS_API } from '@/utils/apiUrl';

type Cal = {
  connected?: boolean; status?: 'needs_choice' | 'connected' | 'error'; provider?: 'google' | 'calendly'; provider_label?: string;
  account_email?: string; account_name?: string; calendar_id?: string; calendar_name?: string;
  event_type_uri?: string; event_type_name?: string; scheduling_url?: string; connected_by?: string; connected_at?: string; last_error?: string;
};
type Choice = { id: string; name: string; primary?: boolean; minutes?: number; scheduling_url?: string };

const pick = <T,>(r: unknown, k: string): T | undefined => {
  const o = r as Record<string, unknown> | undefined;
  return (o?.[k] ?? (o?.data as Record<string, unknown> | undefined)?.[k]) as T | undefined;
};

const CalendarConnectPanel: React.FC = () => {
  const token = useSelector((s: RootState) => s.auth.token) ?? undefined;
  const params = useParams();
  const campaignId = Array.isArray(params?.campaignId) ? params.campaignId[0] : (params?.campaignId as string | undefined);
  const base = campaignId ? `${CAMPAIGNS_API.GET_CAMPAIGN.replace(':campaignId', campaignId)}/calendar` : '';

  const [cal, setCal] = useState<Cal | null>(null);
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    if (!base) return;
    try {
      const r = await axiosWrapper('get', base, undefined, token);
      const c = pick<Cal>(r, 'calendar') || {};
      setCal(c);
      if (c.status === 'needs_choice' || c.status === 'connected') {
        try {
          const ch = await axiosWrapper('get', `${base}/choices`, undefined, token);
          const list = pick<Choice[]>(ch, 'choices') || [];
          setChoices(list);
          setChoice(c.calendar_id || c.event_type_uri || (list.find((x) => x.primary)?.id) || list[0]?.id || '');
        } catch (e) { setChoices([]); setErr((e as { message?: string })?.message || 'Could not list calendars'); }
      } else setChoices(null);
    } catch (e) { setCal({}); setErr((e as { message?: string })?.message || 'Could not load the calendar'); }
  }, [base, token]);

  useEffect(() => {
    load();
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search);
      if (q.get('calendar') === 'connected') setNote('Connected. Now pick which calendar to book into and press Save calendar.');
      if (q.get('calendar') === 'error') setErr(q.get('message') || 'Could not connect the calendar');
    }
  }, [load]);

  const connect = async (provider: 'google' | 'calendly') => {
    setBusy(provider); setErr('');
    try {
      const r = await axiosWrapper('post', `${base}/connect`, { provider }, token);
      const url = pick<string>(r, 'url');
      if (url) window.location.href = url; else throw new Error('No sign-in link came back');
    } catch (e) { setErr((e as { message?: string })?.message || 'Could not start the connection'); setBusy(''); }
  };
  const save = async () => {
    setBusy('save'); setErr(''); setNote('');
    try {
      const r = await axiosWrapper('post', `${base}/choose`, { choice_id: choice }, token);
      setCal(pick<Cal>(r, 'calendar') || null); setNote('Calendar saved. Appointments for this campaign will be booked onto it.');
    } catch (e) { setErr((e as { message?: string })?.message || 'Could not save'); } finally { setBusy(''); }
  };
  const disconnect = async () => {
    if (!window.confirm('Disconnect this calendar? Appointments for this campaign will go to the Lead Fusion calendar until you connect again.')) return;
    setBusy('disconnect'); setErr(''); setNote('');
    try { await axiosWrapper('delete', base, undefined, token); setCal({}); setChoices(null); setNote('Disconnected.'); }
    catch (e) { setErr((e as { message?: string })?.message || 'Could not disconnect'); } finally { setBusy(''); }
  };

  if (!campaignId) {
    return (
      <div className="border border-[#E0E0E0] rounded-lg p-4 sm:p-6">
        <h4 className="text-base sm:text-lg font-medium mb-1">Booking Calendar</h4>
        <p className="text-sm text-gray-600">Save the campaign first, then come back here to connect Google Calendar or Calendly.</p>
      </div>
    );
  }

  const isCal = cal?.provider === 'calendly';
  const badge = cal?.status === 'connected' ? ['Connected', 'bg-green-100 text-green-800'] : cal?.status === 'needs_choice' ? ['Pick a calendar', 'bg-yellow-100 text-yellow-800'] : cal?.status === 'error' ? ['Needs reconnect', 'bg-red-100 text-red-800'] : ['Not connected', 'bg-gray-100 text-gray-700'];

  return (
    <div className="border border-[#E0E0E0] rounded-lg p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-base sm:text-lg font-medium">Booking Calendar</h4>
        {cal && <span className={`px-2 py-1 text-xs rounded font-medium ${badge[1]}`}>{badge[0]}</span>}
      </div>
      <div className="rounded-lg bg-blue-50 border border-blue-100 p-3 sm:p-4 text-sm text-blue-900 space-y-1">
        <p>Connect the calendar where appointments for <b>this campaign</b> should go. Our AI, our callers and our confirmer book onto it, only at times it shows free.</p>
        <p>Each campaign has its own calendar, so different campaigns can go to different teams. If nothing is connected, appointments go on the Lead Fusion calendar and reach you by email, text or CRM as usual.</p>
      </div>

      {!cal && <p className="text-sm text-gray-500">Loading…</p>}

      {cal && !cal.provider && (
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!!busy} onClick={() => connect('google')} className="px-4 py-2 rounded-md border border-gray-300 bg-white text-sm font-medium hover:bg-gray-50 disabled:opacity-50">
            {busy === 'google' ? 'Opening Google…' : 'Connect Google Calendar'}
          </button>
          <button type="button" disabled={!!busy} onClick={() => connect('calendly')} className="px-4 py-2 rounded-md border border-gray-300 bg-white text-sm font-medium hover:bg-gray-50 disabled:opacity-50">
            {busy === 'calendly' ? 'Opening Calendly…' : 'Connect Calendly'}
          </button>
        </div>
      )}

      {cal?.provider && (
        <div className="space-y-3">
          <div className="text-sm text-gray-800">
            <b>{cal.provider_label}</b>{cal.account_email ? <> — {cal.account_email}</> : null}
            {cal.status === 'connected' && <div className="text-xs text-gray-500 mt-1">Booking into: <b>{isCal ? cal.event_type_name : cal.calendar_name}</b>{cal.connected_by ? <> · connected by {cal.connected_by}</> : null}</div>}
            {cal.status === 'error' && <div className="text-xs text-red-600 mt-1">{cal.last_error || 'The connection stopped working.'} Press Disconnect, then connect again.</div>}
          </div>
          {choices && choices.length > 0 && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm block flex-1 min-w-[220px]">
                <span className="block text-gray-700 mb-1">{isCal ? 'Calendly event type to book' : 'Calendar to book into'}</span>
                <select value={choice} onChange={(e) => setChoice(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                  {choices.map((c) => <option key={c.id} value={c.id}>{c.name}{c.primary ? ' (main)' : ''}{c.minutes ? ` · ${c.minutes} min` : ''}</option>)}
                </select>
              </label>
              <button type="button" disabled={!!busy || !choice} onClick={save} className="px-4 py-2 rounded-md bg-[#306A64] text-white text-sm font-medium disabled:opacity-50">
                {busy === 'save' ? 'Saving…' : 'Save calendar'}
              </button>
            </div>
          )}
          {choices && choices.length === 0 && <p className="text-sm text-gray-600">{isCal ? 'No active event types found on this Calendly account. Create one in Calendly, then reload this page.' : 'No calendars you can add events to were found on this Google account.'}</p>}
          <button type="button" disabled={!!busy} onClick={disconnect} className="text-sm text-red-600 underline disabled:opacity-50">{busy === 'disconnect' ? 'Disconnecting…' : 'Disconnect'}</button>
        </div>
      )}

      {note && <p className="text-sm text-green-700">{note}</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </div>
  );
};

export default CalendarConnectPanel;
