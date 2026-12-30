'use client';

// Outreach snapshot on the admin dashboard (Dec 30 2026): texts sent, AI appointments, call center appointments.
import { useEffect, useState } from 'react';
import { MessageSquare, Bot, Headphones } from 'lucide-react';
import { Skeleton } from '@mui/material';
import axiosWrapper from '@/utils/api';
import { LF_ADMIN_API } from '@/utils/apiUrl';

type Range = 'today' | 'yesterday' | 'last_week' | 'mtd';
const RANGES: { key: Range; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'last_week', label: 'Last week' },
  { key: 'mtd', label: 'Month to date' },
];

interface Snapshot {
  period?: string;
  texts_sent: number | null;
  ai_appointments: number | null;
  call_center_appointments: number | null;
}

export default function OutreachSnapshot({ token }: { token?: string | null }) {
  const [range, setRange] = useState<Range>('today');
  const [data, setData] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let live = true;
    setLoading(true);
    setError(null);
    (axiosWrapper('get', LF_ADMIN_API.OUTREACH_SNAPSHOT, { range }, token ?? undefined) as Promise<Snapshot>)
      .then((r) => { if (live) setData(r); })
      .catch((e: { message?: string }) => { if (live) setError(e?.message || 'Could not load the snapshot'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [token, range]);

  const show = (v: number | null | undefined) => (v === null || v === undefined ? '—' : v.toLocaleString());
  const tiles = [
    { label: 'Texts sent', value: data?.texts_sent, icon: MessageSquare, tone: 'bg-blue-50 text-blue-600' },
    { label: 'AI appointments booked', value: data?.ai_appointments, icon: Bot, tone: 'bg-green-50 text-green-600' },
    { label: 'Call center appointments booked', value: data?.call_center_appointments, icon: Headphones, tone: 'bg-purple-50 text-purple-600' },
  ];

  return (
    <div className="bg-white rounded-xl sm:rounded-lg shadow-sm border border-gray-100 p-3 sm:p-4 md:p-6 mb-4 sm:mb-6 md:mb-8">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-gray-900">Outreach snapshot</h2>
          <p className="text-xs text-gray-500">{data?.period ? `${data.period} · Eastern time` : 'Eastern time'}</p>
        </div>
        <div className="flex flex-wrap gap-1 bg-gray-100 rounded-lg p-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`px-3 py-1.5 text-xs sm:text-sm rounded-md transition-colors ${range === r.key ? 'bg-white text-gray-900 shadow-sm font-medium' : 'text-gray-600 hover:text-gray-900'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {tiles.map((t) => (
            <div key={t.label} className="flex items-center gap-3 rounded-lg border border-gray-100 p-3 sm:p-4">
              <div className={`p-2 sm:p-3 rounded-lg ${t.tone}`}><t.icon className="w-5 h-5" /></div>
              <div className="min-w-0">
                {loading ? <Skeleton variant="text" width={60} height={36} /> : (
                  <p className="text-2xl md:text-3xl font-bold text-gray-900">{show(t.value)}</p>
                )}
                <p className="text-xs sm:text-sm text-gray-500">{t.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
