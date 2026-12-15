'use client';

import Link from 'next/link';
import { useState } from 'react';
import PreviewBanner from './PreviewBanner';
import { findCampaign, BUYERS } from './sampleData';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SOURCES = [
  'Cold-sms-Project · solar',
  'Cold-sms-Project · ocean',
  'Cold-sms-Project · eli (CompCurve raw)',
  'Lead Locker aged · old_leads',
  'Uploaded list (DealMachine, CSV)',
];

const card = 'rounded-xl border border-gray-200 bg-white p-5';
const h2 = 'text-base font-semibold text-gray-900';
const field = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm';

export default function CampaignSettings({ campaignKey }: { campaignKey: string }) {
  const c = findCampaign(campaignKey);
  const [days, setDays] = useState(DAYS.map((d) => ({ d, runs: true, fresh: d === 'Sun' ? '200' : '500', refresh: d === 'Sat' || d === 'Sun' })));
  const [leadsTo, setLeadsTo] = useState('close');
  const [apptsTo, setApptsTo] = useState('george');
  const [aiOn, setAiOn] = useState(true);
  const buyerCampaigns = BUYERS.flatMap((b) => b.campaigns.map((x) => ({ ...x, buyer: b.name })));

  if (!c) return <div className="p-6">Campaign not found. <Link className="underline" href="/admin/campaign-control">Back to all campaigns</Link></div>;

  return (
    <div className="space-y-5">
      <PreviewBanner />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/campaign-control" className="text-sm underline">← All campaigns</Link>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">{c.name} — settings</h1>
          <p className="text-sm text-gray-500">{c.sub}</p>
        </div>
        <div className="flex gap-2">
          {['Pause', 'Run now', 'Save changes'].map((b) => (
            <button key={b} type="button" disabled title="Not connected yet" className="rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-400">{b}</button>
          ))}
        </div>
      </div>

      <section className={card}>
        <h2 className={h2}>1 · Data source <span className="font-normal text-gray-500">(Supabase)</span></h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <label className="text-sm text-gray-700">Source
            <select className={field} defaultValue={SOURCES[1]}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
          <label className="text-sm text-gray-700">States<input className={field} defaultValue="PA" /></label>
          <label className="text-sm text-gray-700">ZIP list
            <select className={field} defaultValue="all"><option value="all">All ZIPs</option><option>PA Energy Community – 637 ZIPs</option></select>
          </label>
        </div>
        <p className="mt-3 text-xs text-gray-500">Skips anyone texted in the last [30] days or already in Close. DNC-flagged records stay in and carry their flag.</p>
      </section>

      <section className={card}>
        <h2 className={h2}>2 · Schedule</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <label className="text-sm text-gray-700">Start (ET)<input className={field} defaultValue="9:30 AM" /></label>
          <label className="text-sm text-gray-700">Stop (ET)<input className={field} defaultValue="7:00 PM" /></label>
          <label className="text-sm text-gray-700">Batches of<input className={field} defaultValue="100" /></label>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr>
              <th className="px-3 py-2">Day</th><th className="px-3 py-2">Runs</th><th className="px-3 py-2">Fresh texts</th><th className="px-3 py-2">Refresh</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {days.map((row, i) => (
                <tr key={row.d}>
                  <td className="px-3 py-2 font-medium">{row.d}</td>
                  <td className="px-3 py-2"><input type="checkbox" aria-label={`${row.d} runs`} checked={row.runs} onChange={(e) => setDays(days.map((r, j) => j === i ? { ...r, runs: e.target.checked } : r))} /></td>
                  <td className="px-3 py-2"><input aria-label={`${row.d} fresh texts`} className="w-24 rounded border border-gray-300 px-2 py-1" value={row.fresh} onChange={(e) => setDays(days.map((r, j) => j === i ? { ...r, fresh: e.target.value } : r))} /></td>
                  <td className="px-3 py-2"><input type="checkbox" aria-label={`${row.d} refresh`} checked={row.refresh} onChange={(e) => setDays(days.map((r, j) => j === i ? { ...r, refresh: e.target.checked } : r))} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gray-500">Fresh = records never texted, up to the number set. Refresh on = re-text everyone texted earlier this week who hasn’t replied. A day can do both.</p>
      </section>

      <section className={card}>
        <h2 className={h2}>3 · Where LEADS go <span className="font-normal text-gray-500">(interested, no appointment)</span></h2>
        <div className="mt-3 space-y-2 text-sm">
          {[
            ['close', 'Close — callers work them', 'Lead source tag · assigned to Ana'],
            ['buyer', 'Straight to customer — leadfusionhq campaign', 'Charged per lead at that campaign’s price'],
            ['both', 'Both — sell to customer and copy to Close', ''],
          ].map(([v, label, sub]) => (
            <label key={v} className="flex items-start gap-2">
              <input type="radio" name="leadsTo" checked={leadsTo === v} onChange={() => setLeadsTo(v)} className="mt-1" />
              <span><span className="font-medium">{label}</span>{sub && <span className="block text-xs text-gray-500">{sub}</span>}</span>
            </label>
          ))}
        </div>
        {leadsTo !== 'close' && (
          <label className="mt-3 block text-sm text-gray-700">Lead Fusion campaign (from leadfusionhq.com)
            <select className={field}>
              {buyerCampaigns.map((x) => <option key={x.key}>{x.name} · {x.cmp} · filter set {x.filterSet} · {x.coverage} · {x.price} — {x.buyer}</option>)}
            </select>
          </label>
        )}
      </section>

      <section className={card}>
        <h2 className={h2}>4 · AI-set appointments</h2>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={aiOn} onChange={(e) => setAiOn(e.target.checked)} /> AI setting on</label>
        {aiOn ? (
          <div className="mt-2 space-y-2 text-sm">
            <label className="flex items-start gap-2"><input type="radio" name="appts" checked={apptsTo === 'george'} onChange={() => setApptsTo('george')} className="mt-1" />
              <span><span className="font-medium">George handoff calendar (appointments@)</span><span className="block text-xs text-gray-500">George confirms, then books the buyer · no answer → back to Ana</span></span></label>
            <label className="flex items-start gap-2"><input type="radio" name="appts" checked={apptsTo === 'buyer'} onChange={() => setApptsTo('buyer')} className="mt-1" />
              <span><span className="font-medium">Straight to buyer calendar</span><span className="block text-xs text-gray-500">Scott · Pro Energy · REA · GeoEnergy</span></span></label>
          </div>
        ) : <p className="mt-2 text-xs text-gray-500">AI setting is off: every interested reply follows section 3 as a plain lead.</p>}
      </section>

      <section className={card}>
        <h2 className={h2}>5 · Confirmation rules</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-700">
          <li>A lead to a customer counts as sent only when leadfusionhq returns “Lead received” and the buyer text/email is delivered.</li>
          <li>A lead to Close counts as sent only when Close returns a lead id.</li>
          <li>Anything not confirmed in [10] minutes shows red on the overview and emails brett@leadfusionhq.com.</li>
        </ul>
      </section>
    </div>
  );
}
