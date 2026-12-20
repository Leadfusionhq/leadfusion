'use client';

// Admin (texting system): test phones, products, change log. New texting database only.
import { useState } from 'react';
import LfTable, { PageShell, Tabs, btn, runAction, useToken, Row } from '@/components/lf-admin/LfTable';

const TABS = ['Test phones', 'Products', 'Change log'];
const TABLES = ['campaigns', 'booking_settings', 'companies', 'scripts', 'knowledge_sheets', 'knowledge_items', 'agents', 'lists', 'suppliers', 'supplier_formats', 'products', 'test_numbers', 'buyers', 'campaign_lists', 'uploads', 'homeowners', 'utilities', 'utility_incentives', 'state_incentives'];

export default function LfAdminPage() {
  const [tab, setTab] = useState(TABS[0]);
  const token = useToken();

  return (
    <PageShell title="Admin" sub="Texting system settings: test phones, products and the change log.">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'Test phones' && (
        <LfTable
          resource="test_numbers"
          keys={['phone']}
          note="Campaigns in test mode text only these phones. Each test homeowner uses this name and address. Clear test history wipes that phone's test texts, enrollments and appointments so it can be tested again."
          canCreate
          canDelete={() => true}
          cols={[
            { key: 'phone', label: 'Phone', create: true },
            { key: 'name', label: 'Name', edit: true },
            { key: 'street', label: 'Street', edit: true },
            { key: 'city', label: 'City', edit: true },
            { key: 'state', label: 'State', edit: true },
            { key: 'zip', label: 'ZIP', edit: true },
          ]}
          actions={(r: Row, reload) => (
            <button className={btn} onClick={async () => {
              if (!window.confirm(`Clear all test history for ${r.phone}?`)) return;
              try { await runAction('test_reset', { phone: r.phone }, token); reload(); } catch { /* toast */ }
            }}>Clear test history</button>
          )}
        />
      )}

      {tab === 'Products' && (
        <LfTable
          resource="products"
          keys={['key']}
          note="What campaigns sell. The key (e.g. battery) is used everywhere and can't be changed after it's added."
          canCreate
          cols={[
            { key: 'key', label: 'Key', create: true },
            { key: 'name', label: 'Name', edit: true },
            { key: 'is_active', label: 'Active', type: 'bool', edit: true },
          ]}
          createDefaults={{ is_active: true }}
        />
      )}

      {tab === 'Change log' && (
        <LfTable
          resource="change_log"
          keys={['id']}
          note="Every change to settings, lists, knowledge and homeowner details: who, when, and the old and new values."
          filters={[
            { key: 'table_name', label: 'Table', options: TABLES },
            { key: 'who', label: 'Who', placeholder: 'name' },
            { key: 'row_key', label: 'Row', placeholder: 'id / code' },
          ]}
          canEdit={() => false}
          cols={[
            { key: 'at', label: 'When', type: 'time' },
            { key: 'who', label: 'Who' },
            { key: 'table_name', label: 'Table' },
            { key: 'row_key', label: 'Row' },
            { key: 'action', label: 'Action' },
            { key: 'old_values', label: 'Old', clip: 300 },
            { key: 'new_values', label: 'New', clip: 300 },
          ]}
        />
      )}
    </PageShell>
  );
}
