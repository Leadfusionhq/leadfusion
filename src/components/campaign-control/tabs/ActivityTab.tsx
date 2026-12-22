'use client';

// Activity & costs. Date ranges in Eastern time, always including Last week. Test phones are never counted.
import { useCallback, useEffect, useState } from 'react';
import { useToken, btn, input } from '@/components/lf-admin/LfTable';
import { ccGet, campaignUrl, Row, RANGES, RangeKey, rangeFor, money, num, etTime, card, h2 } from '../cc';

const COLS: [string, string][] = [['tried', 'Tried'], ['refused', 'Refused'], ['accepted', 'Accepted'], ['delivered', 'Delivered'], ['undeliverable', 'Undeliverable'], ['pending', 'Pending']];
const per = (cost: number | null, n: number | null) => (cost == null || !n ? '—' : money(cost / n));

export default function ActivityTab({ code }: { code: string }) {
  const token = useToken();
  const [rk, setRk] = useState<RangeKey>('today');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [d, setD] = useState<Row | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    if (rk === 'custom' && (!custom.from || !custom.to)) return;
    setD(null); setErr('');
    try { setD(await ccGet(campaignUrl(code, '/activity'), rangeFor(rk, custom), token)); } catch (e) { setErr((e as Row)?.message || 'Could not load'); }
  }, [code, rk, custom, token]);
  useEffect(() => { load(); }, [load]);

  const t = d?.totals || {};
  const firstDelivered = d?.texts?.find((x: Row) => x.kind === 'First texts')?.delivered;
  const delivered = (d?.texts || []).reduce((s: number, x: Row) => s + (x.delivered || 0), 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 items-end">
        {RANGES.map(([k, l]) => <button key={k} className={`${btn} ${rk === k ? 'bg-blue-50 border-blue-400 text-blue-800' : ''}`} onClick={() => setRk(k)}>{l}</button>)}
        {rk === 'custom' && <>
          <input type="date" className={input + ' w-40'} value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          <input type="date" className={input + ' w-40'} value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
        </>}
        <button className={btn} onClick={load}>Refresh</button>
      </div>
      {err && <div className="text-sm text-red-600">{err}</div>}
      {!d && !err && <div className="text-sm text-gray-500">Loading…</div>}
      {d && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              ['First texts sent', num(t.first_texts), `daily cap ${num(t.cap)}`],
              ['Replied', num(t.replied), firstDelivered ? `${Math.round((100 * (t.replied || 0)) / firstDelivered)}% of delivered first texts` : ''],
              ['Appointments', num(t.appointments), 'booked in range'],
              ['Sent to Close', num(t.sent_to_close), 'quiet or asked for a person'],
              ['Opted out', num(t.opted_out), 'STOP or similar'],
            ].map(([k, v, s]) => <div key={k} className={card}><div className="text-xs text-gray-600">{k}</div><div className="text-2xl font-semibold">{v}</div><div className="text-xs text-gray-500">{s}</div></div>)}
          </div>
          <div className={card + ' space-y-2'}>
            <h2 className={h2}>Texts</h2>
            <table className="min-w-full text-sm">
              <thead className="text-gray-600"><tr><th className="text-left font-medium py-1">Kind</th>{COLS.map(([, l]) => <th key={l} className="text-right font-medium py-1">{l}</th>)}</tr></thead>
              <tbody>{(d.texts || []).map((r: Row) => <tr key={r.kind} className="border-t"><td className="py-1">{r.kind}</td>{COLS.map(([k]) => <td key={k} className="py-1 text-right">{num(r[k])}</td>)}</tr>)}</tbody>
            </table>
            <p className="text-xs text-gray-500">Refused = the provider turned it down. Accepted = taken by the provider. Pending = queued or sent, no delivery report yet. Sunday refresh = our texts that aren&apos;t the first text or a follow-up.</p>
          </div>
          <div className={card + ' space-y-2'}>
            <h2 className={h2}>Costs</h2>
            <table className="min-w-full text-sm">
              <thead className="text-gray-600"><tr>{['Item', 'Count', 'Cost'].map((h) => <th key={h} className={`font-medium py-1 ${h === 'Item' ? 'text-left' : 'text-right'}`}>{h}</th>)}</tr></thead>
              <tbody>
                <tr className="border-t"><td className="py-1">Text segments (Sendivo, billed){d.costs.text.note ? <span className="text-xs text-amber-700"> · {d.costs.text.note}</span> : null}</td><td className="py-1 text-right">{num(d.costs.text.segments)}</td><td className="py-1 text-right">{money(d.costs.text.cost)}</td></tr>
                <tr className="border-t"><td className="py-1">AI (tokens used: in {num(d.costs.ai.tokens_in)} · out {num(d.costs.ai.tokens_out)})</td><td className="py-1 text-right">{num((d.costs.ai.tokens_in || 0) + (d.costs.ai.tokens_out || 0))}</td><td className="py-1 text-right">{money(d.costs.ai.cost)}</td></tr>
                <tr className="border-t"><td className="py-1">Data (homeowner records used)</td><td className="py-1 text-right">{num(d.costs.data.records)}</td><td className="py-1 text-right">{money(d.costs.data.cost)}</td></tr>
                <tr className="border-t font-semibold"><td className="py-1">Total</td><td /><td className="py-1 text-right">{money(d.costs.total)}</td></tr>
              </tbody>
            </table>
            <p className="text-sm">Per appointment {per(d.costs.total, t.appointments)} · per lead to Close {per(d.costs.total, t.sent_to_close)} · per 1,000 delivered {delivered ? money((d.costs.total ?? 0) / delivered * 1000) : '—'}</p>
            <p className="text-xs text-gray-500">Text costs come from Sendivo&apos;s own billing per message. AI and data costs show once their rates are set on the server.</p>
          </div>
          <div className={card + ' space-y-2'}>
            <h2 className={h2}>Latest events</h2>
            <table className="min-w-full text-sm">
              <thead className="text-gray-600"><tr>{['Time', 'Homeowner', 'What happened', 'By'].map((h) => <th key={h} className="text-left font-medium py-1">{h}</th>)}</tr></thead>
              <tbody>
                {(d.events || []).length === 0 && <tr><td colSpan={4} className="py-2 text-gray-500">None in this range.</td></tr>}
                {(d.events || []).map((e: Row, i: number) => {
                  const h = e.enrollments?.homeowners;
                  return <tr key={i} className="border-t"><td className="py-1 whitespace-nowrap">{etTime(e.at)}</td><td className="py-1">{h ? `${h.first_name || ''} ${h.last_name || ''}`.trim() : '—'}</td><td className="py-1">{String(e.type).replace(/_/g, ' ')}</td><td className="py-1">{e.actor}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
