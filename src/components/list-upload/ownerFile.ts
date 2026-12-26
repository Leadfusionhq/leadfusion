// Property files (Deal Machine layout, Dec 26 2026): one row per HOME with one address cell
// ("32 Witt Rd, South Barrington, IL, 60010") and up to N owners, each with up to M phones and emails
// (likely_owner_contact_1_full_name, likely_owner_contact_1_phone_number_1, ..._email_address_1, ...).
// Our upload takes one homeowner per row, so this turns each home into one row PER PHONE,
// with the address split into street / city / state / ZIP and the property id kept on every row.
import { FileData } from './readFile';

const PHONE_RE = /^likely_owner_contact_(\d+)_phone_number_(\d+)$/;

export type OwnerFileInfo = { homes: number; phoneRows: number; owners: number };

export function isOwnerFile(d: FileData): boolean {
  return d.columns.includes('property_address_full') && d.columns.some((c) => PHONE_RE.test(c));
}

// "32 Witt Rd, South Barrington, IL, 60010" -> parts. Anything before city/state/ZIP stays in street.
export function splitAddress(full: string): { street: string; city: string; state: string; zip: string } {
  const parts = String(full || '').split(',').map((p) => p.trim()).filter(Boolean);
  let zip = '', state = '', city = '';
  if (parts.length && /^\d{5}(-\d{4})?$/.test(parts[parts.length - 1])) zip = parts.pop()!.slice(0, 5);
  if (parts.length && /^[A-Za-z]{2}$/.test(parts[parts.length - 1])) state = parts.pop()!.toUpperCase();
  // "Springfield IL 62704" in one piece
  if (!state && parts.length) {
    const m = parts[parts.length - 1].match(/^(.*?)[\s]+([A-Za-z]{2})(?:\s+(\d{5}))?$/);
    if (m) { parts.pop(); if (m[1]) parts.push(m[1]); state = m[2].toUpperCase(); if (m[3] && !zip) zip = m[3]; }
  }
  if (parts.length > 1) city = parts.pop()!;
  return { street: parts.join(', '), city, state, zip };
}

export function expandOwnerFile(d: FileData): { data: FileData; info: OwnerFileInfo } {
  // which owner numbers and phone slots this file has
  const owners = new Set<number>(); let maxSlot = 0;
  for (const c of d.columns) { const m = c.match(PHONE_RE); if (m) { owners.add(+m[1]); maxSlot = Math.max(maxSlot, +m[2]); } }
  const ownerNums = Array.from(owners).sort((a, b) => a - b);
  const columns = ['Phone', 'Full name', 'Email', 'Street', 'City', 'State', 'ZIP',
    'Property ID', 'Owner number', 'Phone slot', 'Parcel', 'Latitude', 'Longitude', 'File row'];
  const rows: Record<string, string>[] = [];
  let ownerCount = 0;
  d.rows.forEach((r, i) => {
    const a = splitAddress(r.property_address_full);
    for (const o of ownerNums) {
      const p = `likely_owner_contact_${o}_`;
      const name = (r[`${p}full_name`] || '').trim();
      let firstEmail = '';
      for (let e = 1; e <= 5 && !firstEmail; e++) firstEmail = (r[`${p}email_address_${e}`] || '').trim();
      let hadPhone = false;
      for (let s = 1; s <= maxSlot; s++) {
        const phone = (r[`${p}phone_number_${s}`] || '').trim();
        if (!phone) continue;
        hadPhone = true;
        rows.push({
          Phone: phone, 'Full name': name, Email: firstEmail.toLowerCase(),
          Street: a.street, City: a.city, State: a.state, ZIP: a.zip,
          'Property ID': r.internal_property_id || '', 'Owner number': String(o), 'Phone slot': String(s),
          Parcel: r.parcel_number_raw || '', Latitude: r.latitude || '', Longitude: r.longitude || '',
          'File row': String(i + 2),
        });
      }
      if (hadPhone) ownerCount++;
    }
  });
  return { data: { columns, rows }, info: { homes: d.rows.length, phoneRows: rows.length, owners: ownerCount } };
}
