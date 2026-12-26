'use client';

// Tools > Upload CSV: loads a homeowner list into the NEW Lead Fusion texting database.
// File -> supplier and list -> match columns (saved per supplier) -> optional state/ZIP filter -> preview -> Load.
// The database cleans, checks duplicates and counts; nothing is saved to homeowners until Load.
import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { FileUp, CheckCircle2, AlertTriangle, RefreshCw, Plus, X } from 'lucide-react';
import { RootState } from '@/redux/store';
import axiosWrapper from '@/utils/api';
import { LIST_UPLOAD_API } from '@/utils/apiUrl';
import { readListFile, FileData } from './readFile';
import { isOwnerFile, expandOwnerFile, OwnerFileInfo } from './ownerFile';

type Supplier = { id: number; name: string; billing_type: string | null; is_active: boolean };
type List = { id: number; name: string; supplier_id: number; product_key: string | null; data_type: 'raw' | 'aged'; status: string };
type Product = { key: string; name: string };
type Format = { id: number; supplier_id: number; name: string; column_map: Record<string, string> };
type Counts = { rows: number; will_load: number; new: number; already_have: number; opted_out: number; fixed: number; duplicate: number; filtered: number; rejected: number };
type Cleaned = Record<string, string | boolean | undefined>;
type Samples = {
  good: { row_number: number; result: string; cleaned: Cleaned }[];
  rejected: { row_number: number; reason: string; raw: Record<string, string> }[];
  duplicates: { row_number: number; reason: string; cleaned: Cleaned }[];
  filtered: { row_number: number; reason: string; cleaned: Cleaned }[];
};

const FIELDS: { key: string; label: string; hint?: string }[] = [
  { key: 'phone', label: 'Phone', hint: 'required' },
  { key: 'first_name', label: 'First name' },
  { key: 'last_name', label: 'Last name' },
  { key: 'full_name', label: 'Full name', hint: 'only if there is no first/last' },
  { key: 'email', label: 'Email' },
  { key: 'street', label: 'Street address' },
  { key: 'city', label: 'City' },
  { key: 'county', label: 'County' },
  { key: 'state', label: 'State' },
  { key: 'zip', label: 'ZIP' },
  { key: 'utility', label: 'Utility' },
  { key: 'dnc', label: 'DNC flag', hint: 'Y / yes / 1 / x = DNC; kept and still texted' },
];

// Header words that usually mean each field, for the first guess when a supplier has no saved match.
const GUESS: Record<string, string[]> = {
  phone: ['phone', 'mobile', 'cell', 'cellphone', 'mobilephone', 'phonenumber', 'phone1', 'wireless', 'telephone', 'number'],
  first_name: ['firstname', 'first', 'fname', 'ownerfirstname'],
  last_name: ['lastname', 'last', 'lname', 'surname', 'ownerlastname'],
  full_name: ['name', 'fullname', 'ownername', 'owner', 'contactname'],
  email: ['email', 'emailaddress', 'email1'],
  street: ['address', 'street', 'streetaddress', 'address1', 'propertyaddress', 'mailingaddress'],
  city: ['city', 'propertycity'],
  county: ['county'],
  state: ['state', 'st', 'propertystate'],
  zip: ['zip', 'zipcode', 'postalcode', 'postal', 'zip5', 'propertyzip'],
  utility: ['utility', 'utilitycompany', 'electricutility'],
  dnc: ['dnc', 'donotcall', 'dncflag', 'isdnc'],
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const CHUNK = 2000;      // rows per send
const BATCH = 20000;     // rows per database check / load step (about 15-20 seconds each)
const th = 'px-3 py-2 font-medium text-left whitespace-nowrap';
const td = 'px-3 py-1.5 text-gray-700 whitespace-nowrap';
const input = 'border border-gray-300 rounded-lg px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-gray-300';
const card = 'bg-white border border-gray-200 rounded-xl shadow-sm';
const errText = (e: unknown, fallback: string) => (e as { message?: string })?.message || fallback;

export default function UploadWizard({ onLoaded }: { onLoaded?: () => void }) {
  const token = useSelector((s: RootState) => s.auth.token) ?? undefined;

  const [opts, setOpts] = useState<{ suppliers: Supplier[]; lists: List[]; products: Product[]; formats: Format[] }>({ suppliers: [], lists: [], products: [], formats: [] });
  const [optsError, setOptsError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState<FileData | null>(null);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState('');
  const [ownerInfo, setOwnerInfo] = useState<OwnerFileInfo | null>(null);

  const [supplierId, setSupplierId] = useState<number | ''>('');
  const [listId, setListId] = useState<number | ''>('');
  const [newSupplier, setNewSupplier] = useState<string | null>(null);
  const [newList, setNewList] = useState<{ name: string; data_type: 'raw' | 'aged' | ''; product_key: string } | null>(null);

  const [map, setMap] = useState<Record<string, string>>({});
  const [defaultState, setDefaultState] = useState('');
  const [mapSource, setMapSource] = useState('');
  const [statesText, setStatesText] = useState('');
  const [zipsText, setZipsText] = useState('');

  const [uploadId, setUploadId] = useState<number | null>(null);
  const [sent, setSent] = useState(0);
  const [busy, setBusy] = useState<'' | 'sending' | 'preview' | 'load' | 'cancel'>('');
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<{ counts: Counts; samples: Samples; key: string } | null>(null);
  const [error, setError] = useState('');
  const [confirmLoad, setConfirmLoad] = useState(false);
  const [done, setDone] = useState<{ loaded: number; formatSaved: boolean; list: string } | null>(null);

  const loadOptions = async () => {
    try {
      setOptsError('');
      const r = await axiosWrapper('get', LIST_UPLOAD_API.OPTIONS, undefined, token) as typeof opts;
      setOpts({ suppliers: r.suppliers || [], lists: r.lists || [], products: r.products || [], formats: r.formats || [] });
    } catch (e) {
      setOptsError(errText(e, 'Could not reach the list database'));
    }
  };
  useEffect(() => { loadOptions(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const lists = useMemo(() => opts.lists.filter((l) => l.supplier_id === supplierId), [opts.lists, supplierId]);
  const list = opts.lists.find((l) => l.id === listId);
  const supplier = opts.suppliers.find((s) => s.id === supplierId);

  // Match: the supplier's saved match first (only columns this file has), then a guess from the header names.
  useEffect(() => {
    if (!data) return;
    const cols = data.columns;
    const saved = opts.formats.find((f) => f.supplier_id === supplierId);
    const next: Record<string, string> = {};
    let fromSaved = 0;
    if (saved) for (const [field, col] of Object.entries(saved.column_map || {})) {
      if (field === 'default_state') continue;
      if (cols.includes(col)) { next[field] = col; fromSaved++; }
    }
    const used = new Set(Object.values(next));
    for (const f of FIELDS) {
      if (next[f.key]) continue;
      const hit = cols.find((c) => !used.has(c) && GUESS[f.key]?.includes(norm(c)));
      if (hit) { next[f.key] = hit; used.add(hit); }
    }
    if (next.first_name && next.last_name) delete next.full_name;
    setMap(next);
    setDefaultState(saved?.column_map?.default_state || '');
    setMapSource(saved && fromSaved ? `Used ${supplier?.name}'s saved match (${fromSaved} column${fromSaved === 1 ? '' : 's'}). Check it before previewing.` : 'Matched by column names. Check it before previewing.');
  }, [data, supplierId, opts.formats]); // eslint-disable-line react-hooks/exhaustive-deps

  const filter = useMemo(() => ({
    states: statesText.split(/[\s,;]+/).map((s) => s.trim().toUpperCase()).filter((s) => /^[A-Z]{2}$/.test(s)),
    zips: zipsText.split(/[\s,;]+/).map((z) => z.replace(/\D/g, '')).filter((z) => z.length >= 3 && z.length <= 5).map((z) => z.padStart(5, '0')),
  }), [statesText, zipsText]);
  const previewKey = JSON.stringify({ map, defaultState, filter, uploadId });
  const stale = !!result && result.key !== previewKey;

  const reset = () => {
    setFile(null); setData(null); setFileError(''); setOwnerInfo(null); setUploadId(null); setSent(0); setResult(null); setError(''); setConfirmLoad(false); setDone(null);
    setStatesText(''); setZipsText('');
  };

  const pickFile = async (f: File | null) => {
    if (uploadId && !done) cancelUpload(uploadId, true);
    setUploadId(null); setSent(0); setResult(null); setError(''); setDone(null); setConfirmLoad(false);
    setFile(f); setData(null); setFileError(''); setOwnerInfo(null);
    if (!f) return;
    try {
      setReading(true);
      let d = await readListFile(f);
      if (!d.columns.length || !d.rows.length) throw new Error('No rows found in this file.');
      // Property file (one home per row, several owners and phones): one row per phone from here on
      if (isOwnerFile(d)) {
        const x = expandOwnerFile(d);
        if (!x.data.rows.length) throw new Error('This property file has no phone numbers.');
        d = x.data; setOwnerInfo(x.info);
      }
      setData(d);
    } catch (e) {
      setFileError(errText(e, 'Could not read this file'));
    } finally {
      setReading(false);
    }
  };

  const cancelUpload = async (id: number, quiet = false) => {
    try {
      if (!quiet) setBusy('cancel');
      await axiosWrapper('post', LIST_UPLOAD_API.CANCEL.replace(':id', String(id)), {}, token);
    } catch { /* already gone */ } finally {
      if (!quiet) { setBusy(''); reset(); }
    }
  };

  const addSupplier = async () => {
    if (!newSupplier?.trim()) return;
    try {
      const r = await axiosWrapper('post', LIST_UPLOAD_API.SUPPLIERS, { name: newSupplier.trim() }, token) as { supplier: Supplier };
      setOpts((o) => ({ ...o, suppliers: [...o.suppliers, r.supplier].sort((a, b) => a.name.localeCompare(b.name)) }));
      setSupplierId(r.supplier.id); setListId(''); setNewSupplier(null);
    } catch { /* toast shows the reason */ }
  };

  const addList = async () => {
    if (!newList?.name.trim() || !newList.data_type || !supplierId) return;
    try {
      const r = await axiosWrapper('post', LIST_UPLOAD_API.LISTS, { supplier_id: supplierId, name: newList.name.trim(), data_type: newList.data_type, product_key: newList.product_key || null }, token) as { list: List };
      setOpts((o) => ({ ...o, lists: [...o.lists, r.list].sort((a, b) => a.name.localeCompare(b.name)) }));
      setListId(r.list.id); setNewList(null);
    } catch { /* toast shows the reason */ }
  };

  // First preview sends the rows once; later previews (changed match or filter) reuse them.
  const runPreview = async () => {
    if (!data || !file || !listId) return;
    setError(''); setConfirmLoad(false);
    try {
      let id = uploadId;
      if (!id) {
        setBusy('sending'); setSent(0);
        const r = await axiosWrapper('post', LIST_UPLOAD_API.UPLOADS, { list_id: listId, file_name: file.name }, token) as { upload: { id: number } };
        id = r.upload.id;
        for (let i = 0; i < data.rows.length; i += CHUNK) {
          await axiosWrapper('post', LIST_UPLOAD_API.ROWS.replace(':id', String(id)), { first_row_number: i + 2, rows: data.rows.slice(i, i + CHUNK) }, token);
          setSent(Math.min(i + CHUNK, data.rows.length));
        }
        setUploadId(id);
      }
      setBusy('preview'); setStep(0);
      const body = { map: { ...map, ...(defaultState ? { default_state: defaultState } : {}) }, filter: { states: filter.states, zips: filter.zips } };
      const last = data.rows.length + 1; // row numbers match the spreadsheet: data starts on line 2
      const sum: Counts = { rows: 0, will_load: 0, new: 0, already_have: 0, opted_out: 0, fixed: 0, duplicate: 0, filtered: 0, rejected: 0 };
      for (let from = 2; from <= last; from += BATCH) {
        const to = Math.min(from + BATCH - 1, last);
        const r = await axiosWrapper('post', LIST_UPLOAD_API.PREVIEW_BATCH.replace(':id', String(id)), { ...body, from, to }, token) as { counts: Counts };
        (Object.keys(sum) as (keyof Counts)[]).forEach((k) => { sum[k] += Number(r.counts?.[k] || 0); });
        setStep(to - 1);
      }
      const f = await axiosWrapper('post', LIST_UPLOAD_API.PREVIEW_FINISH.replace(':id', String(id)), body, token) as { samples: Samples };
      setResult({ counts: sum, samples: f.samples, key: JSON.stringify({ map, defaultState, filter, uploadId: id }) });
    } catch (e) {
      setError(errText(e, 'Preview failed'));
    } finally {
      setBusy('');
    }
  };

  const load = async () => {
    if (!uploadId) return;
    try {
      setBusy('load'); setStep(0);
      const last = (data?.rows.length || 0) + 1;
      for (let from = 2; from <= last; from += BATCH) {
        const to = Math.min(from + BATCH - 1, last);
        await axiosWrapper('post', LIST_UPLOAD_API.COMMIT_BATCH.replace(':id', String(uploadId)), { from, to, first: from === 2 }, token);
        setStep(to - 1);
      }
      const r = await axiosWrapper('post', LIST_UPLOAD_API.COMMIT_FINISH.replace(':id', String(uploadId)), {}, token) as { loaded: number; formatSaved: boolean };
      setDone({ loaded: r.loaded, formatSaved: r.formatSaved, list: list?.name || '' });
      onLoaded?.();
      setConfirmLoad(false);
      loadOptions();
    } catch (e) {
      setError(errText(e, 'Load failed'));
    } finally {
      setBusy('');
    }
  };

  const cols = data?.columns || [];
  const sample = (col: string) => data?.rows.find((r) => r[col])?.[col] || '';
  const ready = !!data && !!listId && !!map.phone;

  if (done) {
    return (
      <div className={`${card} p-8 max-w-2xl w-full text-center space-y-4`}>
        <CheckCircle2 className="mx-auto text-green-600" size={40} />
        <h1 className="text-xl font-bold text-gray-900">Loaded {done.loaded.toLocaleString()} homeowners into {done.list}</h1>
        <p className="text-sm text-gray-500">{done.formatSaved ? `The column match is saved for ${supplier?.name}, so their next file is matched for you.` : 'The column match could not be saved this time; the load itself went through.'}</p>
        <div className="flex justify-center gap-3">
          <button onClick={reset} className="px-4 py-2 rounded-lg bg-black text-white text-sm font-semibold">Upload another file</button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl space-y-5 self-start">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload CSV</h1>
        <p className="text-sm text-gray-500 mt-1">Load a homeowner list for texting. Nothing is saved until you press Load, and a loaded file can be pulled later from the upload history below.</p>
        {optsError && <p className="mt-2 text-sm text-red-600 inline-flex items-center gap-1"><AlertTriangle size={14} /> {optsError} <button className="underline ml-2" onClick={loadOptions}>Try again</button></p>}
      </div>

      {/* 1. File */}
      <section className={`${card} p-5`}>
        <h2 className="font-semibold text-gray-900 mb-3">1. File</h2>
        <label className="flex items-center gap-3 border-2 border-dashed border-gray-300 rounded-lg p-4 cursor-pointer hover:bg-gray-50">
          <FileUp size={22} className="text-gray-500" />
          <span className="text-sm text-gray-700">{file ? file.name : 'Choose a CSV or Excel (.xlsx) file'}</span>
          <input type="file" accept=".csv,.txt,.xlsx,.xls" className="hidden" onChange={(e) => { pickFile(e.target.files?.[0] || null); e.target.value = ''; }} />
        </label>
        {reading && <p className="text-sm text-gray-500 mt-2">Reading the file...</p>}
        {fileError && <p className="text-sm text-red-600 mt-2">{fileError}</p>}
        {data && ownerInfo && <p className="text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mt-2">Property file (several owners per home): {ownerInfo.homes.toLocaleString()} homes, {ownerInfo.owners.toLocaleString()} owners, turned into one row per phone. Every phone is loaded; the address is split into street, city, state and ZIP, and each row keeps the Property ID so owners of the same home stay linked. A number listed twice is counted once (shown as a duplicate).</p>}
        {data && <p className="text-sm text-gray-600 mt-2">{data.rows.length.toLocaleString()} rows, {data.columns.length} columns.{data.rows.length > 100000 ? ` Big file: preview and load each take about ${Math.max(1, Math.round(data.rows.length / 20000 * 18 / 60))} minutes. Keep this page open.` : ''}</p>}
      </section>

      {/* 2. Supplier and list */}
      {data && (
        <section className={`${card} p-5`}>
          <h2 className="font-semibold text-gray-900 mb-3">2. Supplier and list</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-600">Supplier</label>
              {newSupplier === null ? (
                <div className="flex gap-2 mt-1">
                  <select className={input} value={supplierId} disabled={!!uploadId} onChange={(e) => { setSupplierId(e.target.value ? Number(e.target.value) : ''); setListId(''); }}>
                    <option value="">Pick a supplier</option>
                    {opts.suppliers.filter((s) => s.is_active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  {!uploadId && <button onClick={() => setNewSupplier('')} className="px-3 rounded-lg border border-gray-300 text-sm whitespace-nowrap inline-flex items-center gap-1"><Plus size={14} /> New</button>}
                </div>
              ) : (
                <div className="flex gap-2 mt-1">
                  <input className={input} placeholder="Supplier name" value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} />
                  <button onClick={addSupplier} className="px-3 rounded-lg bg-black text-white text-sm">Add</button>
                  <button onClick={() => setNewSupplier(null)} className="px-2 text-gray-500"><X size={16} /></button>
                </div>
              )}
            </div>
            <div>
              <label className="text-sm text-gray-600">List</label>
              {newList === null ? (
                <div className="flex gap-2 mt-1">
                  <select className={input} value={listId} disabled={!supplierId || !!uploadId} onChange={(e) => setListId(e.target.value ? Number(e.target.value) : '')}>
                    <option value="">{supplierId ? (lists.length ? 'Pick a list' : 'No lists yet: add one') : 'Pick a supplier first'}</option>
                    {lists.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.data_type}{l.status !== 'active' ? `, ${l.status}` : ''})</option>)}
                  </select>
                  {!!supplierId && !uploadId && <button onClick={() => setNewList({ name: '', data_type: '', product_key: '' })} className="px-3 rounded-lg border border-gray-300 text-sm whitespace-nowrap inline-flex items-center gap-1"><Plus size={14} /> New</button>}
                </div>
              ) : (
                <div className="mt-1 space-y-2 border border-gray-200 rounded-lg p-3">
                  <input className={input} placeholder="Source tag as it is in the files, e.g. CC_Raw" value={newList.name} onChange={(e) => setNewList({ ...newList, name: e.target.value })} />
                  <p className="text-[11px] text-gray-500">Name the source, not the state. Each record's state and ZIP decide which campaigns can text it.</p>
                  <div className="flex gap-4 text-sm">
                    {(['raw', 'aged'] as const).map((t) => (
                      <label key={t} className="inline-flex items-center gap-1"><input type="radio" checked={newList.data_type === t} onChange={() => setNewList({ ...newList, data_type: t })} /> {t === 'raw' ? 'Raw' : 'Aged'}</label>
                    ))}
                  </div>
                  <select className={input} value={newList.product_key} onChange={(e) => setNewList({ ...newList, product_key: e.target.value })}>
                    <option value="">Product (optional)</option>
                    {opts.products.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
                  </select>
                  <div className="flex gap-2">
                    <button onClick={addList} disabled={!newList.name.trim() || !newList.data_type} className="px-3 py-1.5 rounded-lg bg-black text-white text-sm disabled:opacity-50">Add list</button>
                    <button onClick={() => setNewList(null)} className="px-3 py-1.5 rounded-lg border border-gray-300 text-sm">Cancel</button>
                  </div>
                </div>
              )}
              {list && <p className="text-xs text-gray-500 mt-1">This list is <b>{list.data_type === 'raw' ? 'raw' : 'aged'}</b> data{list.product_key ? ` for ${list.product_key}` : ''}.</p>}
            </div>
          </div>
        </section>
      )}

      {/* 3. Match columns */}
      {data && supplierId !== '' && (
        <section className={`${card} p-5`}>
          <h2 className="font-semibold text-gray-900">3. Match columns</h2>
          <p className="text-xs text-gray-500 mb-3">{mapSource} The match is saved for this supplier when you press Load.</p>
          <div className="grid md:grid-cols-2 gap-x-6 gap-y-2">
            {FIELDS.map((f) => (
              <div key={f.key} className="grid grid-cols-[140px_1fr] items-center gap-2">
                <span className="text-sm text-gray-700">{f.label}{f.key === 'phone' && <span className="text-red-600"> *</span>}{f.hint && <span className="block text-[11px] text-gray-400 leading-tight">{f.hint}</span>}</span>
                <div>
                  <select className={input} value={map[f.key] || ''} onChange={(e) => setMap((m) => { const n = { ...m }; if (e.target.value) n[f.key] = e.target.value; else delete n[f.key]; return n; })}>
                    <option value="">Not in this file</option>
                    {cols.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {map[f.key] && <span className="text-[11px] text-gray-400">e.g. {sample(map[f.key]).slice(0, 60) || '(blank in first rows)'}</span>}
                </div>
              </div>
            ))}
            <div className="grid grid-cols-[140px_1fr] items-center gap-2">
              <span className="text-sm text-gray-700">State if blank<span className="block text-[11px] text-gray-400 leading-tight">fills rows with no state</span></span>
              <input className={input} maxLength={2} placeholder="e.g. IL" value={defaultState} onChange={(e) => setDefaultState(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
            </div>
          </div>
        </section>
      )}

      {/* 4. Filter */}
      {data && supplierId !== '' && (
        <section className={`${card} p-5`}>
          <h2 className="font-semibold text-gray-900">4. Filter (optional)</h2>
          <p className="text-xs text-gray-500 mb-3">Leave both blank to keep everyone. Rows outside these states or ZIPs are left out and counted as filtered.</p>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-600">States</label>
              <input className={`${input} mt-1`} placeholder="e.g. IL, NJ" value={statesText} onChange={(e) => setStatesText(e.target.value)} />
              {filter.states.length > 0 && <p className="text-[11px] text-gray-500 mt-1">{filter.states.join(', ')}</p>}
            </div>
            <div>
              <label className="text-sm text-gray-600">ZIP codes</label>
              <textarea className={`${input} mt-1 h-20`} placeholder="Paste ZIPs separated by commas, spaces or new lines" value={zipsText} onChange={(e) => setZipsText(e.target.value)} />
              {filter.zips.length > 0 && <p className="text-[11px] text-gray-500 mt-1">{filter.zips.length.toLocaleString()} ZIP{filter.zips.length === 1 ? '' : 's'}</p>}
            </div>
          </div>
        </section>
      )}

      {/* 5. Preview and load */}
      {data && supplierId !== '' && (
        <section className={`${card} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-gray-900">5. Preview and load</h2>
            <div className="flex gap-2">
              {uploadId && <button onClick={() => cancelUpload(uploadId)} disabled={!!busy} className="px-4 py-2 rounded-lg border border-gray-300 text-sm disabled:opacity-50">Cancel this file</button>}
              <button onClick={runPreview} disabled={!ready || !!busy} className="px-4 py-2 rounded-lg bg-black text-white text-sm font-semibold disabled:opacity-50 inline-flex items-center gap-2">
                <RefreshCw size={15} className={busy === 'sending' || busy === 'preview' ? 'animate-spin' : ''} />
                {busy === 'sending' ? `Sending rows ${sent.toLocaleString()} / ${data.rows.length.toLocaleString()}` : busy === 'preview' ? `Checking ${step.toLocaleString()} / ${data.rows.length.toLocaleString()}` : result ? 'Preview again' : 'Preview'}
              </button>
            </div>
          </div>
          {!listId && <p className="text-sm text-amber-700">Pick a list first.</p>}
          {listId && !map.phone && <p className="text-sm text-amber-700">Match the Phone column first.</p>}
          {error && <p className="text-sm text-red-600 inline-flex items-center gap-1"><AlertTriangle size={14} /> {error}</p>}

          {result && (
            <>
              {stale && <p className="text-sm text-amber-700 inline-flex items-center gap-1"><AlertTriangle size={14} /> You changed the match or filter. Press Preview again before loading.</p>}
              <div className={`grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3 ${stale ? 'opacity-50' : ''}`}>
                {([
                  ['Rows in file', result.counts.rows, 'text-gray-900'],
                  ['Will load', result.counts.will_load, 'text-green-700'],
                  ['New homeowners', result.counts.new, 'text-green-700'],
                  ['Already have (updated)', result.counts.already_have, 'text-gray-900'],
                  ['Fixed', result.counts.fixed, 'text-blue-700'],
                  ['Duplicate in file', result.counts.duplicate, 'text-amber-700'],
                  ['Filtered out', result.counts.filtered, 'text-gray-500'],
                  ['Rejected', result.counts.rejected, 'text-red-600'],
                ] as [string, number, string][]).map(([label, n, color]) => (
                  <div key={label} className="border border-gray-200 rounded-lg p-3">
                    <div className={`text-xl font-bold ${color}`}>{(n ?? 0).toLocaleString()}</div>
                    <div className="text-xs text-gray-500">{label}</div>
                  </div>
                ))}
              </div>
              {result.counts.opted_out > 0 && <p className="text-xs text-gray-500">{result.counts.opted_out.toLocaleString()} of these already opted out earlier. They stay opted out and won’t be texted.</p>}

              <SampleTable title="Sample rows as they will be saved" rows={result.samples.good.map((r) => ({ row: r.row_number, tag: r.result === 'fixed' ? 'fixed' : '', ...r.cleaned }))} />
              {result.samples.rejected.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-red-600 mb-1">Rejected (first {result.samples.rejected.length} of {result.counts.rejected.toLocaleString()}; download all from the upload history after loading)</h3>
                  <div className="overflow-x-auto border border-gray-200 rounded-lg">
                    <table className="min-w-full text-xs">
                      <thead className="bg-gray-50 text-gray-600"><tr><th className={th}>Row</th><th className={th}>Reason</th><th className={th}>Phone</th><th className={th}>State</th><th className={th}>ZIP</th></tr></thead>
                      <tbody className="divide-y divide-gray-100">
                        {result.samples.rejected.map((r) => (
                          <tr key={r.row_number}><td className={td}>{r.row_number}</td><td className={td}>{r.reason}</td><td className={td}>{map.phone ? r.raw[map.phone] : ''}</td><td className={td}>{map.state ? r.raw[map.state] : ''}</td><td className={td}>{map.zip ? r.raw[map.zip] : ''}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {result.samples.duplicates.length > 0 && <SampleTable title="Duplicates (same phone earlier in this file; skipped)" rows={result.samples.duplicates.map((r) => ({ row: r.row_number, ...r.cleaned }))} />}

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100">
                {confirmLoad ? (
                  <>
                    <span className="text-sm text-gray-800">Load {result.counts.will_load.toLocaleString()} homeowners into <b>{list?.name}</b>?</span>
                    <button onClick={load} disabled={busy === 'load' || stale} className="px-4 py-2 rounded-lg bg-green-700 text-white text-sm font-semibold disabled:opacity-50">{busy === 'load' ? `Loading ${step.toLocaleString()} / ${(data?.rows.length || 0).toLocaleString()}` : 'Yes, load'}</button>
                    <button onClick={() => setConfirmLoad(false)} disabled={busy === 'load'} className="px-4 py-2 rounded-lg border border-gray-300 text-sm">Not yet</button>
                  </>
                ) : (
                  <button onClick={() => setConfirmLoad(true)} disabled={stale || !!busy || result.counts.will_load === 0} className="px-5 py-2 rounded-lg bg-green-700 text-white text-sm font-semibold disabled:opacity-50">Load</button>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

const SAMPLE_COLS = ['phone', 'first_name', 'last_name', 'street', 'city', 'state', 'zip', 'email', 'utility', 'dnc'];
function SampleTable({ title, rows }: { title: string; rows: Record<string, unknown>[] }) {
  if (!rows.length) return null;
  const cols = SAMPLE_COLS.filter((c) => rows.some((r) => r[c] !== undefined && r[c] !== null && r[c] !== ''));
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-800 mb-1">{title}</h3>
      <div className="overflow-x-auto border border-gray-200 rounded-lg">
        <table className="min-w-full text-xs">
          <thead className="bg-gray-50 text-gray-600"><tr><th className={th}>Row</th>{cols.map((c) => <th key={c} className={th}>{c.replace('_', ' ')}</th>)}<th className={th}></th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => (
              <tr key={String(r.row)}>
                <td className={td}>{String(r.row)}</td>
                {cols.map((c) => <td key={c} className={td}>{c === 'dnc' ? (r[c] ? 'DNC' : '') : String(r[c] ?? '')}</td>)}
                <td className={td}>{r.tag ? <span className="text-blue-700">{String(r.tag)}</span> : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
