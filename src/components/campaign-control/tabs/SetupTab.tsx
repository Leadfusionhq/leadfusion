'use client';

// Setup: 1 Texting · 2 Schedule · 3 Who it's for (website, read only) · 4 Data to use · 5 Campaign (script, facts, appointments, AI books, in home / virtual) · 6 Booking (summary)
// with the "Ready to go live" card from campaign_checklist on the right.
import { useEffect, useMemo, useState } from 'react';
import { LF_ADMIN_API } from '@/utils/apiUrl';
import { useToken, btn, btnMain, input } from '@/components/lf-admin/LfTable';
import { ccGet, ccSend, campaignUrl, Row, money, ampm, etTime, card, h2, label } from '../cc';

const TIMES = (() => { const out: string[] = []; for (let m = 8 * 60 + 30; m <= 19 * 60; m += 30) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); return out; })();
const GAPS: [number, string][] = [[15, '15 minutes'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours']];
const ZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles'];
const GSM = /^[\x20-\x7E\n]*$/;

function batches(start: string, end: string, gap: number): string[] {
  if (!start || !end || !gap) return [];
  const toM = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const out: string[] = [];
  for (let m = toM(start); m < toM(end); m += gap) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  return out;
}

export default function SetupTab({ d, reload, goTab, onUnsaved }: { d: Row; reload: () => void; goTab: (k: string) => void; onUnsaved?: (n: number) => void }) {
  const token = useToken();
  const c = d.campaign as Row;
  const [f, setF] = useState<Row>({});
  const [numbers, setNumbers] = useState<Row[] | null>(null);
  const [numErr, setNumErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [newList, setNewList] = useState('');
  const [generic, setGeneric] = useState('');
  // Fields the user changed since the last save. A reload (after adding a list, approving a name…) refills only the others,
  // so nothing typed but not yet saved is lost, and Save sends only these.
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [base, setBase] = useState<Row>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const errMsg = (e: unknown, fallback: string) => String((e as Row)?.message || (e as Row)?.response?.data?.message || fallback);

  useEffect(() => {
    const fresh: Row = {
      provider: c.provider || '', from_number: c.from_number || '', provider_number_id: c.provider_number_id || '',
      first_text: c.first_text || '', followup_text: c.followup_text || '', timezone: c.timezone || '', daily_cap: c.daily_cap ?? '',
      send_start: (c.send_start || '').slice(0, 5), send_end: (c.send_end || '').slice(0, 5), batch_gap_minutes: c.batch_gap_minutes ?? '',
      send_days: c.send_windows?.[0]?.days || 'Mon-Sun', sunday_refresh: !!c.sunday_refresh, refresh_time: (c.refresh_time || '').slice(0, 5),
      script_id: c.script_id ?? '', knowledge_sheet_id: c.knowledge_sheet_id ?? '', is_appointments: !!c.is_appointments, ai_appointments_on: !!c.ai_appointments_on,
      close_lead_source: c.close_lead_source || '',
      meeting_mode: (d.booking as Row | null)?.meeting_mode || 'either',
    };
    setBase(fresh);
    setF((prev) => { const next = { ...fresh }; dirty.forEach((k) => { if (k in prev) next[k] = prev[k]; }); return next; });
    if (!dirty.has('generic')) setGeneric(c.generic_company_name || '');
  }, [c]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    ccGet<{ numbers: Row[] }>(LF_ADMIN_API.CC_SENDIVO_NUMBERS, undefined, token)
      .then((r) => setNumbers(r.numbers || [])).catch((e) => { setNumbers([]); setNumErr((e as Row)?.message || 'Could not read Sendivo numbers'); });
  }, [token]);

  const mark = (...ks: string[]) => setDirty((x) => { const n = new Set(x); ks.forEach((k) => n.add(k)); return n; });
  const set = (k: string, v: unknown) => { setF((x) => ({ ...x, [k]: v })); mark(k); setMsg(null); };
  const plan = useMemo(() => batches(f.send_start, f.send_end, Number(f.batch_gap_minutes)), [f.send_start, f.send_end, f.batch_gap_minutes]);
  const schedErr = !f.send_start && !f.send_end && !f.batch_gap_minutes ? '' :
    !f.send_start || !f.send_end || !f.batch_gap_minutes ? 'Pick a start time, an end time and the time between batches.' :
    f.send_start >= f.send_end ? "Schedule doesn't work: the end time must be after the start time." :
    plan.length === 0 ? "Schedule doesn't work: no batch fits before the end time." : '';
  const perBatch = plan.length ? Math.ceil(Number(f.daily_cap || 0) / plan.length) : 0;
  const ftLen = String(f.first_text || '').length;
  const ftPlain = GSM.test(String(f.first_text || ''));

  const SCHEDULE = ['send_start', 'send_end', 'batch_gap_minutes'];
  const changed = Array.from(dirty).filter((k) => k !== 'generic' && k in f && String(f[k] ?? '') !== String(base[k] ?? ''));
  // Tell the page how many changes are unsaved, so switching tabs or turning the campaign on/off warns first; also warn on closing the browser tab.
  useEffect(() => { onUnsaved?.(changed.length); }, [changed.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!changed.length) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [changed.length]);
  const save = async () => {
    if (schedErr) return;
    if (!changed.length) { setMsg({ ok: true, text: 'Nothing to save: no changes.' }); return; }
    const keys = new Set(changed);
    if (changed.some((k) => SCHEDULE.includes(k))) SCHEDULE.forEach((k) => keys.add(k)); // the schedule is checked as a set
    if (keys.has('from_number')) keys.add('provider_number_id');
    // In home / virtual lives on this campaign's booking; the booking type follows from it and the AI switch:
    // AI off = George first (handoff); AI on = virtual-only buyer gets a call on their calendar, otherwise an in-home visit.
    const bookingChange = keys.has('meeting_mode') || keys.has('ai_appointments_on');
    keys.delete('meeting_mode');
    const body: Row = {}; keys.forEach((k) => { body[k] = f[k]; });
    setBusy(true); setMsg(null);
    try {
      if (Object.keys(body).length) await ccSend('patch', campaignUrl(c.campaign_code), body, token);
      if (bookingChange) {
        const booking_type = !f.ai_appointments_on ? 'handoff' : f.meeting_mode === 'phone' ? 'buyer_direct' : 'tech_visit';
        await ccSend('put', campaignUrl(c.campaign_code, '/booking'), { meeting_mode: f.meeting_mode, booking_type }, token);
        keys.add('meeting_mode');
      }
      setDirty((x) => { const n = new Set<string>(); if (x.has('generic')) n.add('generic'); return n; });
      setMsg({ ok: true, text: `Saved (${keys.size} field${keys.size === 1 ? '' : 's'}).` });
      reload();
    } catch (e) { setMsg({ ok: false, text: `Not saved: ${errMsg(e, 'the server refused the change')}` }); } finally { setBusy(false); }
  };
  const cancel = () => { setDirty(new Set()); setF(base); setGeneric(c.generic_company_name || ''); setMsg(null); reload(); };
  const pickNumber = (phone: string) => {
    const n = numbers?.find((x) => x.phone === phone);
    setF((x) => ({ ...x, from_number: phone, provider_number_id: n?.id || '' })); mark('from_number', 'provider_number_id'); setMsg(null);
  };
  const listAction = async (body: Row) => { try { await ccSend('post', campaignUrl(c.campaign_code, '/lists'), body, token); reload(); } catch (e) { setMsg({ ok: false, text: `List not changed: ${errMsg(e, 'the server refused it')}` }); } };
  const approve = async () => {
    try { await ccSend('post', campaignUrl(c.campaign_code, '/generic-name'), { name: generic }, token); setDirty((x) => { const n = new Set(x); n.delete('generic'); return n; }); setMsg({ ok: true, text: 'Name approved.' }); reload(); }
    catch (e) { setMsg({ ok: false, text: `Name not approved: ${errMsg(e, 'the server refused it')}` }); }
  };

  const w = d.website as Row | null;
  const buyer = d.buyer as Row | null;
  const co = d.company as Row;
  const checklist = (d.checklist || []) as Row[];
  const ready = checklist.filter((s) => !(s.missing || []).length).length;

  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-4 items-start">
      <div className="space-y-4">
        {/* 1 Texting */}
        <section id="texting" className={card + ' space-y-3'}>
          <h2 className={h2}>1 · Texting <span className="text-sm font-normal text-gray-500">who sends, and what the first text says</span></h2>
          <div className="grid md:grid-cols-2 gap-3">
            <label className="text-sm"><span className={label}>Provider</span>
              <select className={input} value={f.provider || ''} onChange={(e) => set('provider', e.target.value)}>
                <option value="">—</option><option value="sendivo">Sendivo</option><option value="notifyre">Notifyre</option>
              </select>
            </label>
            <label className="text-sm"><span className={label}>Texting number</span>
              {f.provider === 'sendivo' ? (
                <select className={input} value={f.from_number || ''} onChange={(e) => pickNumber(e.target.value)}>
                  <option value="">— pick a number —</option>
                  {f.from_number && !numbers?.some((n) => n.phone === f.from_number) && <option value={f.from_number}>{f.from_number} (current, not in Sendivo list)</option>}
                  {(numbers || []).map((n) => {
                    const mine = n.used_by?.campaign_code === c.campaign_code;
                    const taken = n.used_by && !mine;
                    return <option key={n.id} value={n.phone} disabled={!!taken}>{n.phone}{n.friendly_name ? ` · ${n.friendly_name}` : ''}{mine ? ' · this campaign' : taken ? ` · in use by ${n.used_by.name}` : ''}{n.messaging_status && n.messaging_status !== 'active' ? ` · ${n.messaging_status}` : ''}</option>;
                  })}
                </select>
              ) : (
                <input className={input} value={f.from_number || ''} onChange={(e) => set('from_number', e.target.value)} placeholder="+1…" />
              )}
              <span className="text-xs text-gray-500">{f.provider === 'sendivo' ? (numErr || 'From your Sendivo account. Each campaign gets its own number: numbers another campaign uses can\'t be picked.') : 'Each campaign gets its own number.'}</span>
            </label>
          </div>
          <label className="text-sm block"><span className={label}>First text</span>
            <textarea className={input} rows={3} value={f.first_text || ''} onChange={(e) => set('first_text', e.target.value)} />
            <span className={`text-xs ${ftLen > 160 || !ftPlain ? 'text-red-600' : 'text-gray-500'}`}>{ftLen} / 160 · {ftPlain ? 'plain characters' : 'has an emoji, curly quote or long dash — use plain characters'} · no company name</span>
          </label>
          <label className="text-sm block"><span className={label}>Follow-up text · optional</span>
            <textarea className={input} rows={2} value={f.followup_text || ''} onChange={(e) => set('followup_text', e.target.value)} />
          </label>
        </section>

        {/* 2 Schedule */}
        <section id="schedule" className={card + ' space-y-3'}>
          <h2 className={h2}>2 · Schedule <span className="text-sm font-normal text-gray-500">all times in the homeowner&apos;s own time zone</span></h2>
          <div className="grid md:grid-cols-3 gap-3">
            <label className="text-sm"><span className={label}>Time zone</span>
              <select className={input} value={f.timezone || ''} onChange={(e) => set('timezone', e.target.value)}><option value="">—</option>{ZONES.map((z) => <option key={z} value={z}>{z.replace('America/', '').replace('_', ' ')}</option>)}</select>
            </label>
            <label className="text-sm"><span className={label}>Daily total · first texts</span>
              <input className={input} type="number" min={0} value={f.daily_cap} onChange={(e) => set('daily_cap', e.target.value)} />
            </label>
            <label className="text-sm"><span className={label}>Days</span>
              <select className={input} value={f.send_days} onChange={(e) => set('send_days', e.target.value)}>{['Mon-Sun', 'Mon-Fri', 'Mon-Sat'].map((x) => <option key={x}>{x}</option>)}</select>
            </label>
            <label className="text-sm"><span className={label}>Start time (earliest 8:30 AM)</span>
              <select className={input} value={f.send_start} onChange={(e) => set('send_start', e.target.value)}><option value="">—</option>{TIMES.filter((t) => t < '19:00').map((t) => <option key={t} value={t}>{ampm(t)}</option>)}</select>
            </label>
            <label className="text-sm"><span className={label}>End time (latest 7:00 PM)</span>
              <select className={input} value={f.send_end} onChange={(e) => set('send_end', e.target.value)}><option value="">—</option>{TIMES.filter((t) => t > '08:30').map((t) => <option key={t} value={t}>{ampm(t)}</option>)}</select>
            </label>
            <label className="text-sm"><span className={label}>Time between batches</span>
              <select className={input} value={f.batch_gap_minutes} onChange={(e) => set('batch_gap_minutes', e.target.value)}><option value="">—</option>{GAPS.map(([m, l]) => <option key={m} value={m}>{l}</option>)}</select>
            </label>
          </div>
          <div className={`text-sm rounded p-2 ${schedErr ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-gray-50 text-gray-700'}`}>
            {schedErr || (plan.length ? `${plan.length} batch${plan.length === 1 ? '' : 'es'} of about ${perBatch} · ${plan.map(ampm).join(', ')}. The last batch goes out before the end time.` : 'No schedule set.')}
          </div>
          {d.plan?.batches != null && <div className="text-xs text-gray-500">Saved plan (database): {d.plan.batches} batches of {d.plan.per_batch ?? '—'} · {(d.plan.times || []).map(ampm).join(', ')}</div>}
          <div className="flex flex-wrap items-end gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={!!f.sunday_refresh} onChange={(e) => set('sunday_refresh', e.target.checked)} /> Sunday refresh</label>
            {f.sunday_refresh && (
              <label><span className={label}>Refresh time</span>
                <select className={input} value={f.refresh_time} onChange={(e) => set('refresh_time', e.target.value)}><option value="">—</option>{TIMES.map((t) => <option key={t} value={t}>{ampm(t)}</option>)}</select>
              </label>
            )}
            <span className="text-xs text-gray-500">Refresh re-texts people who replied last week (Sun–Sat) but didn&apos;t finish. Non-repliers are never re-texted.</span>
          </div>
        </section>

        {/* 3 Who it's for */}
        <section id="who" className={card + ' space-y-2'}>
          <h2 className={h2}>3 · Who it&apos;s for <span className="text-sm font-normal text-gray-500">from the website · change these on leadfusionhq.com</span></h2>
          {!w && <div className="text-sm text-amber-700">This campaign isn&apos;t linked to a website campaign yet{c.kind === 'house' ? ' (house campaign: the setter assigns the buyer when booking).' : '.'}</div>}
          <dl className="grid md:grid-cols-3 gap-x-4 gap-y-2 text-sm">
            {[
              ['Buyer', buyer ? `${buyer.name}${buyer.company_name ? ` · ${buyer.company_name}` : ''} · balance ${money(buyer.balance)}` : '—'],
              ['Website campaign', w ? `${w.name} · ${w.campaign_code}` : '—'],
              ['Product', c.product_key || '—'], ['Lead type', w?.lead_type || '—'], ['Price', w ? money(w.bid_price) : '—'],
              ['Exclusive', w ? (String(w.exclusivity).toUpperCase().includes('NON') ? 'No' : 'Yes') : '—'],
              ['Website status', w?.status || '—'], ['Area', w?.area || (c.geo_states || []).join(', ') || '—'],
              ['Utilities', w?.utilities?.include_all === false ? `Some: ${(w.utilities.include_some || []).join(', ')}` : 'All (not used yet)'],
            ].map(([k, v]) => <div key={k as string}><dt className="text-xs text-gray-500">{k}</dt><dd className="text-gray-900">{v}</dd></div>)}
          </dl>
        </section>

        {/* 4 Data to use */}
        <section id="data" className={card + ' space-y-2'}>
          <h2 className={h2}>4 · Data to use <span className="text-sm font-normal text-gray-500">which homeowner lists this campaign texts, inside the area above</span></h2>
          <table className="min-w-full text-sm">
            <thead className="text-gray-600"><tr>{['List (source)', 'On', 'Priority', 'Last upload', ''].map((h) => <th key={h} className="text-left font-medium py-1">{h}</th>)}</tr></thead>
            <tbody>
              {(d.lists || []).length === 0 && <tr><td colSpan={5} className="py-2 text-gray-500">No list yet.</td></tr>}
              {(d.lists || []).map((l: Row) => (
                <tr key={l.list_id} className="border-t">
                  <td className="py-1">{l.lists?.name || l.list_id}{l.lists?.status && l.lists.status !== 'active' ? ` (${l.lists.status})` : ''}</td>
                  <td className="py-1"><input type="checkbox" checked={!!l.is_on} onChange={(e) => listAction({ list_id: l.list_id, is_on: e.target.checked, priority: l.priority })} /></td>
                  <td className="py-1">{l.priority}</td>
                  <td className="py-1">{etTime(l.last_upload)}</td>
                  <td className="py-1 text-right"><button className={btn} onClick={() => window.confirm('Remove this list from the campaign?') && listAction({ list_id: l.list_id, remove: true })}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex gap-2 items-center">
            <select className={input + ' max-w-xs'} value={newList} onChange={(e) => setNewList(e.target.value)}>
              <option value="">+ Add a list…</option>
              {(d.allLists || []).filter((l: Row) => !(d.lists || []).some((x: Row) => x.list_id === l.id)).map((l: Row) => <option key={l.id} value={l.id}>{l.name} ({l.data_type}{l.status !== 'active' ? `, ${l.status}` : ''})</option>)}
            </select>
            <button className={btn} disabled={!newList} onClick={() => { listAction({ list_id: Number(newList), is_on: true, priority: 1 }); setNewList(''); }}>Add</button>
          </div>
          <div className="text-xs text-gray-500">Never texted, in the area: {d.inventory ? `${Number(d.inventory.unused_available).toLocaleString()} (counted ${d.inventory.snapshot_date})` : 'not counted yet'}. Opted-out people are skipped everywhere. DNC is a flag only and never blocks a first text.</div>
        </section>

        {/* 5 Campaign */}
        <section id="conversation" className={card + ' space-y-3'}>
          <h2 className={h2}>5 · Campaign <span className="text-sm font-normal text-gray-500">script, facts, appointments and how the buyer meets</span></h2>
          <div className="text-sm">
            <span className={label}>Company the texts use (buyer picks on the website under Basic Information · read only here)</span>
            {!co.website_mode && !co.mode && <div className="text-red-700">Not chosen yet by the buyer.</div>}
            {(co.mode || co.website_mode) === 'custom' && <div>Custom · <b>{co.company?.name || co.website_name || '—'}</b>{co.website_mode && co.mode !== co.website_mode ? <span className="text-amber-700"> · website says {co.website_mode}, not synced yet</span> : null}</div>}
            {(co.mode || co.website_mode) === 'generic' && (
              <div className="space-y-1">
                <div>Generic{co.website_mode && co.mode !== co.website_mode ? <span className="text-amber-700"> · website says {co.website_mode}, not synced yet</span> : null} · the AI uses an approved made-up name and never gives a website, phone, address or license.</div>
                <div className="flex gap-2 items-center">
                  <input className={input + ' max-w-xs'} value={generic} onChange={(e) => { setGeneric(e.target.value); mark('generic'); }} placeholder="Generic company name" />
                  <button className={btn} onClick={approve} disabled={!generic.trim()}>Approve name</button>
                  <span className="text-xs text-gray-500">{c.generic_name_approved_at ? `Approved by ${c.generic_name_approved_by}, ${etTime(c.generic_name_approved_at)}` : 'Not approved yet'}</span>
                </div>
              </div>
            )}
            <div className="text-xs text-gray-500 mt-1">The AI says: {co.ai_name ? <b>{co.ai_name}</b> : 'no name yet'}</div>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <label className="text-sm"><span className={label}>Script</span>
              <select className={input} value={f.script_id} onChange={(e) => set('script_id', e.target.value)}><option value="">—</option>{(d.scripts || []).filter((s: Row) => !c.product_key || s.product_key === c.product_key).map((s: Row) => <option key={s.id} value={s.id}>{s.name} v{s.version} ({s.status})</option>)}</select>
            </label>
            <label className="text-sm"><span className={label}>Program facts</span>
              <select className={input} value={f.knowledge_sheet_id} onChange={(e) => set('knowledge_sheet_id', e.target.value)}><option value="">—</option>{(d.sheets || []).filter((s: Row) => !c.product_key || !s.product_key || s.product_key === c.product_key).map((s: Row) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            </label>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={!!f.is_appointments} onChange={(e) => set('is_appointments', e.target.checked)} /> Appointment campaign</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={!!f.ai_appointments_on} onChange={(e) => set('ai_appointments_on', e.target.checked)} /> AI books appointments (off = hand to Close)</label>
            <div className="text-sm text-gray-600">Test mode: <b>{c.test_mode ? 'on (texts only test phones)' : 'off'}</b> · switch it with the Test mode button at the top of the page (saves at once).</div>
          </div>
          <div className="grid md:grid-cols-[minmax(0,22rem)_1fr] gap-4 items-start">
          <label className="text-sm block "><span className={label}>Buyer meets homeowners</span>
            <select className={input} value={f.meeting_mode || 'either'} onChange={(e) => set('meeting_mode', e.target.value)}>
              <option value="in_person">In home only</option>
              <option value="phone">Virtual only</option>
              <option value="either">Both</option>
            </select>
            <span className="block text-xs text-gray-500 mt-1">{!f.ai_appointments_on ? 'AI books is off: anyone who picks a time goes to George; no set time goes to the callers in Close.' : f.meeting_mode === 'phone' ? 'The AI books a call on the buyer\'s calendar and never offers a home visit.' : f.meeting_mode === 'in_person' ? 'The AI books a home visit on the buyer\'s calendar; a homeowner who will only do a call goes to George.' : 'The AI books on the buyer\'s calendar, home visit or call, whichever the homeowner wants.'}</span>
          </label>
            {(() => {
              const on = !!f.ai_appointments_on; const m = String(f.meeting_mode || 'either');
              const row = (active: boolean, when: string, then: string) => (
                <li className={`flex gap-2 ${active ? 'text-gray-900 font-medium' : 'text-gray-500'}`}><span>{active ? '▶' : '·'}</span><span>{when} <span className="text-gray-400">→</span> {then}</span></li>
              );
              return (
                <div className="text-xs bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-2">
                  <div className="font-semibold text-gray-700">Where a qualified homeowner goes (this campaign&apos;s path is marked ▶)</div>
                  <div>
                    <div className="font-medium text-gray-700">AI books OFF</div>
                    <ul className="ml-1 space-y-0.5">
                      {row(!on, 'Picks a time', "George's calendar (setter), then the buyer")}
                      {row(!on, 'No set time', 'Callers in Close')}
                    </ul>
                  </div>
                  <div>
                    <div className="font-medium text-gray-700">AI books ON</div>
                    <ul className="ml-1 space-y-0.5">
                      {row(on && m === 'in_person', 'In home only · wants a visit', "In-home visit on the buyer's calendar")}
                      {row(on && m === 'in_person', 'In home only · will only do a call', "George's calendar")}
                      {row(on && m === 'phone', 'Virtual only', "Call on the buyer's calendar (never offers a home visit)")}
                      {row(on && m === 'either', 'Both', "Buyer's calendar, visit or call, whichever the homeowner wants")}
                    </ul>
                  </div>
                  <div className="text-gray-500 border-t border-gray-200 pt-2">Goes quiet before booking → callers in Close. The buyer is charged only when an appointment is posted to their campaign (by the AI, or after George or a caller books it). Sitting in Close or with George charges nothing.</div>
                </div>
              );
            })()}
          </div>
          <label className="text-sm block max-w-sm"><span className={label}>Close lead source</span><input className={input} value={f.close_lead_source} onChange={(e) => set('close_lead_source', e.target.value)} /></label>
        </section>

        {/* 6 Booking summary */}
        <section id="booking" className={card + ' space-y-2'}>
          <h2 className={h2}>6 · Booking <span className="text-sm font-normal text-gray-500">this campaign&apos;s own booking setup, on its own tab</span></h2>
          {d.booking ? (
            <div className="text-sm">{d.booking.booking_type} · {d.booking.google_calendar || 'no calendar'} · {d.booking.slot_minutes} min · {d.booking.timezone} · {d.booking.close_first ? 'Close first' : 'no Close'} · {d.booking.post_to_buyer ? 'post to buyer' : 'no buyer post'}{d.booking.post_to_pe_crm ? ' · PE CRM' : ''} · no answer goes to {d.booking.no_answer_to || '—'}</div>
          ) : <div className="text-sm text-gray-600">No booking set up yet.</div>}
          <button className={btn} onClick={() => goTab('booking')}>Edit booking</button>
        </section>

        <div className="flex gap-2 sticky bottom-0 bg-gray-50 py-3">
          <button className={btnMain} onClick={save} disabled={busy || !!schedErr}>{busy ? 'Saving…' : changed.length ? `Save changes (${changed.length})` : 'Save changes'}</button>
          <button className={btn} onClick={cancel} disabled={busy}>Cancel</button>
          {msg && <span className={`text-sm self-center font-medium ${msg.ok ? 'text-green-700' : 'text-red-700'}`}>{msg.text}</span>}
          {!msg && changed.length > 0 && <span className="text-sm self-center text-amber-700">Unsaved changes</span>}
          <span className="text-xs text-gray-500 self-center">Changing the first text, script, facts, company, booking or prompts asks for a new test before the campaign can be on.</span>
        </div>
      </div>

      <aside className="space-y-4">
        <div className={card + ' space-y-2'}>
          <div className="font-semibold">Ready to go live <span className="text-gray-500 font-normal">{ready} of {checklist.length}</span></div>
          {checklist.map((s, i) => {
            const ok = !(s.missing || []).length;
            const anchor = ['texting', 'schedule', 'who', 'data', 'conversation', 'booking'][i];
            return (
              <button key={s.section} className="w-full text-left text-sm flex gap-2" onClick={() => (s.section === 'Test' ? goTab('test') : document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' }))}>
                <span className={ok ? 'text-green-600' : 'text-red-600'}>{ok ? '✓' : '✗'}</span>
                <span><b>{s.section === 'Test' ? 'Test' : `${i + 1} · ${s.section === 'Conversation' ? 'Campaign' : s.section}`}</b>{!ok && <span className="block text-xs text-red-700">{(s.missing || []).join(', ')}</span>}</span>
              </button>
            );
          })}
          <div className="text-xs text-gray-500">All green = the campaign can be turned on.</div>
        </div>
        <div className={card + ' text-sm space-y-1'}>
          <div className="font-semibold">Website link</div>
          <div>Campaign · {c.campaign_code}</div>
          <div>Filter set · {c.filter_set_id || '—'}</div>
          <div>Last synced · {etTime(c.updated_at)}</div>
        </div>
        <div className={card + ' text-sm space-y-1'}>
          <div className="font-semibold">Off / on history</div>
          {(d.onOffHistory || []).length === 0 && <div className="text-gray-500">No changes yet.</div>}
          {(d.onOffHistory || []).map((h: Row, i: number) => <div key={i}>{h.is_on === true ? 'On' : h.is_on === false ? 'Off' : 'Reason'} · {etTime(h.at)} · {h.who}{h.off_reason ? ` · ${h.off_reason}` : ''}</div>)}
        </div>
      </aside>
    </div>
  );
}
