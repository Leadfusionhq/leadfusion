'use client';

// Campaign Control overview: house campaigns first, then buyer campaigns grouped by buyer.
// "Buyers below zero" shows only when someone is under zero. Appointments today with filters.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { LF_ADMIN_API } from '@/utils/apiUrl';
import { useToken, btn } from '@/components/lf-admin/LfTable';
import { ccGet, Row, money, num, etTime, card, h2 } from './cc';

function Status({ r }: { r: Row }) {
  if (!r.in_texting) return <span className="text-gray-600">Leads only · not in texting system{r.website_status ? ` · website ${String(r.website_status).toLowerCase()}` : ''}</span>;
  if (r.is_on) return <span className="text-green-700 font-medium">On{r.test_mode ? ' · test mode' : ''}</span>;
  return (
    <span>
      <span className="text-gray-800 font-medium">Off</span>
      {r.off_reason ? <span className="text-gray-600"> · {r.off_reason}</span> : null}
      {r.test_mode ? <span className="text-amber-700"> · test mode</span> : null}
      {r.missing?.length ? <div className="text-xs text-red-600">{r.missing.length} thing{r.missing.length === 1 ? '' : 's'} missing</div> : null}
    </span>
  );
}

function CampaignTable({ rows }: { rows: Row[] }) {
  return (
    <div className="overflow-x-auto bg-white border rounded">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50 text-gray-600">
          <tr>{['Campaign', 'Status', 'Product', 'Texting number', 'Today', 'Data left', ''].map((h) => <th key={h} className="px-3 py-2 text-left font-medium whitespace-nowrap">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-3 text-gray-500">None.</td></tr>}
          {rows.map((r) => (
            <tr key={r.campaign_code} className="border-t align-top">
              <td className="px-3 py-2">
                <div className="font-medium text-gray-900">{r.name}</div>
                <div className="text-xs text-gray-500">{r.campaign_code} · filter set {r.filter_set_id || '—'}{r.area ? ` · ${r.area}` : ''}{r.legacy ? ` · old #${r.legacy}` : ''}</div>
              </td>
              <td className="px-3 py-2"><Status r={r} /></td>
              <td className="px-3 py-2">{r.product || '—'}</td>
              <td className="px-3 py-2 whitespace-nowrap">{r.in_texting ? (r.from_number ? `${r.provider || ''} ${r.from_number}` : '—') : '—'}</td>
              <td className="px-3 py-2 text-xs whitespace-nowrap">
                {r.today ? <>First texts {num(r.today.first_texts)} / {num(r.today.cap)}<br />Replies {num(r.today.replies)}<br />Appointments {num(r.today.appointments)}</> : '—'}
              </td>
              <td className="px-3 py-2">{num(r.data_left)}</td>
              <td className="px-3 py-2 text-right">{r.in_texting && <Link className={btn} href={`/admin/campaign-control/${encodeURIComponent(r.campaign_code)}`}>Open</Link>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const FILTERS: [string, string][] = [['all', 'All'], ['ai', 'AI set'], ['caller', "Caller set (Ana's team)"], ['setter', 'Setter booked']];
const WHO: Record<string, string> = { AI: 'AI set', caller: 'Caller set', George: 'Setter booked' };

export default function CCOverview() {
  const token = useToken();
  const [d, setD] = useState<Row | null>(null);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('all');
  const [appts, setAppts] = useState<Row[]>([]);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    try { setErr(''); setD(await ccGet(LF_ADMIN_API.CC_OVERVIEW, undefined, token)); } catch (e) { setErr((e as Row)?.message || 'Could not load'); }
  }, [token]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    ccGet<{ rows: Row[] }>(LF_ADMIN_API.CC_APPOINTMENTS, { filter }, token).then((r) => setAppts(r.rows || [])).catch(() => setAppts([]));
  }, [filter, token]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaign Control</h1>
          <p className="text-sm text-gray-600">Every texting campaign, its status and today&apos;s numbers. Open a campaign to change its setup.</p>
        </div>
        <button className={btn} onClick={load}>Refresh</button>
      </div>
      {err && <div className="text-sm text-red-600">{err}</div>}
      {!d && !err && <div className="text-sm text-gray-500">Loading…</div>}

      {d && d.belowZero?.length > 0 && (
        <div className="border border-red-300 bg-red-50 rounded p-4 space-y-2">
          <div className="font-semibold text-red-800">Buyers below zero</div>
          <div className="text-sm text-red-800">Today&apos;s campaigns finish; no new first texts for them from tomorrow until they top up. Conversations already going keep going.</div>
          <table className="min-w-full text-sm">
            <thead className="text-red-900"><tr>{['Buyer', 'Balance', 'Unpaid leads', 'Campaigns', 'Last lead sent', 'Next day'].map((h) => <th key={h} className="px-2 py-1 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {d.belowZero.map((b: Row) => (
                <tr key={b.user_id} className="border-t border-red-200">
                  <td className="px-2 py-1">{b.name}</td>
                  <td className="px-2 py-1 font-medium">{money(b.balance)}</td>
                  <td className="px-2 py-1">{num(b.unpaid_leads)} · {money(b.unpaid_amount)}</td>
                  <td className="px-2 py-1">{(b.campaigns || []).join(', ')}</td>
                  <td className="px-2 py-1">{etTime(b.last_lead_at)}</td>
                  <td className="px-2 py-1 font-medium">No new texts</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {d && (
        <>
          <section className="space-y-2">
            <h2 className={h2}>Lead Fusion house campaigns <span className="text-sm font-normal text-gray-500">· what we produce ourselves; the setter assigns the buyer when they book</span></h2>
            <CampaignTable rows={d.house || []} />
          </section>

          <section className="space-y-2">
            <h2 className={h2}>Buyer campaigns <span className="text-sm font-normal text-gray-500">· grouped by buyer · names match leadfusionhq.com</span></h2>
            {(d.buyers || []).map((g: Row) => {
              const k = g.user_id || 'none';
              const isOpen = open[k] ?? true;
              return (
                <div key={k} className={card + ' space-y-2'}>
                  <button className="w-full flex items-center justify-between text-left" onClick={() => setOpen({ ...open, [k]: !isOpen })}>
                    <span className="font-medium text-gray-900">{g.name} <span className="text-sm text-gray-500">· {g.campaigns.length} campaign{g.campaigns.length === 1 ? '' : 's'}</span></span>
                    <span className={`text-sm ${Number(g.balance) < 0 ? 'text-red-700 font-semibold' : 'text-gray-700'}`}>Balance {money(g.balance)} {isOpen ? '▾' : '▸'}</span>
                  </button>
                  {isOpen && <CampaignTable rows={g.campaigns} />}
                </div>
              );
            })}
          </section>
        </>
      )}

      <section className="space-y-2">
        <h2 className={h2}>Appointments today</h2>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map(([k, l]) => <button key={k} className={`${btn} ${filter === k ? 'bg-blue-50 border-blue-400 text-blue-800' : ''}`} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
        <div className="overflow-x-auto bg-white border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-600"><tr>{['Booked', 'Appointment', 'Homeowner', 'Campaign', 'Who set it', 'Status', 'Delivery'].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {appts.length === 0 && <tr><td colSpan={7} className="px-3 py-3 text-gray-500">No appointments in the texting system today. Test bookings never show here.</td></tr>}
              {appts.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="px-3 py-2 whitespace-nowrap">{etTime(a.created_at, false)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{etTime(a.start_at)}</td>
                  <td className="px-3 py-2">{a.homeowners ? `${a.homeowners.first_name || ''} ${a.homeowners.last_name || ''}`.trim() : ''}{a.homeowners?.city ? ` · ${a.homeowners.city}, ${a.homeowners.state}` : ''}</td>
                  <td className="px-3 py-2">{a.enrollments?.campaign_code || '—'}</td>
                  <td className="px-3 py-2">{WHO[a.booked_by] || a.booked_by}{a.booked_by_user ? ` · ${a.booked_by_user}` : ''}</td>
                  <td className="px-3 py-2">{a.status}</td>
                  <td className="px-3 py-2 text-xs">Buyer {a.lf_lead_id ? '✓' : '—'} · Close {a.close_lead_id ? '✓' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
