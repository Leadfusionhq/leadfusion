'use client';

// Conversations: flagged replies (AI not sure, asked for a person, unknown utility, flagged) so the Knowledge Base can be fixed.
// "Send to Knowledge Base" saves the right answer as a DRAFT (review_fix); it reaches the AI only once published there.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { LF_ADMIN_API } from '@/utils/apiUrl';
import { useToken, btn, btnMain, input, runAction } from '@/components/lf-admin/LfTable';
import { ccGet, campaignUrl, Row, etTime, card, label } from '../cc';

const REASONS: Record<string, string> = { needs_human: 'Asked for a person', unsure: 'Not sure', repeated_question: 'Repeated question', opt_out_after_ai: 'Opted out after an AI text', unknown_utility: 'Unknown utility', flagged: 'Flagged' };
const VIEWS: [string, string][] = [['open', 'Needs review'], ['fixed', 'Fixed'], ['good', 'AI was fine'], ['dismissed', 'Dismissed']];

function Item({ r, campaign, reload }: { r: Row; campaign: Row; reload: () => void }) {
  const token = useToken();
  const [answer, setAnswer] = useState('');
  const [topic, setTopic] = useState('');
  const [scope, setScope] = useState('campaign');
  const [thread, setThread] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const ho = r.messages?.enrollments?.homeowners;
  const send = async () => {
    setBusy(true);
    try { await runAction('review_fix', { id: r.id, topic: topic || (r.homeowner_text || '').slice(0, 60), answer, scope }, token); reload(); } catch { /* toast */ } finally { setBusy(false); }
  };
  const mark = async (status: string) => { try { await runAction('review_mark', { id: r.id, status }, token); reload(); } catch { /* toast */ } };
  const openThread = async () => {
    if (thread) { setThread(null); return; }
    if (!r.enrollment_id) return;
    try { const t = await ccGet<{ rows: Row[] }>(LF_ADMIN_API.CC_THREAD.replace(':id', String(r.enrollment_id)), undefined, token); setThread(t.rows || []); } catch { /* toast */ }
  };
  const state = (campaign.geo_states || [])[0];
  return (
    <div className={card + ' space-y-2'}>
      <div className="text-xs text-gray-600">{ho ? `${ho.first_name || ''} ${ho.last_name || ''}`.trim() : 'Homeowner'} · {etTime(r.created_at)} · step: {r.messages?.enrollments?.stage || '—'} · <b>{REASONS[r.reason] || r.reason}</b> · sure: {r.messages?.confidence ?? '—'}{r.note ? ` · note: ${r.note}` : ''}</div>
      <div className="grid md:grid-cols-2 gap-2 text-sm">
        <div><span className={label}>Homeowner asked</span><div className="bg-gray-100 rounded p-2 whitespace-pre-wrap">{r.homeowner_text || '—'}</div></div>
        <div><span className={label}>AI answered</span><div className="bg-blue-50 rounded p-2 whitespace-pre-wrap">{r.ai_text || '—'}</div></div>
      </div>
      {r.status === 'open' ? (
        <>
          <div className="grid md:grid-cols-[1fr_220px] gap-2">
            <label className="text-sm"><span className={label}>Right answer for next time</span><textarea className={input} rows={2} value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>
            <div className="space-y-2">
              <label className="text-sm block"><span className={label}>Topic</span><input className={input} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="short name" /></label>
              <label className="text-sm block"><span className={label}>Use it for</span>
                <select className={input} value={scope} onChange={(e) => setScope(e.target.value)}>
                  <option value="campaign">This campaign</option>
                  <option value="product">All {campaign.product_key || 'product'} campaigns</option>
                  {state && <option value="state">All {state} campaigns</option>}
                  <option value="all">Every campaign</option>
                </select>
              </label>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={btnMain} disabled={busy || !answer.trim()} onClick={send}>Send to Knowledge Base</button>
            <button className={btn} onClick={() => mark('good')}>AI was fine</button>
            <button className={btn} onClick={() => mark('dismissed')}>Dismiss</button>
            <button className={btn} onClick={openThread}>{thread ? 'Hide conversation' : 'Open full conversation'}</button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2 items-center text-sm">
          {r.better_answer && <span className="text-gray-700">Better answer: {r.better_answer}</span>}
          <span className="text-xs text-gray-500">{r.reviewed_by ? `by ${r.reviewed_by}, ${etTime(r.reviewed_at)}` : ''}</span>
          <button className={btn} onClick={() => mark('open')}>Reopen</button>
          <button className={btn} onClick={openThread}>{thread ? 'Hide conversation' : 'Open full conversation'}</button>
        </div>
      )}
      {thread && (
        <div className="space-y-1 border-t pt-2">
          {thread.map((m) => <div key={m.id} className={`max-w-[80%] rounded p-2 text-sm ${m.direction === 'out' ? 'bg-blue-50 ml-auto' : 'bg-gray-100'}`}>{m.body}<div className="text-xs text-gray-500">{etTime(m.sent_at)}{m.ai_reading ? ` · ${m.ai_reading}` : ''}</div></div>)}
        </div>
      )}
    </div>
  );
}

export default function ConversationsTab({ code, campaign }: { code: string; campaign: Row }) {
  const token = useToken();
  const [view, setView] = useState('open');
  const [rows, setRows] = useState<Row[] | null>(null);
  const load = useCallback(async () => {
    try { const r = await ccGet<{ rows: Row[] }>(campaignUrl(code, '/conversations'), { status: view }, token); setRows(r.rows || []); } catch { setRows([]); }
  }, [code, view, token]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1">{VIEWS.map(([k, l]) => <button key={k} className={`${btn} ${view === k ? 'bg-blue-50 border-blue-400 text-blue-800' : ''}`} onClick={() => setView(k)}>{l}{k === view && rows ? ` (${rows.length})` : ''}</button>)}</div>
      <p className="text-xs text-gray-500">Flagged when the AI wasn&apos;t sure, asked for a person, didn&apos;t know a utility, or someone flagged it. &quot;Send to Knowledge Base&quot; saves the answer as a draft; it goes live for the AI once someone publishes it in the <Link className="text-blue-600 underline" href="/admin/knowledge-base">Knowledge Base</Link>.</p>
      {rows === null && <div className="text-sm text-gray-500">Loading…</div>}
      {rows?.length === 0 && <div className="text-sm text-gray-500">Nothing here.</div>}
      {rows?.map((r) => <Item key={r.id} r={r} campaign={campaign} reload={load} />)}
    </div>
  );
}
