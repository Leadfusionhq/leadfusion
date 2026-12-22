'use client';

// Test: send the real first text to a test phone (works while the campaign is off), reset the phone, mark passed.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useToken, btn, btnMain, input } from '@/components/lf-admin/LfTable';
import { ccGet, ccSend, campaignUrl, Row, etTime, card, h2, label } from '../cc';

const CHECKS = ['First text arrived and reads right', 'Questions asked in the right order', 'A question got a sensible answer', 'Appointment booked at the right time and zone', 'STOP took the phone off'];

export default function TestTab({ code, reload }: { code: string; reload: () => void }) {
  const token = useToken();
  const [d, setD] = useState<Row | null>(null);
  const [phone, setPhone] = useState('');
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await ccGet(campaignUrl(code, '/test'), undefined, token);
      setD(r);
      setPhone((p) => p || r.phones?.[0]?.phone || '');
    } catch { /* toast */ }
  }, [code, token]);
  useEffect(() => { load(); }, [load]);

  const act = async (a: string, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    try { await ccSend('post', campaignUrl(code, `/test/${a}`), { phone }, token); await load(); reload(); } catch { /* toast */ } finally { setBusy(false); }
  };
  const msgs = (d?.messages || []).filter((m: Row) => !phone || m.enrollments?.homeowners?.phone === phone || m.to_number === phone || m.from_number === phone);

  return (
    <div className="grid lg:grid-cols-[360px_1fr] gap-4 items-start">
      <div className="space-y-4">
        {d?.new_test_needed && <div className="border border-amber-300 bg-amber-50 rounded p-3 text-sm text-amber-900">New test needed. {d.test_passed_at ? `Last passed ${etTime(d.test_passed_at)} by ${d.test_passed_by}, but something changed since.` : 'No test has passed yet.'} The campaign can&apos;t be turned on until a test passes.</div>}
        <div className={card + ' space-y-3'}>
          <h2 className={h2}>Run a test</h2>
          <p className="text-xs text-gray-600">Works while the campaign is off. The test phone gets the real first text and talks to the real AI. Test bookings stay inside: nothing goes to Close, the buyer, billing or the PE CRM.</p>
          <label className="text-sm block"><span className={label}>Test phone</span>
            <select className={input} value={phone} onChange={(e) => setPhone(e.target.value)}>
              {(d?.phones || []).length === 0 && <option value="">No test phones yet</option>}
              {(d?.phones || []).map((p: Row) => <option key={p.phone} value={p.phone}>{p.name} · {p.phone}</option>)}
            </select>
            <Link className="text-xs text-blue-600 underline" href="/admin/lf-admin">Manage test phones in Admin</Link>
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={btnMain} disabled={busy || !phone} onClick={() => act('start')}>Send first text</button>
            <button className={btn} disabled={busy || !phone} onClick={() => act('reset', `Clear all test history for ${phone}?`)}>Reset this phone</button>
          </div>
          <p className="text-xs text-gray-500">The first text goes out on the next LF – Outbound run (every 5 minutes once it&apos;s switched on).</p>
        </div>
        <div className={card + ' space-y-2'}>
          <h2 className={h2}>Checklist</h2>
          {CHECKS.map((t, i) => <label key={t} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!checked[i]} onChange={(e) => setChecked({ ...checked, [i]: e.target.checked })} /> {t}</label>)}
          <button className={btnMain} disabled={busy || CHECKS.some((_, i) => !checked[i])} onClick={() => act('pass', 'Mark this test passed? It lets the campaign be turned on.')}>Mark test passed</button>
          <p className="text-xs text-gray-500">Needs at least one reply from a test phone. Tick every line first.</p>
        </div>
        <div className={card + ' text-sm space-y-1'}>
          <div className="font-semibold">Past passes</div>
          {(d?.passes || []).length === 0 && <div className="text-gray-500">None yet.</div>}
          {(d?.passes || []).map((p: Row, i: number) => <div key={i}>Passed · {etTime(p.at)} · {p.who}</div>)}
        </div>
      </div>
      <div className={card + ' space-y-2'}>
        <div className="flex items-center justify-between"><h2 className={h2}>Live test conversation</h2><button className={btn} onClick={load}>Refresh</button></div>
        <p className="text-xs text-gray-500">Each AI reply shows what it understood and how sure it was.</p>
        {msgs.length === 0 && <div className="text-sm text-gray-500">No test texts yet for this phone.</div>}
        <div className="space-y-2">
          {msgs.map((m: Row) => (
            <div key={m.id} className={`max-w-[80%] rounded p-2 text-sm ${m.direction === 'out' ? 'bg-blue-50 ml-auto' : 'bg-gray-100'}`}>
              <div className="whitespace-pre-wrap">{m.body}</div>
              <div className="text-xs text-gray-500 mt-1">{etTime(m.sent_at)} · {m.status || ''}{m.direction === 'in' && (m.ai_reading || m.confidence != null) ? ` · read as: ${m.ai_reading || '—'} · sure: ${m.confidence ?? '—'}` : ''}{m.enrollments?.stage ? ` · step: ${m.enrollments.stage}` : ''}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
