'use client';

// CRM webhook settings for a campaign (Delivery Settings > CRM Integration), modelled on
// Lead Locker Room's "CRM Webhook Settings" page. Dec 23 2026.
import React, { useCallback, useEffect, useState } from 'react';
import { useParams, usePathname } from 'next/navigation';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { FormikInput } from '@/components/form';
import axiosWrapper from '@/utils/api';
import { CAMPAIGNS_API } from '@/utils/apiUrl';

type Crm = {
  webhook_url?: string;
  status?: 'inactive' | 'active';
  auth_header_name?: string;
  auth_header_value?: string;
  signing_secret?: string;
  internal?: boolean;
  instructions?: string;
};
type TestResult = { ok: boolean; status_code: number | null; ms: number; response?: string; error?: string; payload?: unknown };
type DeliveryRow = { _id: string; test: boolean; lead_id?: string; status: string; attempts: number; last_status_code?: number; last_error?: string; last_ms?: number; createdAt: string; updatedAt: string };

const SAMPLE = `{
  "event": "lead.delivered",
  "test": false,
  "lead_id": "LED-XXXXX",
  "delivered_at": "2026-12-23T13:00:00Z",
  "campaign": { "id": "CMP-XXXXX", "filter_set_id": "1295", "name": "Solar Leads" },
  "buyer": { "id": "…", "name": "Your company" },
  "first_name": "John",
  "last_name": "Doe",
  "email": "john@example.com",
  "phone": "+15551234567",
  "address": "123 Main St",
  "city": "Anytown",
  "state": "NJ",
  "zip_code": "08000",
  "product": "solar",
  "source": "DM",
  "note": "…",
  "appointment": {
    "starts_at": "2026-12-24T19:00:00Z",
    "ends_at": "2026-12-24T20:00:00Z",
    "timezone": "America/New_York",
    "type": "remote",
    "set_by": "George",
    "set_by_role": "setter",
    "originally_set_by": "Ana",
    "booking_id": "…",
    "calendar_event_id": "…"
  }
}`;

const etTime = (s?: string) => (s ? new Date(s).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET' : '');

const CrmWebhookPanel: React.FC<{ crm: Crm; setFieldValue: (f: string, v: unknown) => void }> = ({ crm, setFieldValue }) => {
  const token = useSelector((s: RootState) => s.auth.token) ?? undefined;
  const params = useParams();
  const pathname = usePathname() || '';
  const isAdmin = pathname.startsWith('/admin');
  const campaignId = Array.isArray(params?.campaignId) ? params.campaignId[0] : (params?.campaignId as string | undefined);

  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [testErr, setTestErr] = useState('');
  const [rows, setRows] = useState<DeliveryRow[] | null>(null);
  const [showSample, setShowSample] = useState(false);
  const active = crm?.status === 'active';

  const loadRows = useCallback(async () => {
    if (!campaignId) return;
    try {
      const r = (await axiosWrapper('get', `${CAMPAIGNS_API.GET_CAMPAIGN.replace(':campaignId', campaignId)}/crm-webhook/deliveries`, undefined, token)) as { rows?: DeliveryRow[]; data?: { rows?: DeliveryRow[] } };
      setRows(r?.rows || r?.data?.rows || []);
    } catch { setRows([]); }
  }, [campaignId, token]);
  useEffect(() => { loadRows(); }, [loadRows]);

  const runTest = async () => {
    setTesting(true); setResult(null); setTestErr('');
    try {
      const r = (await axiosWrapper('post', `${CAMPAIGNS_API.CREATE_CAMPAIGN}crm-webhook/test`, { campaignId: campaignId || null, crm }, token)) as { result?: TestResult; data?: { result?: TestResult } };
      setResult(r?.result || r?.data?.result || null);
      loadRows();
    } catch (e) {
      setTestErr((e as { message?: string })?.message || 'Test failed');
    } finally { setTesting(false); }
  };

  return (
    <div className="border border-[#E0E0E0] rounded-lg p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-base sm:text-lg font-medium">CRM Webhook Settings</h4>
        <span className={`px-2 py-1 text-xs rounded font-medium ${active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>{active ? 'Active' : 'Inactive'}</span>
      </div>

      <div className="rounded-lg bg-blue-50 border border-blue-100 p-3 sm:p-4 text-sm text-blue-900 space-y-1">
        <div className="font-semibold">How it works</div>
        <p>We will POST lead data to your Webhook URL whenever a lead is delivered to you on this campaign. Data is sent as JSON with <code>Content-Type: application/json</code>.</p>
        <p>The webhook starts <b>Inactive</b>. Use <b>Test Webhook</b> to check your endpoint and see the exact sample data, then switch it to <b>Active</b> and save the campaign to receive live leads.</p>
        <p>Your endpoint should answer with any 2xx status. If it doesn&apos;t, we try again after 1, 5 and 30 minutes.</p>
        <button type="button" className="text-blue-700 underline text-xs" onClick={() => setShowSample((v) => !v)}>{showSample ? 'Hide' : 'Show'} sample POST body</button>
        {showSample && <pre className="mt-2 bg-white border border-blue-100 rounded p-3 text-xs overflow-x-auto text-gray-800">{SAMPLE}</pre>}
        <p className="text-xs text-blue-800">The <code>appointment</code> part is only sent for booked appointments.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="sm:col-span-2">
          <FormikInput name="delivery.crm.webhook_url" label="Webhook URL *" placeholder="https://your-crm.com/api/leads" />
        </div>
        <div>
          <label className="block text-gray-700 text-sm sm:text-base font-medium mb-1.5 sm:mb-2">Status</label>
          <select
            className="min-h-[44px] sm:min-h-[48px] w-full border border-gray-200 rounded-lg px-3 text-sm sm:text-base bg-white"
            value={crm?.status || 'inactive'}
            onChange={(e) => setFieldValue('delivery.crm.status', e.target.value)}
          >
            <option value="inactive">Inactive</option>
            <option value="active">Active (receive live leads)</option>
          </select>
        </div>
        <FormikInput name="delivery.crm.auth_header_name" label="Auth header name (optional)" placeholder="x-api-key" />
        <div className="sm:col-span-2">
          <FormikInput name="delivery.crm.auth_header_value" label="Auth header value (optional)" placeholder="Your API key" autoComplete="off" />
        </div>
        <div className="sm:col-span-3">
          <FormikInput name="delivery.crm.signing_secret" label="Signing secret (optional)" placeholder="If set, we sign each POST: X-LF-Signature: sha256=<HMAC of the body>" autoComplete="off" />
          <p className="text-xs text-gray-500 -mt-3">Saved secrets show as •••• plus the last 4 characters. Leave them as they are to keep them.</p>
        </div>
        {isAdmin && (
          <label className="sm:col-span-3 flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={!!crm?.internal} onChange={(e) => setFieldValue('delivery.crm.internal', e.target.checked)} />
            Internal buyer (Lead Fusion&apos;s own company): also send <code>extras</code> such as the Close lead ID. Admin only, never for outside buyers.
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={runTest}
          disabled={testing || !crm?.webhook_url}
          className="px-4 py-2 rounded-lg bg-[#306A64] text-white text-sm font-medium disabled:opacity-50"
        >
          {testing ? 'Testing…' : 'Test Webhook'}
        </button>
        <span className="text-xs text-gray-500">Sends a sample lead marked <code>&quot;test&quot;: true</code>. Works while Inactive. Nothing is charged.</span>
      </div>

      {testErr && <div className="text-sm text-red-600">{testErr}</div>}
      {result && (
        <div className={`rounded-lg border p-3 text-sm space-y-1 ${result.ok ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
          <div className="font-semibold">{result.ok ? 'Your endpoint answered OK' : 'Test failed'}</div>
          <div>HTTP status: <b>{result.status_code ?? '—'}</b> · Response time: <b>{result.ms} ms</b>{result.error ? <> · {result.error}</> : null}</div>
          {result.response && <pre className="bg-white border rounded p-2 text-xs overflow-x-auto max-h-48">{result.response}</pre>}
          {result.payload ? (
            <details className="text-xs"><summary className="cursor-pointer">What we sent</summary><pre className="bg-white border rounded p-2 overflow-x-auto max-h-72">{JSON.stringify(result.payload, null, 2)}</pre></details>
          ) : null}
        </div>
      )}

      {campaignId && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h5 className="text-sm font-medium text-gray-800">Recent deliveries</h5>
            <button type="button" className="text-xs text-blue-600 underline" onClick={loadRows}>Refresh</button>
          </div>
          {rows === null && <div className="text-xs text-gray-500">Loading…</div>}
          {rows?.length === 0 && <div className="text-xs text-gray-500">Nothing sent yet.</div>}
          {rows && rows.length > 0 && (
            <div className="overflow-x-auto border rounded">
              <table className="min-w-full text-xs">
                <thead className="bg-gray-50 text-gray-600"><tr>{['When', 'Lead', 'Result', 'HTTP', 'Tries', 'Note'].map((h) => <th key={h} className="px-2 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r._id} className="border-t">
                      <td className="px-2 py-1.5 whitespace-nowrap">{etTime(r.updatedAt)}</td>
                      <td className="px-2 py-1.5">{r.test ? 'Test' : r.lead_id}</td>
                      <td className={`px-2 py-1.5 ${r.status === 'success' ? 'text-green-700' : r.status === 'failed' ? 'text-red-700' : 'text-amber-700'}`}>{r.status === 'retrying' ? 'Will retry' : r.status}</td>
                      <td className="px-2 py-1.5">{r.last_status_code ?? '—'}</td>
                      <td className="px-2 py-1.5">{r.attempts}</td>
                      <td className="px-2 py-1.5 max-w-[260px] truncate" title={r.last_error || ''}>{r.last_error || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CrmWebhookPanel;
