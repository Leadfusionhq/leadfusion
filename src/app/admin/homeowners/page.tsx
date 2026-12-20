'use client';

// Homeowners: find anyone in the texting database, see their whole history, fix their details, opt them out.
import { Fragment, useCallback, useEffect, useState } from 'react';
import axiosWrapper from '@/utils/api';
import { LF_ADMIN_API } from '@/utils/apiUrl';
import { EditForm, PageShell, btn, btnMain, input, runAction, show, useToken, Row, Col } from '@/components/lf-admin/LfTable';

const EDIT_COLS: Col[] = [
  { key: 'first_name', label: 'First name' },
  { key: 'last_name', label: 'Last name' },
  { key: 'email', label: 'Email' },
  { key: 'street', label: 'Street' },
  { key: 'city', label: 'City' },
  { key: 'county', label: 'County' },
  { key: 'state', label: 'State (2 letters)' },
  { key: 'zip', label: 'ZIP' },
  { key: 'utility', label: 'Utility' },
  { key: 'dnc', label: 'DNC flag (note only — never stops texting)', type: 'bool' },
];

function Mini({ rows, cols }: { rows: Row[]; cols: [string, string, Col['type']?][] }) {
  if (!rows.length) return <div className="text-sm text-gray-500">None.</div>;
  return (
    <div className="overflow-x-auto bg-white border rounded">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50 text-gray-600"><tr>{cols.map(([k, l]) => <th key={k} className="px-3 py-1.5 text-left font-medium">{l}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t align-top">{cols.map(([k, , t]) => <td key={k} className="px-3 py-1.5 whitespace-pre-wrap break-words max-w-[520px]">{show(k.split('.').reduce<unknown>((o, p) => (o as Row | null)?.[p], r), t, 400)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Detail({ id, onChanged }: { id: number; onChanged: () => void }) {
  const token = useToken();
  const [d, setD] = useState<{ homeowner: Row; enrollments: Row[]; uploads: Row[]; messages: Row[]; appointments: Row[] } | null>(null);
  const [editing, setEditing] = useState(false);
  const load = useCallback(async () => {
    try { setD(await axiosWrapper('get', LF_ADMIN_API.HOMEOWNER_DETAIL.replace(':id', String(id)), undefined, token) as typeof d); } catch { /* toast */ }
  }, [id, token]);
  useEffect(() => { load(); }, [load]);
  if (!d) return <div className="text-sm text-gray-500">Loading…</div>;
  const h = d.homeowner;
  return (
    <div className="space-y-4">
      <div className="bg-white border rounded p-4 text-sm space-y-1">
        <div className="text-lg font-semibold">{show(h.first_name)} {show(h.last_name)} <span className="text-gray-500 font-normal">#{String(h.id)} · {String(h.phone)}</span></div>
        <div>{show(h.street)}, {show(h.city)}, {show(h.state)} {show(h.zip)} {h.county ? `(${h.county} county)` : ''}</div>
        <div>Email: {show(h.email) || '—'} · Utility: {show(h.utility) || '—'} · Time zone: {show(h.timezone) || '—'}</div>
        <div>DNC flag: {h.dnc ? 'Yes' : 'No'} · Opted out: {h.opted_out_at ? show(h.opted_out_at, 'time') : 'No'} {h.is_test ? '· TEST PHONE' : ''}</div>
        <div className="text-gray-500">Added {show(h.created_at, 'time')} · updated {show(h.updated_at, 'time')}</div>
        <div className="flex gap-2 pt-2">
          <button className={btn} onClick={() => setEditing(true)}>Edit details</button>
          {!h.opted_out_at && (
            <button className={btn + ' text-red-600'} onClick={async () => {
              if (!window.confirm('Opt this homeowner out? Every open conversation closes and they are never texted again. This cannot be undone from the website.')) return;
              try { await runAction('homeowner_opt_out', { id: h.id }, token); load(); onChanged(); } catch { /* toast */ }
            }}>Opt out</button>
          )}
        </div>
      </div>
      <div><h3 className="font-semibold mb-1">Campaigns</h3>
        <Mini rows={d.enrollments} cols={[['campaign_code', 'Campaign'], ['product_key', 'Product'], ['status', 'Status'], ['is_open', 'Open'], ['stage', 'Stage'], ['first_texted_at', 'First texted', 'time'], ['last_reply_at', 'Last reply', 'time'], ['answers', 'Answers']]} />
      </div>
      <div><h3 className="font-semibold mb-1">Appointments</h3>
        <Mini rows={d.appointments} cols={[['start_at', 'When', 'time'], ['status', 'Status'], ['booked_by', 'Booked by'], ['booked_by_user', 'Who'], ['calendar', 'Calendar']]} />
      </div>
      <div><h3 className="font-semibold mb-1">Texts (newest first)</h3>
        <Mini rows={d.messages} cols={[['sent_at', 'When', 'time'], ['campaign_code', 'Campaign'], ['direction', 'In/out'], ['body', 'Text'], ['status', 'Status'], ['ai_reading', 'AI read it as']]} />
      </div>
      <div><h3 className="font-semibold mb-1">Files they came in on</h3>
        <Mini rows={d.uploads} cols={[['uploads.lists.name', 'List'], ['uploads.name', 'File'], ['uploads.status', 'File status'], ['row_number', 'Line'], ['result', 'Result'], ['reason', 'Reason']]} />
      </div>
      {editing && (
        <EditForm title="Edit homeowner" cols={EDIT_COLS} initial={h} onClose={() => setEditing(false)}
          onSave={async (v) => { await axiosWrapper('patch', LF_ADMIN_API.RESOURCE.replace(':resource', 'homeowners'), { key: { id: h.id }, patch: v }, token); load(); onChanged(); }} />
      )}
    </div>
  );
}

export default function HomeownersPage() {
  const token = useToken();
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [zip, setZip] = useState('');
  const [opted, setOpted] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  const search = async () => {
    try {
      setBusy(true);
      const r = await axiosWrapper('get', LF_ADMIN_API.HOMEOWNER_SEARCH, { q, state, zip, opted_out: opted }, token) as { rows: Row[]; more: boolean };
      setRows(r.rows || []); setMore(!!r.more); setSearched(true);
    } catch { /* toast */ } finally { setBusy(false); }
  };

  return (
    <PageShell title="Homeowners" sub="Search the texting database by phone (any format), name, street, city or email. Click a person to see everything and fix or opt them out.">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-gray-600">Search<input className={input + ' block min-w-[260px]'} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="(630) 555-0101 or Smith Naperville" /></label>
        <label className="text-xs text-gray-600">State<input className={input + ' block w-20'} value={state} onChange={(e) => setState(e.target.value)} placeholder="IL" /></label>
        <label className="text-xs text-gray-600">ZIP<input className={input + ' block w-24'} value={zip} onChange={(e) => setZip(e.target.value)} /></label>
        <label className="text-xs text-gray-600">Opted out
          <select className={input + ' block'} value={opted} onChange={(e) => setOpted(e.target.value)}><option value="">Either</option><option value="no">No</option><option value="yes">Yes</option></select>
        </label>
        <button className={btnMain} onClick={search} disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
      </div>
      {searched && (
        <div className="overflow-x-auto bg-white border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-600"><tr>{['#', 'Phone', 'Name', 'Address', 'Utility', 'DNC', 'Opted out', ''].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8} className="px-3 py-3 text-gray-500">No one found.</td></tr>}
              {rows.map((r) => (
                <Fragment key={String(r.id)}>
                  <tr className="border-t align-top">
                    <td className="px-3 py-2">{String(r.id)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{String(r.phone)}</td>
                    <td className="px-3 py-2">{show(r.first_name)} {show(r.last_name)}{r.is_test ? ' (test)' : ''}</td>
                    <td className="px-3 py-2">{show(r.street)}, {show(r.city)}, {show(r.state)} {show(r.zip)}</td>
                    <td className="px-3 py-2">{show(r.utility)}</td>
                    <td className="px-3 py-2">{r.dnc ? 'Yes' : ''}</td>
                    <td className="px-3 py-2">{r.opted_out_at ? show(r.opted_out_at, 'time') : ''}</td>
                    <td className="px-3 py-2 text-right"><button className={btn} onClick={() => setOpen(open === r.id ? null : Number(r.id))}>{open === r.id ? 'Hide' : 'Open'}</button></td>
                  </tr>
                  {open === r.id && <tr className="bg-gray-50"><td colSpan={8} className="px-3 py-3"><Detail id={Number(r.id)} onChanged={search} /></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
          {more && <div className="px-3 py-2 text-sm text-gray-600 border-t">Showing the first 50. Narrow the search to see others.</div>}
        </div>
      )}
    </PageShell>
  );
}
