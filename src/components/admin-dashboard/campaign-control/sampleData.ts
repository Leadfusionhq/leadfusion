// PREVIEW ONLY — sample numbers from the Dec 14 2026 wireframe.
// Nothing here is read from n8n, Supabase, Close or the Lead Fusion database yet.

export type OffReason = { by: 'us' | 'buyer' | 'low-balance'; who: string; note?: string };

export type HouseCampaign = {
  key: string;
  name: string;
  n8nId: string;
  meta: string;
  source: string;
  scope: string;
  schedule: string;
  scheduleNote: string;
  leadsTo: string;
  apptsTo: string;
  aiSet: boolean;
  produced: string;
  set: string;
  sent: string;
  confirmed: string;
  confirmedOk: boolean;
  progress: string;
  on: boolean;
  off?: OffReason;
};

export type BuyerCampaign = {
  key: string;
  name: string;
  cmp: string;
  filterSet: string;
  price: string;
  coverage: string;
  fedBy: string;
  fedByWarn?: boolean;
  on: boolean;
};

export type BuyerGroup = {
  name: string;
  company: string;
  balance: string;
  campaigns: BuyerCampaign[];
};

export const TOTALS = [
  { label: 'Records pulled', value: '1,850', sub: 'from Supabase' },
  { label: 'Leads produced', value: '64', sub: 'interested replies' },
  { label: 'AI appointments set', value: '9', sub: 'on a calendar' },
  { label: 'Sent to buyer', value: '21', sub: 'leads + appts' },
  { label: 'Sent to Close', value: '43', sub: 'for callers' },
  { label: 'Not confirmed', value: '2', sub: 'see which', warn: true },
];

export const BALANCES = [
  { name: 'Scott', value: '$605', sub: 'spent today $[ ] · ~[N] leads left', low: true },
  { name: 'REA / Brandon', value: '$3,000', sub: 'spent today $[ ] · $250 / lead' },
  { name: 'Pro Energy', value: '$3,730', sub: 'spent today $[ ] · $90 / lead' },
  { name: 'Lead Fusion (house)', value: '9 waiting', sub: 'appts on George’s list, no buyer yet' },
];

export const HOUSE: HouseCampaign[] = [
  {
    key: 'pa-solar-1022', name: 'PA Solar', n8nId: '1022', meta: 'n8n 1022 · PA · solar · Notifyre',
    source: 'Cold-sms · ocean', scope: 'PA', schedule: '500 texts', scheduleNote: 'Mon–Sun · 9:30 AM',
    leadsTo: 'Leads → Close (Ana)', apptsTo: 'Appts → George', aiSet: true,
    produced: '18', set: '3', sent: '18', confirmed: 'All confirmed', confirmedOk: true,
    progress: '360 of 500 texts sent', on: true,
  },
  {
    key: 'il-battery-1028', name: 'IL Battery', n8nId: '1028', meta: 'n8n 1028 · IL · battery · Sendivo',
    source: 'Cold-sms · ocean', scope: 'IL', schedule: '2 × 1,000 texts', scheduleNote: 'Daily · 9:30 + 11:30 CT',
    leadsTo: 'Leads → Close (Ana)', apptsTo: 'Appts → handoff', aiSet: true,
    produced: '11', set: '0', sent: '10', confirmed: '1 not confirmed', confirmedOk: false,
    progress: '900 of 2,000 texts sent', on: true,
  },
  {
    key: 'il-battery-1027', name: 'IL Battery (old)', n8nId: '1027', meta: 'n8n 1027 · IL · battery · Notifyre',
    source: 'Cold-sms · ocean', scope: 'IL', schedule: '—', scheduleNote: 'replaced by 1028',
    leadsTo: 'Leads → Close (Ana)', apptsTo: 'Appts → handoff', aiSet: true,
    produced: '—', set: '—', sent: '—', confirmed: 'Not run today', confirmedOk: true,
    progress: '', on: false, off: { by: 'us', who: 'Saqib', note: 'moved to Sendivo 1028' },
  },
  {
    key: 'll-aged', name: 'LL Aged (30_day)', n8nId: 'td3z2…', meta: 'n8n td3z2… · NJ/PA · solar · Lead Locker',
    source: 'Lead Locker · old_leads', scope: 'aged', schedule: 'All in queue', scheduleNote: 'Daily · 9:30 AM',
    leadsTo: 'Leads → Close (callers)', apptsTo: 'Appts → George', aiSet: false,
    produced: '21', set: '0', sent: '21', confirmed: 'All confirmed', confirmedOk: true,
    progress: 'Done 9:42 AM', on: true,
  },
];

// Campaign names match leadfusionhq.com exactly. Balances are from Dec 14 2026.
export const BUYERS: BuyerGroup[] = [
  {
    name: 'Scott Blackhurst', company: 'XLR Power', balance: '$605',
    campaigns: [
      { key: 'cmp-eusib', name: 'SMUD Batteries Campaign', cmp: 'CMP-EUSIB', filterSet: '183', price: '$125', coverage: 'California', fedBy: 'n8n CA 1018 (AI appts)', on: true },
      { key: 'cmp-lsq35', name: 'CA Solar Appts', cmp: 'CMP-LSQ35', filterSet: '1327', price: '$250', coverage: 'California', fedBy: 'Booking app (callers)', on: true },
    ],
  },
  {
    name: 'Brandon Smith', company: 'Renewable Energy Advisors (REA)', balance: '$3,000',
    campaigns: [
      { key: 'cmp-wjw8h', name: 'REA Blitz Team v2', cmp: 'CMP-WJW8H', filterSet: '1271', price: '$250', coverage: 'IL, PA, NJ', fedBy: 'Booking app (George)', on: true },
    ],
  },
  {
    name: 'Brett Cooper', company: 'Pro Energy Savers', balance: '$3,730',
    campaigns: [
      { key: 'cmp-m8onz', name: 'Solar Leads', cmp: 'CMP-M8ONZ', filterSet: '1295', price: '$90', coverage: 'NJ, PA, NY', fedBy: 'Booking app + n8n Lead Locker / IL', on: true },
      { key: 'cmp-6g1em', name: 'Solar Leads', cmp: 'CMP-6G1EM', filterSet: '1291', price: '$[ ]', coverage: 'NJ, PA, NY', fedBy: 'Nothing posts here', fedByWarn: true, on: true },
      { key: 'cmp-xwyo8', name: 'Illinois Campaign', cmp: 'CMP-XWYO8', filterSet: '[ ]', price: '$[ ]', coverage: 'Illinois', fedBy: 'Nothing posts here yet (new Dec 14)', fedByWarn: true, on: true },
    ],
  },
];

export const APPOINTMENTS = [
  { time: '2:41 PM', kind: 'George booked', campaign: 'PA Solar 1022', line: 'J. Kline · LF House → REA 1271 · Wed 6 PM', status: 'On REA calendar · lead paid · text sent', ok: true },
  { time: '2:30 PM', kind: 'AI set', campaign: 'SMUD Batteries Campaign', line: 'R. Diaz → Scott · Tue 4 PM PT', status: 'Buyer text not confirmed', ok: false },
  { time: '2:12 PM', kind: 'Caller set', campaign: 'PA Solar 1022', line: 'M. Ortiz → George handoff · 3:30 PM', status: 'On George’s calendar', ok: true },
  { time: '1:47 PM', kind: 'AI set', campaign: 'IL Battery 1028', line: 'L. Park → George handoff · Tue 10 AM', status: 'On George’s calendar', ok: true },
  { time: '11:02 AM', kind: 'AI set', campaign: 'PA Solar 1022', line: 'T. Haines → George handoff · 2:00 PM', status: 'On George’s calendar · George: no answer → Ana', ok: true },
];

export const ALL_CAMPAIGN_KEYS = [
  ...HOUSE.map((h) => ({ key: h.key, name: h.name, sub: h.meta })),
  ...BUYERS.flatMap((b) => b.campaigns.map((c) => ({ key: c.key, name: c.name, sub: `${c.cmp} · filter set ${c.filterSet} · ${b.name}` }))),
];

export const findCampaign = (key: string) => ALL_CAMPAIGN_KEYS.find((c) => c.key === key);
