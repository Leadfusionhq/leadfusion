'use client';

// Change history: every change to this campaign, its lists and its booking, with who, when, before and after.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToken, btn } from '@/components/lf-admin/LfTable';
import { ccGet, campaignUrl, Row, etTime } from '../cc';

const FILTERS: [string, string][] = [['all', 'All changes'], ['onoff', 'On / off'], ['setup', 'Setup'], ['booking', 'Booking'], ['tests', 'Tests'], ['website', 'From the website']];
const TEST_KEYS = ['test_passed_at', 'test_passed_by', 'test_fingerprint'];
const NEEDS_TEST = ['first_text', 'followup_text', 'script_id', 'knowledge_sheet_id', 'company_id', 'company_mode', 'generic_company_name', 'booking_setting_id'];
const short = (v: unknown) => { if (v === null || v === undefined) return '—'; const s = typeof v === 'object' ? JSON.stringify(v) : String(v); return s.length > 160 ? s.slice(0, 160) + '…' : s; };

export default function HistoryTab({ code }: { code: string }) {
  const token = useToken();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [f, setF] = useState('all');
  const load = useCallback(async () => {
    try { const r = await ccGet<{ rows: Row[] }>(campaignUrl(code, '/history'), undefined, token); setRows(r.rows || []); } catch { setRows([]); }
  }, [code, token]);
  useEffect(() => { load(); }, [load]);

  // One line per changed field.
  const lines = useMemo(() => (rows || []).flatMap((r) => {
    const n = (r.new_values || {}) as Row; const o = (r.old_values || {}) as Row;
    const keys = r.action === 'update' ? Object.keys(n) : ['(row)'];
    return keys.map((k) => ({
      at: r.at, who: r.who, table: r.table_name, action: r.action, field: k,
      before: k === '(row)' ? (r.action === 'insert' ? '—' : short(o)) : short(o[k]), after: k === '(row)' ? (r.action === 'delete' ? '—' : short(n)) : short(n[k]),
      kind: r.table_name === 'booking_settings' ? 'booking' : k === 'is_on' || k === 'off_reason' ? 'onoff' : TEST_KEYS.includes(k) ? 'tests' : /sync|website/i.test(String(r.who)) ? 'website' : 'setup',
      newTest: NEEDS_TEST.includes(k) || r.table_name === 'booking_settings',
    }));
  }), [rows]);
  const shown = lines.filter((l) => f === 'all' || l.kind === f);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 items-center">
        {FILTERS.map(([k, l]) => <button key={k} className={`${btn} ${f === k ? 'bg-blue-50 border-blue-400 text-blue-800' : ''}`} onClick={() => setF(k)}>{l}</button>)}
        <span className="text-xs text-gray-500 ml-2">Newest first · every change is kept</span>
      </div>
      <div className="overflow-x-auto bg-white border rounded">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-600"><tr>{['When', 'Who', 'What', 'Before', 'After', ''].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {rows === null && <tr><td colSpan={6} className="px-3 py-3 text-gray-500">Loading…</td></tr>}
            {rows && shown.length === 0 && <tr><td colSpan={6} className="px-3 py-3 text-gray-500">No changes.</td></tr>}
            {shown.map((l, i) => (
              <tr key={i} className="border-t align-top">
                <td className="px-3 py-2 whitespace-nowrap">{etTime(l.at)}</td>
                <td className="px-3 py-2">{l.who}</td>
                <td className="px-3 py-2">{l.table === 'campaigns' ? '' : `${l.table.replace('_', ' ')} · `}{l.action === 'update' ? l.field.replace(/_/g, ' ') : l.action}</td>
                <td className="px-3 py-2 max-w-[320px] break-words">{l.before}</td>
                <td className="px-3 py-2 max-w-[320px] break-words">{l.after}</td>
                <td className="px-3 py-2 text-xs text-amber-700">{l.newTest && l.action === 'update' ? 'New test needed' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">Who is the person signed in, the website sync, or an automatic rule (low balance, buyer paused).</p>
    </div>
  );
}
