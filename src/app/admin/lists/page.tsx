'use client';

// Lists: the source tags homeowners come in on, the suppliers behind them, and saved column matches.
// Uploading and pulling files stays on Tools > Upload CSV.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import axiosWrapper from '@/utils/api';
import { LF_ADMIN_API } from '@/utils/apiUrl';
import LfTable, { PageShell, Tabs, show, useToken, Row } from '@/components/lf-admin/LfTable';

const TABS = ['Lists', 'Suppliers', 'Saved column matches'];
type Totals = Record<string, { files: number; live_files: number; loaded: number; new: number }>;

export default function ListsPage() {
  const token = useToken();
  const [tab, setTab] = useState(TABS[0]);
  const [products, setProducts] = useState<string[]>([]);
  const [suppliers, setSuppliers] = useState<Row[]>([]);
  const [totals, setTotals] = useState<Totals>({});

  useEffect(() => {
    const url = LF_ADMIN_API.RESOURCE;
    axiosWrapper('get', url.replace(':resource', 'products'), { limit: 100 }, token).then((r) => setProducts(((r as { rows: Row[] }).rows || []).map((p) => String(p.key)))).catch(() => {});
    axiosWrapper('get', url.replace(':resource', 'suppliers'), { limit: 500 }, token).then((r) => setSuppliers((r as { rows: Row[] }).rows || [])).catch(() => {});
    axiosWrapper('get', LF_ADMIN_API.LIST_TOTALS, undefined, token).then((r) => setTotals((r as { totals: Totals }).totals || {})).catch(() => {});
  }, [token, tab]);

  const supplierIds = suppliers.map((s) => String(s.id));
  const supplierName = (id: unknown) => String(suppliers.find((s) => String(s.id) === String(id))?.name ?? id ?? '');

  return (
    <PageShell title="Lists" sub="A list is the SOURCE tag from the supplier's files (e.g. CC_Raw) — never a state. Which homeowners a campaign texts is decided by each record's state/ZIP. Upload and pull files on Tools > Upload CSV.">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'Lists' && (
        <LfTable
          resource="lists"
          keys={['id']}
          note={<>Paused or cancelled lists stay in the database; Campaign Control decides which lists each campaign uses. Supplier is picked by its # (see the Suppliers tab). <Link className="text-blue-600 underline" href="/import-csv">Go to Upload CSV</Link></>}
          filters={[
            { key: 'status', label: 'Status', options: ['active', 'paused', 'cancelled'] },
            { key: 'data_type', label: 'Raw / aged', options: ['raw', 'aged'] },
            { key: 'supplier_id', label: 'Supplier #', options: supplierIds },
          ]}
          canCreate
          createDefaults={{ data_type: 'raw', status: 'active' }}
          cols={[
            { key: 'id', label: '#' },
            { key: 'name', label: 'List (source tag)', edit: true },
            { key: 'supplier_id', label: 'Supplier', type: 'select', options: supplierIds, edit: true, render: (r) => `${supplierName(r.supplier_id)} (#${r.supplier_id})` },
            { key: 'product_key', label: 'Product', type: 'select', options: products, edit: true },
            { key: 'data_type', label: 'Raw / aged', type: 'select', options: ['raw', 'aged'], edit: true },
            { key: 'status', label: 'Status', type: 'select', options: ['active', 'paused', 'cancelled'], edit: true },
            { key: 'files', label: 'Files loaded', render: (r) => { const t = totals[String(r.id)]; return t ? `${t.live_files} of ${t.files}` : '0'; } },
            { key: 'people', label: 'Rows loaded', render: (r) => (totals[String(r.id)]?.loaded ?? 0).toLocaleString() },
            { key: 'created_at', label: 'Added', type: 'time' },
          ]}
          expand={(r) => (
            <div className="space-y-4">
              <div>
                <h4 className="font-semibold text-sm mb-1">Files on this list</h4>
                <LfTable resource="uploads_brief" keys={['id']} fixed={{ list_id: String(r.id) }} canEdit={() => false} limit={25}
                  cols={[
                    { key: 'id', label: '#' }, { key: 'file_name', label: 'File' }, { key: 'status', label: 'Status' },
                    { key: 'received_at', label: 'When', type: 'time' }, { key: 'uploaded_by', label: 'By' },
                    { key: 'rows_in', label: 'Rows in' }, { key: 'rows_loaded', label: 'Loaded' }, { key: 'rows_new', label: 'New' },
                  ]} />
              </div>
              <div>
                <h4 className="font-semibold text-sm mb-1">Campaigns using this list</h4>
                <LfTable resource="campaign_lists" keys={['campaign_code', 'list_id']} fixed={{ list_id: String(r.id) }} canEdit={() => false} limit={50}
                  cols={[
                    { key: 'campaign_code', label: 'Campaign' },
                    { key: 'name', label: 'Name', render: (x) => show((x.campaigns as Row | null)?.name) },
                    { key: 'is_on', label: 'List on for it' },
                    { key: 'priority', label: 'Priority' },
                  ]} />
              </div>
            </div>
          )}
        />
      )}

      {tab === 'Suppliers' && (
        <LfTable
          resource="suppliers"
          keys={['id']}
          note="Who the data comes from. Billing type is how they charge (raw or aged)."
          canCreate
          createDefaults={{ is_active: true }}
          cols={[
            { key: 'id', label: '#' },
            { key: 'name', label: 'Supplier', edit: true },
            { key: 'billing_type', label: 'Billing', type: 'select', options: ['raw', 'aged'], edit: true },
            { key: 'is_active', label: 'Active', type: 'bool', edit: true },
          ]}
        />
      )}

      {tab === 'Saved column matches' && (
        <LfTable
          resource="supplier_formats"
          keys={['id']}
          note="The column match saved per supplier when a file is loaded (our field → their column). Upload CSV fills it in automatically next time. Delete one to start fresh."
          filters={[{ key: 'supplier_id', label: 'Supplier #', options: supplierIds }]}
          canEdit={() => false}
          canDelete={() => true}
          cols={[
            { key: 'id', label: '#' },
            { key: 'supplier', label: 'Supplier', render: (r) => show((r.suppliers as Row | null)?.name) },
            { key: 'name', label: 'Name' },
            { key: 'column_map', label: 'Match', render: (r) => Object.entries((r.column_map as Record<string, string>) || {}).map(([k, v]) => `${k} ← ${v}`).join('\n') },
          ]}
        />
      )}
    </PageShell>
  );
}
