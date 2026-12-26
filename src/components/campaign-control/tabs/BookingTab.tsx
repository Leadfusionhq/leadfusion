'use client';

// Booking: one booking setup per campaign. Never shared, so a change can't spill into another campaign.
import { useEffect, useState } from 'react';
import { useToken, btn, btnMain, input } from '@/components/lf-admin/LfTable';
import { ccSend, campaignUrl, Row, card, h2, label } from '../cc';

// Who meets and how (in home / virtual / both) and whether the AI books live on Setup > 5 Campaign (Dec 26 2026);
// the booking type is worked out from those two there, so it is not picked here.
const MODE_LABEL: Record<string, string> = { in_person: 'In home only', phone: 'Virtual only', either: 'In home or virtual' };
const TYPE_LABEL: Record<string, string> = { tech_visit: 'in-home visit on the buyer\'s calendar', buyer_direct: 'call on the buyer\'s calendar', handoff: 'George first (setter), then the buyer' };
const DAYS: [number, string][] = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [7, 'Sun']];
const ZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles'];

export default function BookingTab({ d, reload }: { d: Row; reload: () => void }) {
  const token = useToken();
  const c = d.campaign as Row;
  const b = (d.booking || {}) as Row;
  const [f, setF] = useState<Row>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = (b.booking_hours || {}) as Row;
    setF({
      google_calendar: b.google_calendar || '', calendly_url: b.calendly_url || '',
      slot_minutes: b.slot_minutes ?? 30, timezone: b.timezone || c.timezone || 'America/New_York',
      start: h.start || '09:00', end: h.end || '18:00', iso_days: Array.isArray(h.iso_days) ? h.iso_days : [1, 2, 3, 4, 5, 6], window_days: h.window_days ?? 4,
      close_first: b.close_first ?? true, post_to_buyer: b.post_to_buyer ?? true, post_to_pe_crm: b.post_to_pe_crm ?? false,
      no_answer_to: b.no_answer_to || 'Close', notes: b.notes || '',
    });
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    if (f.start >= f.end) { alert('Hours: the end must be after the start.'); return; }
    setBusy(true);
    try {
      await ccSend('put', campaignUrl(c.campaign_code, '/booking'), {
        google_calendar: f.google_calendar, calendly_url: f.calendly_url, slot_minutes: Number(f.slot_minutes), timezone: f.timezone,
        booking_hours: { start: f.start, end: f.end, iso_days: f.iso_days, window_days: Number(f.window_days) },
        close_first: f.close_first, post_to_buyer: f.post_to_buyer, post_to_pe_crm: f.post_to_pe_crm, no_answer_to: f.no_answer_to, notes: f.notes,
      }, token);
      reload();
    } catch { /* toast */ } finally { setBusy(false); }
  };
  const yesNo = (k: string, yes: string, no = 'No') => (
    <div className="flex gap-3 text-sm">
      <label className="flex items-center gap-1"><input type="radio" checked={!!f[k]} onChange={() => set(k, true)} /> {yes}</label>
      <label className="flex items-center gap-1"><input type="radio" checked={!f[k]} onChange={() => set(k, false)} /> {no}</label>
    </div>
  );

  return (
    <div className={card + ' space-y-4 max-w-3xl'}>
      <div>
        <h2 className={h2}>Booking for {d.website?.name || c.name}</h2>
        <p className="text-sm text-gray-600">Belongs to this campaign only. Changes here never affect another campaign.{b.id ? ` (booking #${b.id})` : ' Saving creates this campaign\'s booking.'}</p>
      </div>
      <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
        Buyer meets: <b>{MODE_LABEL[String(b.meeting_mode || 'either')]}</b> · AI books: <b>{c.ai_appointments_on ? 'on' : 'off'}</b> · Booked as: <b>{b.booking_type ? TYPE_LABEL[String(b.booking_type)] || String(b.booking_type) : 'set on Setup'}</b>. Change these on Setup &gt; 5 Campaign.
      </p>
      {(() => {
        const k = (d.calendar || {}) as Row;
        if (!k.status) return <p className="text-sm text-gray-600 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">No calendar connected on the website for this campaign. The buyer (or an admin) connects one on the campaign&apos;s Delivery tab, under Booking Calendar; it then fills the calendar here by itself.</p>;
        const what = k.provider === 'google' ? (k.calendar_name || k.calendar_id || 'no calendar picked yet') : (k.event_type_name || k.scheduling_url || 'no event type picked yet');
        return k.connected
          ? <p className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-lg px-3 py-2">Connected on the website: {String(k.provider_label || k.provider)} · {String(k.account_email || '')} · {String(what)}. It fills the calendar below; to change it, reconnect on the campaign&apos;s Delivery tab.</p>
          : <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Calendar on the website: {String(k.provider_label || k.provider)} · {String(k.account_email || '')} · {k.status === 'needs_choice' ? 'signed in, but no calendar picked yet' : String(k.last_error || k.status)}. Finish it on the campaign&apos;s Delivery tab.</p>;
      })()}
      <div className="grid md:grid-cols-2 gap-3">
        <label className="text-sm"><span className={label}>Calendar (Google calendar ID or link)</span><input className={input} value={f.google_calendar || ''} onChange={(e) => set('google_calendar', e.target.value)} /></label>
        <label className="text-sm"><span className={label}>Calendly link · optional</span><input className={input} value={f.calendly_url || ''} onChange={(e) => set('calendly_url', e.target.value)} /></label>
        <label className="text-sm"><span className={label}>Appointment length (minutes)</span><input className={input} type="number" min={10} max={240} value={f.slot_minutes ?? ''} onChange={(e) => set('slot_minutes', e.target.value)} /></label>
        <label className="text-sm"><span className={label}>Time zone</span><select className={input} value={f.timezone} onChange={(e) => set('timezone', e.target.value)}>{ZONES.map((z) => <option key={z} value={z}>{z.replace('America/', '').replace('_', ' ')}</option>)}</select></label>
        <label className="text-sm"><span className={label}>Hours from</span><input className={input} type="time" value={f.start || ''} onChange={(e) => set('start', e.target.value)} /></label>
        <label className="text-sm"><span className={label}>Hours to</span><input className={input} type="time" value={f.end || ''} onChange={(e) => set('end', e.target.value)} /></label>
        <div className="text-sm"><span className={label}>Days</span>
          <div className="flex flex-wrap gap-2">{DAYS.map(([n, l]) => <label key={n} className="flex items-center gap-1"><input type="checkbox" checked={(f.iso_days || []).includes(n)} onChange={(e) => set('iso_days', e.target.checked ? [...(f.iso_days || []), n].sort() : (f.iso_days || []).filter((x: number) => x !== n))} /> {l}</label>)}</div>
        </div>
        <label className="text-sm"><span className={label}>Book how far ahead (days)</span><input className={input} type="number" min={1} max={30} value={f.window_days ?? ''} onChange={(e) => set('window_days', e.target.value)} /></label>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <div><span className={label}>No answer or quiet 2 hours goes to</span>
          <div className="flex gap-3 text-sm">{['Close', 'George'].map((x) => <label key={x} className="flex items-center gap-1"><input type="radio" checked={f.no_answer_to === x} onChange={() => set('no_answer_to', x)} /> {x === 'Close' ? 'Close (callers)' : 'Setter (George)'}</label>)}</div>
        </div>
        <div><span className={label}>Put in Close first</span>{yesNo('close_first', 'Yes')}</div>
        <div><span className={label}>Post to buyer (leadfusionhq.com)</span>{yesNo('post_to_buyer', 'Yes · charges the buyer')}</div>
        <div><span className={label}>Send to Pro Energy CRM</span>{yesNo('post_to_pe_crm', 'Yes')}</div>
      </div>
      <label className="text-sm block"><span className={label}>Notes</span><textarea className={input} rows={2} value={f.notes || ''} onChange={(e) => set('notes', e.target.value)} /></label>
      <p className="text-xs text-gray-500">One live appointment per homeowner across AI, callers and the setter. Changing booking asks for a new test before the campaign can be on.</p>
      <div className="flex gap-2"><button className={btnMain} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button><button className={btn} onClick={reload}>Cancel</button></div>
    </div>
  );
}
