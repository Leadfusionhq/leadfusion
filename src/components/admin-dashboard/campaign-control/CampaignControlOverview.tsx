'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronDown, ChevronRight, AlertTriangle, Check, X } from 'lucide-react';
import PreviewBanner from './PreviewBanner';
import { TOTALS, BALANCES, HOUSE, BUYERS, APPOINTMENTS } from './sampleData';

const RANGES = ['Today', 'Yesterday', 'This week'];
const APPT_FILTERS = ['All', 'AI set', 'Caller set', 'George booked'];

function OnOff({ initial }: { initial: boolean }) {
  // Visual only — saves nothing.
  const [on, setOn] = useState(initial);
  return (
    <button
      type="button"
      onClick={() => setOn(!on)}
      aria-pressed={on}
      aria-label={on ? 'Campaign on (preview only)' : 'Campaign off (preview only)'}
      className={`inline-flex h-7 w-12 items-center rounded-full px-1 transition ${on ? 'bg-emerald-600' : 'bg-gray-300'}`}
    >
      <span className={`h-5 w-5 rounded-full bg-white shadow transition ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

const th = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500';
const td = 'px-3 py-3 align-top text-sm text-gray-700';

export default function CampaignControlOverview() {
  const [range, setRange] = useState('Today');
  const [apptFilter, setApptFilter] = useState('All');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const appts = APPOINTMENTS.filter((a) => apptFilter === 'All' || a.kind === apptFilter);

  return (
    <div className="space-y-6">
      <PreviewBanner />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaign control</h1>
          <p className="text-sm text-gray-500">All times Eastern</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1" role="group" aria-label="Date range">
            {RANGES.map((r) => (
              <button key={r} type="button" onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1.5 text-sm ${range === r ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{r}</button>
            ))}
          </div>
          <button type="button" disabled className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-400" title="Not connected yet">Campaigns to run today</button>
          <button type="button" disabled className="rounded-lg bg-gray-300 px-3 py-2 text-sm font-semibold text-white" title="Not connected yet">+ New campaign</button>
        </div>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {TOTALS.map((t) => (
          <div key={t.label} className={`rounded-xl border bg-white p-4 ${t.warn ? 'border-red-200' : 'border-gray-200'}`}>
            <div className="text-xs text-gray-500">{t.label}</div>
            <div className={`mt-1 text-2xl font-bold ${t.warn ? 'text-red-600' : 'text-gray-900'}`}>{t.value}</div>
            <div className="text-xs text-gray-500">{t.sub}</div>
          </div>
        ))}
      </div>

      {/* Balances */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        {BALANCES.map((b) => (
          <div key={b.name} className={`rounded-xl border bg-white p-4 ${b.low ? 'border-amber-300' : 'border-gray-200'}`}>
            <div className="text-xs text-gray-500">{b.name}{b.name !== 'Lead Fusion (house)' ? ' · balance' : ''}</div>
            <div className="mt-1 text-xl font-bold text-gray-900">{b.value}</div>
            <div className="text-xs text-gray-500">{b.sub}</div>
          </div>
        ))}
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex items-center gap-1 text-sm font-semibold text-amber-900"><AlertTriangle size={15} /> Low balance warning</div>
          <div className="mt-1 text-xs text-amber-900">Shows here before a buyer runs out, since a failed charge pauses their campaign.</div>
        </div>
      </div>

      {/* House */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-gray-900">Lead Fusion (house) — catch-all campaign</h2>
          <p className="text-sm text-gray-500">What Lead Fusion produces on its own, before a buyer is picked. Leads go to Ana in Close, appointments go to George, and George assigns them to a buyer.</p>
          <p className="mt-1 text-xs text-gray-500">LF House · ID [new — not created on the site yet] · 9 on George’s list · 4 assigned today</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50"><tr>
              <th className={th}>n8n campaign</th><th className={th}>Source · schedule</th><th className={th}>Sends to</th>
              <th className={th}>AI set</th><th className={th}>Today: produced · set · sent</th><th className={th}>On / off</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {HOUSE.map((h) => (
                <tr key={h.key}>
                  <td className={td}>
                    <div className="font-semibold text-gray-900">{h.name}</div>
                    <div className="text-xs text-gray-500">{h.meta}</div>
                    <div className="mt-1 flex gap-3 text-xs">
                      <Link className="underline" href={`/admin/campaign-control/${h.key}`}>Edit settings</Link>
                      <Link className="underline" href={`/admin/campaign-control/${h.key}/run`}>View run</Link>
                    </div>
                  </td>
                  <td className={td}><div>{h.source}</div><div className="text-xs text-gray-500">{h.scope} · {h.schedule}</div><div className="text-xs text-gray-500">{h.scheduleNote}</div></td>
                  <td className={td}><div>{h.leadsTo}</div><div>{h.apptsTo}</div></td>
                  <td className={td}>{h.aiSet ? 'On' : 'Off'}</td>
                  <td className={td}>
                    <div className="font-medium">{h.produced} · {h.set} · {h.sent}</div>
                    <div className={`inline-flex items-center gap-1 text-xs ${h.confirmedOk ? 'text-emerald-700' : 'text-red-600'}`}>
                      {h.confirmedOk ? <Check size={12} /> : <X size={12} />}{h.confirmed}
                    </div>
                    {h.progress && <div className="text-xs text-gray-500">{h.progress}</div>}
                  </td>
                  <td className={td}>
                    <OnOff initial={h.on} />
                    {!h.on && h.off && (
                      <div className="mt-1 text-xs text-gray-500">
                        Turned off by {h.off.by === 'us' ? 'us' : h.off.by === 'buyer' ? 'the buyer' : 'low balance'} · {h.off.who}{h.off.note ? ` · ${h.off.note}` : ''}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Buyers */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-gray-900">Lead Fusion users <span className="text-sm font-normal text-gray-500">· active campaigns on leadfusionhq.com, grouped by client</span></h2>
          <div className="flex gap-3 text-sm">
            <button type="button" className="underline" onClick={() => setOpen(Object.fromEntries(BUYERS.map((b) => [b.name, true])))}>Expand all</button>
            <button type="button" className="underline" onClick={() => setOpen({})}>Collapse all</button>
          </div>
        </div>
        <div className="divide-y divide-gray-100">
          {BUYERS.map((b) => (
            <div key={b.name}>
              <button type="button" onClick={() => setOpen({ ...open, [b.name]: !open[b.name] })}
                aria-expanded={!!open[b.name]}
                className="flex w-full flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3 text-left hover:bg-gray-50">
                <span className="inline-flex items-center gap-1 font-semibold text-gray-900">
                  {open[b.name] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}{b.name}
                </span>
                <span className="text-sm text-gray-500">{b.company}</span>
                <span className="text-sm text-gray-600">Campaigns {b.campaigns.length}</span>
                <span className="text-sm text-gray-600">Today — leads · — appts · $— spent</span>
                <span className="ml-auto text-sm font-semibold text-gray-900">Balance {b.balance}</span>
              </button>
              {open[b.name] && (
                <div className="overflow-x-auto px-5 pb-4">
                  <table className="min-w-full">
                    <thead className="bg-gray-50"><tr>
                      <th className={th}>Campaign · ID · price</th><th className={th}>Coverage</th><th className={th}>Fed by</th>
                      <th className={th}>Today: leads · appts · spent</th><th className={th}>On / off</th>
                    </tr></thead>
                    <tbody className="divide-y divide-gray-100">
                      {b.campaigns.map((c) => (
                        <tr key={c.key}>
                          <td className={td}>
                            <div className="font-semibold text-gray-900">{c.name}</div>
                            <div className="text-xs text-gray-500">{c.cmp} · filter set {c.filterSet} · {c.price} / lead</div>
                            <div className="mt-1 flex gap-3 text-xs">
                              <Link className="underline" href={`/admin/campaign-control/${c.key}`}>Edit settings</Link>
                              <Link className="underline" href={`/admin/campaign-control/${c.key}/run`}>View run</Link>
                            </div>
                          </td>
                          <td className={td}>{c.coverage}</td>
                          <td className={`${td} ${c.fedByWarn ? 'text-amber-700' : ''}`}>{c.fedBy}</td>
                          <td className={td}>— · — · —</td>
                          <td className={td}><OnOff initial={c.on} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <p className="text-xs text-gray-500">
        Campaigns with a buyer are named exactly as on the Lead Fusion website for that filter set. Campaigns with no single buyer sit under the Lead Fusion (house) campaign; when George books one, it moves to that buyer’s campaign. Schedule and Sends to are view-only here; change them on the campaign page. When a campaign is off it shows why: turned off by us, by the buyer, or by low balance.
      </p>

      {/* Appointments */}
      <section className="rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-gray-900">Appointments</h2>
          <div className="inline-flex rounded-lg border border-gray-200 p-1" role="group" aria-label="Appointment filter">
            {APPT_FILTERS.map((f) => (
              <button key={f} type="button" onClick={() => setApptFilter(f)}
                className={`rounded-md px-3 py-1 text-sm ${apptFilter === f ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{f}</button>
            ))}
          </div>
        </div>
        <ul className="divide-y divide-gray-100">
          {appts.map((a, i) => (
            <li key={i} className="px-5 py-3 text-sm">
              <div className="text-xs text-gray-500">{a.time} · {a.kind} · {a.campaign}</div>
              <div className="font-medium text-gray-900">{a.line}</div>
              <div className={`inline-flex items-center gap-1 text-xs ${a.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                {a.ok ? <Check size={12} /> : <X size={12} />}{a.status}
                {!a.ok && <button type="button" disabled className="ml-2 rounded border border-gray-200 px-2 py-0.5 text-gray-400" title="Not connected yet">Resend</button>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
