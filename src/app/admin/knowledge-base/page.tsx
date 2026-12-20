'use client';

// Knowledge Base: what the texting AI knows and says, the replies that need a person to look at, utilities, scripts, prompts, trends.
import { useEffect, useState } from 'react';
import axiosWrapper from '@/utils/api';
import { LF_ADMIN_API } from '@/utils/apiUrl';
import LfTable, { EditForm, PageShell, Tabs, btn, runAction, show, useToken, Row } from '@/components/lf-admin/LfTable';

const TABS = ['Knowledge', 'Needs review', 'Program facts', 'Utilities', 'Utility incentives', 'State incentives', 'Scripts', 'AI prompts', 'Trends'];
const STATES = ['IL', 'NJ', 'PA', 'MD', 'CA', 'NY', 'MA', 'DE', 'CT', 'VA', 'OH', 'MI', 'TX', 'FL', 'AZ', 'NV', 'CO'];

function Pre({ v }: { v: unknown }) {
  return <pre className="text-xs whitespace-pre-wrap break-words bg-white border rounded p-2 max-h-[480px] overflow-auto">{typeof v === 'string' ? v : JSON.stringify(v, null, 2)}</pre>;
}

export default function KnowledgeBasePage() {
  const token = useToken();
  const [tab, setTab] = useState(TABS[0]);
  const [products, setProducts] = useState<string[]>([]);
  const [campaigns, setCampaigns] = useState<string[]>([]);
  const [fixing, setFixing] = useState<Row | null>(null);
  const [kbKey, setKbKey] = useState(0);

  useEffect(() => {
    const url = LF_ADMIN_API.RESOURCE;
    axiosWrapper('get', url.replace(':resource', 'products'), { limit: 100 }, token)
      .then((r) => setProducts(((r as { rows: Row[] }).rows || []).map((p) => String(p.key)))).catch(() => {});
    axiosWrapper('get', url.replace(':resource', 'campaigns_brief'), { limit: 500 }, token)
      .then((r) => setCampaigns(((r as { rows: Row[] }).rows || []).map((c) => String(c.campaign_code)))).catch(() => {});
  }, [token]);

  return (
    <PageShell title="Knowledge Base" sub="What the texting AI knows and may say, and what needs a person to look at. Only LIVE knowledge reaches the AI.">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'Knowledge' && (
        <LfTable
          resource="knowledge_items"
          keys={['id']}
          reloadKey={kbKey}
          note="Add or edit as a draft, then Make live. A live item can't be edited: make a new version (draft), change it, then make that live (the old one retires). Scope: all = every campaign; product / state / campaign = only those."
          startFilters={{}}
          filters={[
            { key: 'status', label: 'Status', options: ['draft', 'live', 'retired'] },
            { key: 'kind', label: 'Kind', options: ['fact', 'answer', 'never', 'rule'] },
            { key: 'scope', label: 'Scope', options: ['all', 'product', 'state', 'campaign'] },
            { key: 'product_key', label: 'Product', options: products },
            { key: 'state', label: 'State', options: STATES },
            { key: 'campaign_code', label: 'Campaign', options: campaigns },
            { key: 'topic', label: 'Topic', placeholder: 'search' },
          ]}
          canCreate
          createDefaults={{ scope: 'product', kind: 'answer' }}
          canEdit={(r) => r.status === 'draft'}
          canDelete={(r) => r.status === 'draft'}
          cols={[
            { key: 'id', label: '#' },
            { key: 'status', label: 'Status' },
            { key: 'version', label: 'Ver' },
            { key: 'kind', label: 'Kind', type: 'select', options: ['fact', 'answer', 'never', 'rule'], edit: true },
            { key: 'scope', label: 'Scope', type: 'select', options: ['all', 'product', 'state', 'campaign'], edit: true },
            { key: 'product_key', label: 'Product', type: 'select', options: products, edit: true },
            { key: 'state', label: 'State', edit: true },
            { key: 'campaign_code', label: 'Campaign', type: 'select', options: campaigns, edit: true },
            { key: 'topic', label: 'Topic', edit: true },
            { key: 'examples', label: 'Example questions', type: 'array', edit: true, clip: 80 },
            { key: 'content', label: 'What the AI knows / says', type: 'textarea', edit: true, clip: 200 },
            { key: 'overrides_key', label: 'Overrides item key (campaign exception)', edit: true, hide: true },
          ]}
          actions={(r, reload) => (
            <>
              {r.status === 'draft' && <button className={btn} onClick={async () => { if (window.confirm('Make this live? The AI starts using it right away.')) { try { await runAction('knowledge_publish', { id: r.id }, token); reload(); } catch { /* toast */ } } }}>Make live</button>}
              {r.status === 'live' && <button className={btn} onClick={async () => { try { await runAction('knowledge_new_version', { id: r.id }, token); reload(); } catch { /* toast */ } }}>New version</button>}
              {r.status === 'live' && <button className={btn} onClick={async () => { if (window.confirm('Retire this? The AI stops using it.')) { try { await runAction('knowledge_retire', { id: r.id }, token); reload(); } catch { /* toast */ } } }}>Retire</button>}
            </>
          )}
          expand={(r) => <div className="space-y-2 text-sm"><div><b>Item key:</b> {String(r.item_key)} · <b>By:</b> {show(r.created_by)} {r.approved_by ? `· live by ${r.approved_by}` : ''}</div><Pre v={r.content} /></div>}
        />
      )}

      {tab === 'Needs review' && (
        <LfTable
          resource="review_items"
          keys={['id']}
          note="Replies the AI wasn't sure about, repeated questions, people who opted out right after an AI text, unknown utilities, and anything flagged. Good = the AI handled it; Fix = type the better answer (saved as a draft in Knowledge)."
          startFilters={{ status: 'open' }}
          filters={[
            { key: 'status', label: 'Status', options: ['open', 'good', 'fixed', 'dismissed'] },
            { key: 'reason', label: 'Reason', options: ['needs_human', 'unsure', 'repeated_question', 'opt_out_after_ai', 'unknown_utility', 'flagged'] },
            { key: 'campaign_code', label: 'Campaign', options: campaigns },
          ]}
          canEdit={() => false}
          cols={[
            { key: 'created_at', label: 'When', type: 'time' },
            { key: 'campaign_code', label: 'Campaign' },
            { key: 'reason', label: 'Reason' },
            { key: 'homeowner_text', label: 'Homeowner said', clip: 200 },
            { key: 'ai_text', label: 'AI said', clip: 200 },
            { key: 'note', label: 'Note' },
            { key: 'status', label: 'Status' },
            { key: 'better_answer', label: 'Better answer', clip: 120 },
          ]}
          actions={(r, reload) => r.status === 'open' ? (
            <>
              <button className={btn} onClick={async () => { try { await runAction('review_mark', { id: r.id, status: 'good' }, token); reload(); } catch { /* toast */ } }}>Good</button>
              <button className={btn} onClick={() => setFixing(r)}>Fix</button>
              <button className={btn} onClick={async () => { try { await runAction('review_mark', { id: r.id, status: 'dismissed' }, token); reload(); } catch { /* toast */ } }}>Dismiss</button>
            </>
          ) : (
            <button className={btn} onClick={async () => { try { await runAction('review_mark', { id: r.id, status: 'open' }, token); reload(); } catch { /* toast */ } }}>Reopen</button>
          )}
          reloadKey={kbKey}
        />
      )}

      {tab === 'Program facts' && (
        <LfTable
          resource="knowledge_sheets"
          keys={['id']}
          note="The fact sheet a campaign points at (its program facts), plus the never-say list. Knowledge items are added on top of this."
          filters={[{ key: 'product_key', label: 'Product', options: products }]}
          canCreate
          cols={[
            { key: 'id', label: '#' },
            { key: 'name', label: 'Name', edit: true },
            { key: 'product_key', label: 'Product', type: 'select', options: products, edit: true },
            { key: 'utility', label: 'Utility', edit: true },
            { key: 'content', label: 'Facts', type: 'textarea', edit: true, clip: 200 },
            { key: 'prohibited_claims', label: 'Never say', type: 'textarea', edit: true, clip: 200 },
            { key: 'updated_at', label: 'Updated', type: 'time' },
          ]}
          expand={(r) => <div className="grid md:grid-cols-2 gap-3"><div><b className="text-sm">Facts</b><Pre v={r.content} /></div><div><b className="text-sm">Never say</b><Pre v={r.prohibited_claims || ''} /></div></div>}
        />
      )}

      {tab === 'Utilities' && (
        <LfTable
          resource="utilities"
          keys={['id']}
          note="Utilities by state. Aliases are how homeowners write the name (lower case, no punctuation) so the AI can recognise it."
          filters={[{ key: 'state', label: 'State', options: STATES }, { key: 'name', label: 'Name', placeholder: 'search' }]}
          canCreate
          limit={100}
          cols={[
            { key: 'id', label: '#' },
            { key: 'state', label: 'State', edit: true },
            { key: 'name', label: 'Name', edit: true },
            { key: 'aliases', label: 'Aliases', type: 'array', edit: true },
          ]}
        />
      )}

      {tab === 'Utility incentives' && (
        <LfTable
          resource="utility_incentives"
          keys={['utility_id', 'product_key']}
          note="What the AI may say about a utility: yes / none_found / coming / unsure (never amounts). Anything not checked in 90 days answers 'unsure'. Advisor note and source are for people only. To add one, use the utility's # from the Utilities tab."
          filters={[{ key: 'product_key', label: 'Product', options: products }, { key: 'status', label: 'Status', options: ['yes', 'none_found', 'coming', 'unsure'] }]}
          canCreate
          limit={100}
          cols={[
            { key: 'utility_id', label: 'Utility #', type: 'int', create: true },
            { key: 'state', label: 'State', render: (r) => show((r.utilities as Row | null)?.state) },
            { key: 'name', label: 'Utility', render: (r) => show((r.utilities as Row | null)?.name) },
            { key: 'product_key', label: 'Product', type: 'select', options: products, create: true },
            { key: 'status', label: 'Status', type: 'select', options: ['yes', 'none_found', 'coming', 'unsure'], edit: true },
            { key: 'advisor_note', label: 'Advisor note', type: 'textarea', edit: true, clip: 150 },
            { key: 'source_url', label: 'Source', edit: true, clip: 60 },
            { key: 'checked_at', label: 'Checked', type: 'date', edit: true },
          ]}
        />
      )}

      {tab === 'State incentives' && (
        <LfTable
          resource="state_incentives"
          keys={['state', 'product_key']}
          note="Decides the opening incentive phrase per state and product, so the AI never claims state money where there is none."
          filters={[{ key: 'state', label: 'State', options: STATES }, { key: 'product_key', label: 'Product', options: products }]}
          canCreate
          cols={[
            { key: 'state', label: 'State', create: true },
            { key: 'product_key', label: 'Product', type: 'select', options: products, create: true },
            { key: 'state_money', label: 'State money', type: 'select', options: ['yes', 'no', 'not_open', 'not_checked'], edit: true },
            { key: 'federal_money', label: 'Federal money', type: 'select', options: ['yes', 'no', 'not_checked'], edit: true },
            { key: 'advisor_note', label: 'Advisor note', type: 'textarea', edit: true, clip: 150 },
            { key: 'source_url', label: 'Source', edit: true, clip: 60 },
            { key: 'checked_at', label: 'Checked', type: 'date', edit: true },
          ]}
        />
      )}

      {tab === 'Scripts' && (
        <LfTable
          resource="scripts"
          keys={['id']}
          note="Script maps (the questions and where each answer goes). Persona, company and tone can be edited here; the map itself is changed by the AI Scripts work for now. A campaign can't go on while its company is blank."
          filters={[{ key: 'product_key', label: 'Product', options: products }, { key: 'status', label: 'Status', options: ['draft', 'live'] }]}
          cols={[
            { key: 'id', label: '#' },
            { key: 'name', label: 'Name' },
            { key: 'version', label: 'Ver' },
            { key: 'status', label: 'Status' },
            { key: 'product_key', label: 'Product' },
            { key: 'persona_name', label: 'Persona', edit: true },
            { key: 'company_name', label: 'Company', edit: true },
            { key: 'tone', label: 'Tone', edit: true },
          ]}
          expand={(r) => <Pre v={r.questions} />}
        />
      )}

      {tab === 'AI prompts' && (
        <LfTable
          resource="agents"
          keys={['id']}
          note="The prompts and models each AI job uses (view only for now)."
          filters={[{ key: 'product_key', label: 'Product', options: products }, { key: 'role', label: 'Job', options: ['stage', 'qa', 'scheduling', 'custom'] }, { key: 'status', label: 'Status', options: ['draft', 'live', 'retired'] }]}
          canEdit={() => false}
          cols={[
            { key: 'id', label: '#' },
            { key: 'role', label: 'Job' },
            { key: 'product_key', label: 'Product' },
            { key: 'campaign_code', label: 'Campaign' },
            { key: 'stage', label: 'Stage' },
            { key: 'model', label: 'Model' },
            { key: 'version', label: 'Ver' },
            { key: 'status', label: 'Status' },
            { key: 'prompt', label: 'Prompt', clip: 120 },
          ]}
          expand={(r) => <Pre v={r.prompt} />}
        />
      )}

      {tab === 'Trends' && (
        <LfTable
          resource="knowledge_trends_daily"
          keys={['day', 'campaign_code', 'metric', 'label']}
          note="Counted every night (tests left out): reply types, questions asked, review reasons, where people went quiet, utilities named, bookings, opt-outs."
          filters={[
            { key: 'campaign_code', label: 'Campaign', options: campaigns },
            { key: 'metric', label: 'Measure', options: ['reply_type', 'question', 'review', 'went_quiet_at', 'utility', 'booked', 'opted_out'] },
            { key: 'day', label: 'From day', placeholder: 'YYYY-MM-DD' },
          ]}
          canEdit={() => false}
          limit={200}
          cols={[
            { key: 'day', label: 'Day' },
            { key: 'campaign_code', label: 'Campaign' },
            { key: 'metric', label: 'Measure' },
            { key: 'label', label: 'What' },
            { key: 'n', label: 'Count' },
          ]}
        />
      )}

      {fixing && (
        <EditForm
          title={`Better answer for: "${show(fixing.homeowner_text, 'text', 200)}"`}
          cols={[
            { key: 'topic', label: 'Topic (short name for this question)' },
            { key: 'answer', label: 'Better answer', type: 'textarea' },
            { key: 'scope', label: 'Applies to', type: 'select', options: ['product', 'all', 'state', 'campaign'] },
          ]}
          initial={{ scope: 'product' }}
          onSave={async (v) => { await runAction('review_fix', { id: fixing.id, topic: v.topic, answer: v.answer, scope: v.scope || 'product' }, token); setKbKey((k) => k + 1); }}
          onClose={() => setFixing(null)}
        />
      )}
    </PageShell>
  );
}
