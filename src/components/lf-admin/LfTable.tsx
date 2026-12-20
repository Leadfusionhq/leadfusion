'use client';

// Plain table + add/edit form for one section of the new texting database (Admin, Knowledge Base, Homeowners, Lists).
// Functional first: looks get done once the pages are settled.
import { Fragment, ReactNode, useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import axiosWrapper from '@/utils/api';
import { LF_ADMIN_API } from '@/utils/apiUrl';

export type Row = Record<string, unknown>;
export type Col = {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'bool' | 'select' | 'array' | 'date' | 'int' | 'json' | 'time';
  options?: string[];
  edit?: boolean;      // shown in the edit form
  create?: boolean;    // shown in the add form (defaults to edit)
  hide?: boolean;      // in the form only, not a table column
  render?: (r: Row) => ReactNode;
  clip?: number;       // cut long text in the table
};
export type Filter = { key: string; label: string; options?: string[]; placeholder?: string };

export const fmtTime = (v: unknown) =>
  v ? new Date(String(v)).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET' : '';

export function show(v: unknown, type?: Col['type'], clip = 120): string {
  if (v === null || v === undefined || v === '') return '';
  if (type === 'time') return fmtTime(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  const s = String(v);
  return s.length > clip ? s.slice(0, clip) + '…' : s;
}

export function useToken() {
  return useSelector((s: RootState) => s.auth.token) ?? undefined;
}

export async function runAction(action: string, body: Record<string, unknown>, token?: string) {
  return axiosWrapper('post', LF_ADMIN_API.ACTION.replace(':action', action), body, token) as Promise<Record<string, unknown>>;
}

export const btn = 'px-2.5 py-1 text-xs rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50';
export const btnMain = 'px-3 py-1.5 text-sm rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50';
export const input = 'border border-gray-300 rounded px-2 py-1 text-sm w-full';

function FormField({ col, value, onChange }: { col: Col; value: unknown; onChange: (v: unknown) => void }) {
  const t = col.type || 'text';
  if (t === 'bool') return <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  if (t === 'select') {
    return (
      <select className={input} value={value === null || value === undefined ? '' : String(value)} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {(col.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (t === 'textarea' || t === 'json') {
    return <textarea className={input + ' font-mono'} rows={t === 'json' ? 10 : 5} value={value === null || value === undefined ? '' : String(value)} onChange={(e) => onChange(e.target.value)} />;
  }
  return <input className={input} type={t === 'date' ? 'date' : 'text'} value={value === null || value === undefined ? '' : String(value)} onChange={(e) => onChange(e.target.value)} />;
}

export function EditForm({ title, cols, initial, onSave, onClose }: { title: string; cols: Col[]; initial: Row; onSave: (v: Row) => Promise<void>; onClose: () => void }) {
  const [v, setV] = useState<Row>(() => {
    const o: Row = {};
    for (const c of cols) {
      const x = initial[c.key];
      o[c.key] = c.type === 'array' && Array.isArray(x) ? x.join(', ') : c.type === 'json' && x && typeof x === 'object' ? JSON.stringify(x, null, 2) : x;
    }
    return o;
  });
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-auto p-6">
      <div className="bg-white rounded shadow-lg w-full max-w-2xl p-5 space-y-3">
        <h3 className="font-semibold">{title}</h3>
        {cols.map((c) => (
          <label key={c.key} className="block text-sm">
            <span className="text-gray-600">{c.label}{c.type === 'array' ? ' (comma separated)' : ''}</span>
            <div className="mt-1"><FormField col={c} value={v[c.key]} onChange={(x) => setV({ ...v, [c.key]: x })} /></div>
          </label>
        ))}
        <div className="flex gap-2 justify-end pt-2">
          <button className={btn} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={btnMain} disabled={busy} onClick={async () => { setBusy(true); try { await onSave(v); onClose(); } catch { /* toast shows why */ } finally { setBusy(false); } }}>Save</button>
        </div>
      </div>
    </div>
  );
}

type Props = {
  resource: string;
  cols: Col[];
  keys: string[];
  filters?: Filter[];
  fixed?: Record<string, string>;          // filters always applied (not shown)
  startFilters?: Record<string, string>;
  canCreate?: boolean;
  createDefaults?: Row;
  canEdit?: (r: Row) => boolean;
  canDelete?: (r: Row) => boolean;
  actions?: (r: Row, reload: () => void) => ReactNode;
  expand?: (r: Row) => ReactNode;
  limit?: number;
  reloadKey?: number;
  note?: ReactNode;
};

export default function LfTable({ resource, cols, keys, filters = [], fixed = {}, startFilters = {}, canCreate, createDefaults = {}, canEdit, canDelete, actions, expand, limit = 50, reloadKey = 0, note }: Props) {
  const token = useToken();
  const [rows, setRows] = useState<Row[]>([]);
  const [more, setMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [f, setF] = useState<Record<string, string>>(startFilters);
  const [applied, setApplied] = useState<Record<string, string>>(startFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<{ row: Row; creating: boolean } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const fixedKey = JSON.stringify(fixed);

  const load = useCallback(async () => {
    try {
      setLoading(true); setError('');
      const r = await axiosWrapper('get', LF_ADMIN_API.RESOURCE.replace(':resource', resource), { limit, offset, ...applied, ...JSON.parse(fixedKey) }, token) as { rows: Row[]; more: boolean };
      setRows(r.rows || []); setMore(!!r.more);
    } catch (e) {
      setError((e as { message?: string })?.message || 'Could not load');
    } finally {
      setLoading(false);
    }
  }, [resource, limit, offset, applied, fixedKey, token, reloadKey]);
  useEffect(() => { load(); }, [load]);

  const rowKey = (r: Row) => Object.fromEntries(keys.map((k) => [k, r[k]]));
  const rid = (r: Row) => keys.map((k) => String(r[k])).join('/');
  const formCols = (creating: boolean) => cols.filter((c) => (creating ? (c.create ?? c.edit) : c.edit));
  const tableCols = cols.filter((c) => !c.hide);

  const save = async (v: Row, creating: boolean, original: Row) => {
    const url = LF_ADMIN_API.RESOURCE.replace(':resource', resource);
    const body: Row = {};
    for (const c of formCols(creating)) {
      if (c.type === 'json' && typeof v[c.key] === 'string') body[c.key] = v[c.key] ? JSON.parse(String(v[c.key])) : null;
      else body[c.key] = v[c.key];
    }
    if (creating) await axiosWrapper('post', url, { ...fixed, ...createDefaults, ...body }, token);
    else await axiosWrapper('patch', url, { key: rowKey(original), patch: body }, token);
    load();
  };

  const del = async (r: Row) => {
    if (!window.confirm('Delete this row? This cannot be undone.')) return;
    try { await axiosWrapper('post', LF_ADMIN_API.DELETE.replace(':resource', resource), { key: rowKey(r) }, token); load(); } catch { /* toast */ }
  };

  return (
    <div className="space-y-3">
      {note && <div className="text-sm text-gray-600">{note}</div>}
      <div className="flex flex-wrap items-end gap-2">
        {filters.map((x) => (
          <label key={x.key} className="text-xs text-gray-600">
            {x.label}
            {x.options ? (
              <select className={input + ' block min-w-[120px]'} value={f[x.key] || ''} onChange={(e) => setF({ ...f, [x.key]: e.target.value })}>
                <option value="">All</option>
                {x.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <input className={input + ' block min-w-[140px]'} placeholder={x.placeholder} value={f[x.key] || ''} onChange={(e) => setF({ ...f, [x.key]: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { setOffset(0); setApplied(f); } }} />
            )}
          </label>
        ))}
        {filters.length > 0 && <button className={btn} onClick={() => { setOffset(0); setApplied(f); }}>Apply</button>}
        <button className={btn} onClick={load}>Refresh</button>
        {canCreate && <button className={btnMain} onClick={() => setEditing({ row: { ...createDefaults }, creating: true })}>Add</button>}
      </div>
      {error && <div className="text-sm text-red-600">{error}</div>}
      <div className="overflow-x-auto bg-white border rounded">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              {tableCols.map((c) => <th key={c.key} className="px-3 py-2 text-left font-medium whitespace-nowrap">{c.label}</th>)}
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td className="px-3 py-3 text-gray-500" colSpan={tableCols.length + 1}>Loading…</td></tr>}
            {!loading && rows.length === 0 && <tr><td className="px-3 py-3 text-gray-500" colSpan={tableCols.length + 1}>Nothing here.</td></tr>}
            {!loading && rows.map((r) => (
              <Fragment key={rid(r)}>
                <tr className="border-t align-top">
                  {tableCols.map((c) => (
                    <td key={c.key} className="px-3 py-2 text-gray-800 max-w-[420px] whitespace-pre-wrap break-words">{c.render ? c.render(r) : show(r[c.key], c.type, c.clip)}</td>
                  ))}
                  <td className="px-3 py-2 whitespace-nowrap space-x-1 text-right">
                    {actions?.(r, load)}
                    {expand && <button className={btn} onClick={() => setOpen(open === rid(r) ? null : rid(r))}>{open === rid(r) ? 'Hide' : 'More'}</button>}
                    {(canEdit ? canEdit(r) : formCols(false).length > 0) && <button className={btn} onClick={() => setEditing({ row: r, creating: false })}>Edit</button>}
                    {canDelete?.(r) && <button className={btn + ' text-red-600'} onClick={() => del(r)}>Delete</button>}
                  </td>
                </tr>
                {expand && open === rid(r) && (
                  <tr className="bg-gray-50"><td colSpan={tableCols.length + 1} className="px-3 py-3">{expand(r)}</td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <button className={btn} disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Previous</button>
        <span className="text-gray-600">Rows {rows.length ? offset + 1 : 0}–{offset + rows.length}</span>
        <button className={btn} disabled={!more} onClick={() => setOffset(offset + limit)}>Next</button>
      </div>
      {editing && (
        <EditForm
          title={editing.creating ? 'Add' : 'Edit'}
          cols={formCols(editing.creating)}
          initial={editing.row}
          onSave={(v) => save(v, editing.creating, editing.row)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

export function Tabs({ tabs, active, onChange }: { tabs: string[]; active: string; onChange: (t: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1 border-b">
      {tabs.map((t) => (
        <button key={t} onClick={() => onChange(t)} className={`px-3 py-2 text-sm -mb-px border-b-2 ${t === active ? 'border-blue-600 text-blue-700 font-medium' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>{t}</button>
      ))}
    </div>
  );
}

export function PageShell({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {sub && <p className="text-sm text-gray-600">{sub}</p>}
      </div>
      {children}
    </div>
  );
}
