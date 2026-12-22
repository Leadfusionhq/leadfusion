// Shared helpers for Campaign Control (new texting database). Functional first; styling comes later.
import axiosWrapper from '@/utils/api';
import { LF_ADMIN_API } from '@/utils/apiUrl';

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const campaignUrl = (code: string, sub = '') => LF_ADMIN_API.CC_CAMPAIGN.replace(':code', encodeURIComponent(code)) + sub;

export async function ccGet<T = Row>(url: string, params: Row | undefined, token?: string): Promise<T> {
  return axiosWrapper('get', url, params, token) as Promise<T>;
}
export async function ccSend<T = Row>(method: 'post' | 'patch' | 'put', url: string, body: Row, token?: string): Promise<T> {
  return axiosWrapper(method, url, body, token) as Promise<T>;
}

export const money = (n: unknown) => (n === null || n === undefined || n === '' ? '—' : `${Number(n) < 0 ? '−' : ''}$${Math.abs(Number(n)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
export const num = (n: unknown) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-US'));
export const etTime = (v: unknown, withDate = true) =>
  v ? new Date(String(v)).toLocaleString('en-US', { timeZone: 'America/New_York', ...(withDate ? { month: 'short', day: 'numeric' } : {}), hour: 'numeric', minute: '2-digit' }) + ' ET' : '';

// "HH:MM" (24h) → "h:mm AM"
export const ampm = (t?: string | null) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

// Date ranges in Eastern time. Always includes Last week.
export type RangeKey = 'today' | 'yesterday' | 'week' | 'lastweek' | 'month' | 'year' | 'custom';
export const RANGES: [RangeKey, string][] = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['lastweek', 'Last week'], ['month', 'Month'], ['year', 'Year'], ['custom', 'Custom']];

function etMidnight(y: number, m: number, d: number): Date {
  // midnight ET for a calendar date: try -5h, correct to -4h in summer
  const guess = new Date(Date.UTC(y, m, d, 5));
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(guess));
  return new Date(guess.getTime() - h * 3600 * 1000);
}
export function etToday(): { y: number; m: number; d: number; dow: number } {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)?.value || '';
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
  return { y: Number(g('year')), m: Number(g('month')) - 1, d: Number(g('day')), dow };
}
export function rangeFor(k: RangeKey, custom?: { from: string; to: string }): { from: string; to: string } {
  const t = etToday();
  const day = (offset: number) => etMidnight(t.y, t.m, t.d + offset);
  const mondayOffset = -((t.dow + 6) % 7);
  switch (k) {
    case 'today': return { from: day(0).toISOString(), to: day(1).toISOString() };
    case 'yesterday': return { from: day(-1).toISOString(), to: day(0).toISOString() };
    case 'week': return { from: day(mondayOffset).toISOString(), to: day(1).toISOString() };
    case 'lastweek': return { from: day(mondayOffset - 7).toISOString(), to: day(mondayOffset).toISOString() };
    case 'month': return { from: etMidnight(t.y, t.m, 1).toISOString(), to: day(1).toISOString() };
    case 'year': return { from: etMidnight(t.y, 0, 1).toISOString(), to: day(1).toISOString() };
    default: {
      const [fy, fm, fd] = (custom?.from || '').split('-').map(Number);
      const [ty, tm, td] = (custom?.to || '').split('-').map(Number);
      if (!fy || !ty) return { from: day(0).toISOString(), to: day(1).toISOString() };
      return { from: etMidnight(fy, fm - 1, fd).toISOString(), to: etMidnight(ty, tm - 1, td + 1).toISOString() };
    }
  }
}

export const card = 'bg-white border rounded p-4';
export const h2 = 'text-base font-semibold text-gray-900';
export const label = 'block text-xs text-gray-600 mb-1';
