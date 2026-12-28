'use client';

// One campaign: header (on/off with what's missing) + tabs Setup | Booking | Test | Activity & costs | Conversations | Change history.
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useToken, btn, btnMain } from '@/components/lf-admin/LfTable';
import { ccGet, ccSend, campaignUrl, Row } from './cc';
import SetupTab from './tabs/SetupTab';
import BookingTab from './tabs/BookingTab';
import TestTab from './tabs/TestTab';
import ConversationsTab from './tabs/ConversationsTab';
import ActivityTab from './tabs/ActivityTab';
import HistoryTab from './tabs/HistoryTab';

const TABS: [string, string][] = [['setup', 'Setup'], ['booking', 'Booking'], ['test', 'Test'], ['activity', 'Activity & costs'], ['conversations', 'Conversations'], ['history', 'Change history']];

export default function CCCampaign({ code }: { code: string }) {
  const token = useToken();
  const router = useRouter();
  const sp = useSearchParams();
  const tab = TABS.some(([k]) => k === sp.get('tab')) ? (sp.get('tab') as string) : 'setup';
  const [d, setD] = useState<Row | null>(null);
  const [err, setErr] = useState('');
  const [onErr, setOnErr] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  // Dec 28 2026: unsaved Setup changes are lost when you switch tabs or reload, so warn first.
  const [setupUnsaved, setSetupUnsaved] = useState(0);
  const leaveOk = () => setupUnsaved === 0 || window.confirm(`You have ${setupUnsaved} unsaved change${setupUnsaved === 1 ? '' : 's'} on Setup. Leave without saving?`);
  const [tmErr, setTmErr] = useState('');

  const load = useCallback(async () => {
    try { setErr(''); setD(await ccGet(campaignUrl(code), undefined, token)); } catch (e) { setErr((e as Row)?.message || 'Could not load'); }
  }, [code, token]);
  useEffect(() => { load(); }, [load]);

  const c = d?.campaign;
  // Test mode saves at once, like on/off (Dec 28 2026: a Setup checkbox was easy to untick without saving).
  const toggleTestMode = async () => {
    if (!c) return;
    setBusy(true); setTmErr('');
    try { await ccSend('patch', campaignUrl(code), { test_mode: !c.test_mode }, token); await load(); }
    catch (e) { setTmErr(String((e as Row)?.message || 'Could not change test mode')); }
    finally { setBusy(false); }
  };
  const toggle = async () => {
    if (!c) return;
    if (!leaveOk()) return;
    const turnOn = !c.is_on;
    let reason = '';
    if (!turnOn) { reason = window.prompt('Why are you turning it off?', 'Turned off by us') || ''; if (!reason) return; }
    setBusy(true); setOnErr(null);
    try { await ccSend('post', campaignUrl(code, '/onoff'), { on: turnOn, reason }, token); await load(); }
    catch (e) { setOnErr(((e as Row)?.missing as string[]) || [String((e as Row)?.message || 'Could not change')]); }
    finally { setBusy(false); }
  };

  return (
    <div className="p-6 space-y-4">
      <div className="text-sm"><Link className="text-blue-600 underline" href="/admin/campaign-control">← Campaign Control</Link></div>
      {err && <div className="text-sm text-red-600">{err}</div>}
      {!d && !err && <div className="text-sm text-gray-500">Loading…</div>}
      {c && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{d?.website?.name || c.name}</h1>
              <div className="text-sm text-gray-600">{c.campaign_code} · filter set {c.filter_set_id || '—'} · {c.kind} campaign · {c.product_key || 'no product'} · {(c.geo_states || []).join(', ') || `${(c.geo_zips || []).length} ZIPs`}</div>
            </div>
            <div className="flex items-center gap-2">
              <button className={`px-2 py-1 text-xs rounded border ${c.test_mode ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-white text-gray-700 border-gray-300'}`} disabled={busy} onClick={toggleTestMode}
                title={c.test_mode ? 'Texts go only to test phones. Click to switch test mode off (saves at once).' : 'Click to switch test mode on: texts go only to test phones (saves at once).'}>
                Test mode: {c.test_mode ? 'ON · turn off' : 'off · turn on'}
              </button>
              <span className={`px-2 py-1 text-xs rounded ${c.is_on ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>Campaign {c.is_on ? 'on' : 'off'}{!c.is_on && c.off_reason ? ` · ${c.off_reason}` : ''}</span>
              <button className={c.is_on ? btn : btnMain} disabled={busy} onClick={toggle}>{c.is_on ? 'Turn off' : 'Turn on'}</button>
            </div>
          </div>
          {tmErr && <div className="text-sm text-red-600">Test mode not changed: {tmErr}</div>}
          {(onErr || (!c.is_on && d?.missing?.length > 0)) && (
            <div className="border border-red-300 bg-red-50 rounded p-3 text-sm text-red-800">
              <div className="font-semibold">Can&apos;t turn on yet. Missing:</div>
              <ul className="list-disc ml-5">{(onErr || d?.missing || []).map((m: string) => <li key={m}>{m}</li>)}</ul>
              <div className="text-xs mt-1">Same list the database uses, so n8n and this page always agree.</div>
            </div>
          )}
          <div className="flex flex-wrap gap-1 border-b">
            {TABS.map(([k, l]) => (
              <button key={k} onClick={() => { if (k !== tab && tab === 'setup' && !leaveOk()) return; if (k !== tab) setSetupUnsaved(0); router.replace(`/admin/campaign-control/${encodeURIComponent(code)}?tab=${k}`); }} className={`px-3 py-2 text-sm -mb-px border-b-2 ${k === tab ? 'border-blue-600 text-blue-700 font-medium' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>{l}</button>
            ))}
          </div>
          {tab === 'setup' && <SetupTab d={d as Row} reload={load} onUnsaved={setSetupUnsaved} goTab={(k) => { if (!leaveOk()) return; setSetupUnsaved(0); router.replace(`/admin/campaign-control/${encodeURIComponent(code)}?tab=${k}`); }} />}
          {tab === 'booking' && <BookingTab d={d as Row} reload={load} />}
          {tab === 'test' && <TestTab code={code} reload={load} />}
          {tab === 'activity' && <ActivityTab code={code} />}
          {tab === 'conversations' && <ConversationsTab code={code} campaign={c} />}
          {tab === 'history' && <HistoryTab code={code} />}
        </>
      )}
    </div>
  );
}
