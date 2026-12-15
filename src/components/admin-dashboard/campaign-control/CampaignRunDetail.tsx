'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import PreviewBanner from './PreviewBanner';
import { findCampaign } from './sampleData';

const RANGES = ['Today', 'Yesterday', 'This week', 'This month', 'This year'];
const card = 'rounded-xl border border-gray-200 bg-white p-5';

function Stat({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-xl font-bold ${warn ? 'text-red-600' : 'text-gray-900'}`}>{value}</div>
      {sub && <div className="text-xs text-gray-500">{sub}</div>}
    </div>
  );
}

const LEADS = [
  { who: 'J. Kline', where: 'Allentown · 11:02 AM', type: 'AI appt', to: 'George → REA · Wed 6 PM', conf: 'George calendar · REA calendar · leadfusionhq paid', ok: true, now: 'Booked by George' },
  { who: 'M. Ortiz', where: 'Reading · 10:48 AM', type: 'Lead', to: 'Close · Ana', conf: 'Close lead created', ok: true, now: 'Handoff to George 3:30' },
  { who: 'T. Haines', where: 'Lancaster · 10:31 AM', type: 'AI appt', to: 'George', conf: 'George calendar', ok: true, now: 'No answer → Ana' },
  { who: 'S. Becker', where: 'Bethlehem · 10:12 AM', type: 'Lead', to: 'Close · Ana', conf: 'Close lead created', ok: true, now: 'Called 2× · callback' },
  { who: 'R. Diaz', where: 'example of a failure', type: 'Lead', to: 'Close · Ana', conf: 'Close returned an error', ok: false, now: 'Not delivered' },
];

export default function CampaignRunDetail({ campaignKey }: { campaignKey: string }) {
  const c = findCampaign(campaignKey);
  const [range, setRange] = useState('Today');
  if (!c) return <div className="p-6">Campaign not found. <Link className="underline" href="/admin/campaign-control">Back to all campaigns</Link></div>;

  return (
    <div className="space-y-5">
      <PreviewBanner />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/campaign-control" className="text-sm underline">← All campaigns</Link>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">{c.name} — run detail</h1>
          <p className="text-sm text-gray-500">{c.sub}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/admin/campaign-control/${campaignKey}`} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">Settings</Link>
          <button type="button" disabled title="Not connected yet" className="rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-400">Export CSV</button>
        </div>
      </div>

      <div className="inline-flex flex-wrap rounded-lg border border-gray-200 bg-white p-1" role="group" aria-label="Date range">
        {RANGES.map((r) => (
          <button key={r} type="button" onClick={() => setRange(r)}
            className={`rounded-md px-3 py-1.5 text-sm ${range === r ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{r}</button>
        ))}
      </div>

      <section className={card}>
        <h2 className="font-semibold text-gray-900">Texting <span className="text-sm font-normal text-gray-500">· same layout as the “Texts, Dec 13” report · sample numbers</span></h2>
        <h3 className="mt-4 text-sm font-semibold text-gray-700">New first texts</h3>
        <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Stat label="Attempted by n8n" value="3,000" sub="pulled from Supabase" />
          <Stat label="Refused by carrier" value="1" sub="unsubscribe list" />
          <Stat label="Accepted" value="2,999" sub="5 batches of ~600" />
          <Stat label="Delivered" value="2,737" sub="91.3%" />
          <Stat label="Undeliverable" value="262" sub="8.7% · not routable 190 · invalid 68 · STOP 3 · spam 1" warn />
          <Stat label="Still pending" value="0" />
        </div>
        <h3 className="mt-5 text-sm font-semibold text-gray-700">Refresh</h3>
        <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Attempted" value="13" sub="texted earlier, no reply" /><Stat label="Delivered" value="13" sub="100%" />
          <Stat label="Undeliverable" value="0" /><Stat label="Still pending" value="0" />
        </div>
        <h3 className="mt-5 text-sm font-semibold text-gray-700">AI replies</h3>
        <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Sent" value="35" /><Stat label="Delivered" value="35" sub="100%" />
          <Stat label="Undeliverable" value="0" /><Stat label="Still pending" value="0" />
        </div>
      </section>

      <section className={card}>
        <h2 className="font-semibold text-gray-900">What came of it</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Delivered" value="2,785" sub="new + refresh" />
          <Stat label="Replied" value="42" sub="1.5% of delivered" />
          <Stat label="Leads produced" value="18" sub="interested" />
          <Stat label="AI appts set" value="3" sub="on George’s calendar" />
          <Stat label="Sent + confirmed" value="18 / 18" sub="Close lead id or booking app ok" />
        </div>
      </section>

      <section className={card}>
        <h2 className="font-semibold text-gray-900">Cost of this run</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-3 py-2">Item</th><th className="px-3 py-2">Count</th><th className="px-3 py-2">Rate</th><th className="px-3 py-2">Cost</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              <tr><td className="px-3 py-2">Texts sent</td><td className="px-3 py-2">3,047</td><td className="px-3 py-2">varies per message</td><td className="px-3 py-2">$[ ]</td></tr>
              <tr><td className="px-3 py-2">Data · CompCurve raw</td><td className="px-3 py-2">18 leads</td><td className="px-3 py-2">$1.50 / lead</td><td className="px-3 py-2">$27.00</td></tr>
              <tr><td className="px-3 py-2">AI replies (OpenAI)</td><td className="px-3 py-2">35</td><td className="px-3 py-2">$[rate]</td><td className="px-3 py-2">$[ ]</td></tr>
              <tr className="font-semibold"><td className="px-3 py-2">Total</td><td /><td /><td className="px-3 py-2">$[ ]</td></tr>
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <Stat label="Cost per lead" value="$[ ]" /><Stat label="Cost per AI appt" value="$[ ]" /><Stat label="Cost per 1,000 delivered" value="$[ ]" />
        </div>
      </section>

      <section className={card}>
        <h2 className="font-semibold text-gray-900">Every lead and appointment · with confirmation</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr>
              <th className="px-3 py-2">Homeowner</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Sent to</th><th className="px-3 py-2">Confirmation</th><th className="px-3 py-2">Now</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {LEADS.map((l) => (
                <tr key={l.who}>
                  <td className="px-3 py-2"><div className="font-medium">{l.who}</div><div className="text-xs text-gray-500">{l.where}</div></td>
                  <td className="px-3 py-2">{l.type}</td>
                  <td className="px-3 py-2">{l.to}</td>
                  <td className={`px-3 py-2 ${l.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                    <span className="inline-flex items-center gap-1">{l.ok ? <Check size={13} /> : <X size={13} />}{l.conf}</span>
                    {!l.ok && <button type="button" disabled title="Not connected yet" className="ml-2 rounded border border-gray-200 px-2 py-0.5 text-xs text-gray-400">Resend</button>}
                  </td>
                  <td className="px-3 py-2">{l.now}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
