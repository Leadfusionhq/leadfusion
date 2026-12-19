// Reads a CSV or Excel (.xlsx) file in the browser into { columns, rows }.
// Every value comes back as text, exactly as written in the file (no number or date conversion),
// so phone numbers and ZIP codes are not mangled. Excel is read with the browser's own unzip, no extra package.
import Papa from 'papaparse';

export type FileData = { columns: string[]; rows: Record<string, string>[] };

// Header names must be unique and non-empty: "Phone", "Phone" -> "Phone", "Phone (2)"; blank -> "Column 3".
function uniqueHeaders(raw: string[]): string[] {
  const seen = new Map<string, number>();
  return raw.map((h, i) => {
    const base = String(h ?? '').replace(/^\uFEFF/, '').trim() || `Column ${i + 1}`;
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} (${n})`;
  });
}

function toData(table: string[][]): FileData {
  const firstFilled = table.findIndex((r) => r.some((c) => String(c ?? '').trim() !== ''));
  if (firstFilled < 0) return { columns: [], rows: [] };
  const columns = uniqueHeaders(table[firstFilled]);
  const rows: Record<string, string>[] = [];
  for (const r of table.slice(firstFilled + 1)) {
    if (!r.some((c) => String(c ?? '').trim() !== '')) continue; // skip empty lines
    const o: Record<string, string> = {};
    columns.forEach((c, i) => { o[c] = String(r[i] ?? '').trim(); });
    rows.push(o);
  }
  return { columns, rows };
}

function readCsv(file: File): Promise<FileData> {
  return new Promise((resolve, reject) => {
    Papa.parse<string[]>(file, {
      skipEmptyLines: 'greedy',
      complete: (res) => resolve(toData(res.data as string[][])),
      error: (err) => reject(err),
    });
  });
}

// ── minimal .xlsx reader: zip central directory + inflate + sheet XML ──
async function unzip(buf: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const dv = new DataView(buf);
  const bytes = new Uint8Array(buf);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This does not look like an .xlsx file.');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out = new Map<string, Uint8Array>();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name)) continue;
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + csize);
    if (method === 0) out.set(name, data);
    else if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out.set(name, new Uint8Array(await new Response(stream).arrayBuffer()));
    }
  }
  return out;
}

const colIndex = (ref: string) => {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

// Excel sometimes stores long numbers as 1.6307772701E10; write them back out in full.
const plainNumber = (v: string) => {
  if (/^-?\d+(\.\d+)?E[+-]?\d+$/i.test(v)) {
    const n = Number(v);
    if (Number.isFinite(n) && Number.isInteger(n)) return BigInt(n).toString();
  }
  return v;
};

async function readXlsx(file: File): Promise<FileData> {
  const files = await unzip(await file.arrayBuffer());
  const dec = new TextDecoder();
  const xml = (name: string) => {
    const f = files.get(name);
    return f ? new DOMParser().parseFromString(dec.decode(f), 'application/xml') : null;
  };
  // First sheet, in the workbook's own order.
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = xml('xl/workbook.xml');
  const rels = xml('xl/_rels/workbook.xml.rels');
  const firstSheet = wb?.getElementsByTagName('sheet')[0];
  const rid = firstSheet?.getAttribute('r:id') || firstSheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  if (rid && rels) {
    for (const r of Array.from(rels.getElementsByTagName('Relationship'))) {
      if (r.getAttribute('Id') === rid) {
        const t = r.getAttribute('Target') || '';
        sheetPath = t.startsWith('/') ? t.slice(1) : `xl/${t.replace(/^\.\//, '')}`;
      }
    }
  }
  const shared: string[] = [];
  const ss = xml('xl/sharedStrings.xml');
  if (ss) for (const si of Array.from(ss.getElementsByTagName('si'))) {
    shared.push(Array.from(si.getElementsByTagName('t')).map((t) => t.textContent || '').join(''));
  }
  const sheet = xml(sheetPath);
  if (!sheet) throw new Error('Could not find the first sheet in this Excel file.');
  const table: string[][] = [];
  for (const row of Array.from(sheet.getElementsByTagName('row'))) {
    const rIdx = Number(row.getAttribute('r') || table.length + 1) - 1;
    const cells: string[] = [];
    let next = 0;
    for (const c of Array.from(row.getElementsByTagName('c'))) {
      const ref = c.getAttribute('r');
      const ci = ref ? colIndex(ref) : next;
      next = ci + 1;
      const type = c.getAttribute('t');
      const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      let val: string;
      if (type === 's') val = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') val = Array.from(c.getElementsByTagName('t')).map((t) => t.textContent || '').join('');
      else if (type === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
      else val = type === 'str' || type === 'e' ? v : plainNumber(v);
      cells[ci] = val;
    }
    table[rIdx] = Array.from(cells, (x) => x ?? '');
  }
  return toData(Array.from(table, (r) => r ?? []));
}

export async function readListFile(file: File): Promise<FileData> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx')) return readXlsx(file);
  if (name.endsWith('.xls')) throw new Error('Old .xls files can’t be read. In Excel, use File > Save As > .xlsx or .csv, then upload that.');
  return readCsv(file);
}
