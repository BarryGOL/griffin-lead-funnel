// Create a lead on the monday.com Leads board via the GraphQL API.
// Uses only the board's existing columns. Extra details (project type, ZIP,
// budget, ad tracking) are posted as an update on the item, so the board
// structure is never changed.

const API = 'https://api.monday.com/v2';

function todayISO(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function buildColumnValues(lead, cfg, now) {
  const c = cfg.monday.columns;
  return {
    [c.status]: { label: cfg.monday.statusLabel },
    [c.email]: { email: lead.email, text: lead.email },
    [c.phone]: { phone: lead.phone, countryShortName: 'US' },
    [c.source]: { label: cfg.monday.sourceLabel },
    [c.lastInteraction]: { date: todayISO(now) },
  };
}

function buildUpdateBody(lead) {
  const lines = [
    '<b>New lead from the website funnel</b>',
    `Project: ${esc(lead.projectType)}`,
    `ZIP: ${esc(lead.zip)}`,
    lead.timeline && `Timeline: ${esc(lead.timeline)}`,
    lead.budget && `Budget: ${esc(lead.budget)}`,
    lead.details && `Details: ${esc(lead.details)}`,
  ];
  const t = lead.tracking || {};
  if (Object.keys(t).length) {
    lines.push('', '<b>Ad tracking</b>');
    for (const [k, v] of Object.entries(t)) lines.push(`${esc(k)}: ${esc(v)}`);
  }
  return lines.filter((l) => l !== undefined && l !== false && l !== '').join('<br>');
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

async function gql(cfg, query, variables, fetchImpl) {
  const res = await fetchImpl(API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: cfg.monday.token,
      'API-Version': '2025-04',
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors || json.error_message) {
    throw new Error(`monday API error: ${JSON.stringify(json.errors || json.error_message || res.status)}`);
  }
  return json.data;
}

async function createLead(lead, cfg, { fetchImpl = fetch, now = new Date(), log = console } = {}) {
  const name = `${lead.firstName} ${lead.lastName}`;
  const columnValues = buildColumnValues(lead, cfg, now);
  const update = buildUpdateBody(lead);

  if (cfg.dryRun) {
    log.info('[dry-run] monday create_item', { boardId: cfg.monday.boardId, groupId: cfg.monday.groupId, name, columnValues });
    log.info('[dry-run] monday create_update', { update });
    return { itemId: 'dry-run', dryRun: true };
  }
  if (!cfg.monday.token) throw new Error('MONDAY_API_TOKEN is not set');

  const created = await gql(
    cfg,
    `mutation ($board: ID!, $group: String!, $name: String!, $cols: JSON!) {
      create_item(board_id: $board, group_id: $group, item_name: $name, column_values: $cols, create_labels_if_missing: false) { id }
    }`,
    { board: cfg.monday.boardId, group: cfg.monday.groupId, name, cols: JSON.stringify(columnValues) },
    fetchImpl
  );
  const itemId = created.create_item.id;

  await gql(
    cfg,
    `mutation ($item: ID!, $body: String!) { create_update(item_id: $item, body: $body) { id } }`,
    { item: itemId, body: update },
    fetchImpl
  );

  return { itemId, dryRun: false };
}

module.exports = { createLead, buildColumnValues, buildUpdateBody };
