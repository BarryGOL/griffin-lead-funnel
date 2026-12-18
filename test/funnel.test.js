// Run: node --test test/
const test = require('node:test');
const assert = require('node:assert');
const { Readable } = require('stream');
const { load } = require('../lib/config');
const { validateLead } = require('../lib/validate');
const { buildMessages } = require('../lib/resend');
const { makeHandler } = require('../api/lead');

const good = {
  first_name: 'Test', last_name: 'Lead', email: 'test@example.com', phone: '(555) 123-4567',
  zip: '30301', project_type: 'New deck', timeline: '1-3 months', budget: '$15k-$30k',
  details: 'Composite, ~400 sq ft', consent: true, utm_campaign: 'winter-promo', fbclid: 'abc',
};

function fakeReq(body) {
  const r = Readable.from([Buffer.from(JSON.stringify(body))]);
  r.method = 'POST'; r.headers = { 'content-type': 'application/json' };
  return r;
}
function fakeRes() {
  return { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
}
const quiet = { info() {}, error() {} };

test('validation accepts a good lead and normalises phone', () => {
  const { lead, errors } = validateLead(good);
  assert.deepStrictEqual(errors, {});
  assert.strictEqual(lead.phone, '15551234567');
  assert.strictEqual(lead.tracking.utm_campaign, 'winter-promo');
});

test('validation rejects missing fields and no consent', () => {
  const { lead, errors } = validateLead({ ...good, email: 'nope', zip: '12', consent: false });
  assert.strictEqual(lead, null);
  assert.ok(errors.email && errors.zip && errors.consent);
});

test('honeypot is treated as spam', () => {
  assert.strictEqual(validateLead({ ...good, company_website: 'x' }).spam, true);
});

test('TEST_EMAIL_OVERRIDE redirects every customer email', () => {
  const cfg = load({ TEST_EMAIL_OVERRIDE: 'me@example.com', INTERNAL_NOTIFY_TO: 'team@example.com' });
  const msgs = buildMessages(validateLead(good).lead, cfg, '1');
  const customer = msgs.filter((m) => m.key !== 'internal');
  assert.strictEqual(customer.length, 5);
  assert.ok(customer.every((m) => m.msg.to[0] === 'me@example.com'));
  assert.deepStrictEqual(msgs.find((m) => m.key === 'internal').msg.to, ['team@example.com']);
  assert.strictEqual(customer[0].msg.scheduled_at, undefined);
  assert.strictEqual(customer[4].msg.scheduled_at, 'in 14 days');
});

test('dry run makes no network calls', async () => {
  let calls = 0;
  const h = makeHandler({ cfg: load({}), fetchImpl: async () => { calls++; }, log: quiet });
  const res = fakeRes();
  await h(fakeReq(good), res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(JSON.parse(res.body).dryRun, true);
  assert.strictEqual(calls, 0);
});

test('live mode creates monday item + update and sends Resend emails', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push({ url, body, headers: opts.headers });
    let json;
    if (url.includes('monday')) json = body.query.includes('create_item') ? { data: { create_item: { id: '999' } } } : { data: { create_update: { id: '1' } } };
    else json = { id: 'email-' + calls.length };
    return { ok: true, status: 200, json: async () => json };
  };
  const cfg = load({ DRY_RUN: 'false', MONDAY_API_TOKEN: 't', RESEND_API_KEY: 'k', TEST_EMAIL_OVERRIDE: 'me@example.com', INTERNAL_NOTIFY_TO: 'team@example.com' });
  const h = makeHandler({ cfg, fetchImpl, log: quiet });
  const res = fakeRes();
  await h(fakeReq(good), res);
  const out = JSON.parse(res.body);
  assert.strictEqual(out.mondayItemId, '999');

  const mon = calls.filter((c) => c.url.includes('monday'));
  assert.strictEqual(mon.length, 2);
  const cols = JSON.parse(mon[0].body.variables.cols);
  assert.deepStrictEqual(cols.lead_status, { label: 'New Lead' });
  assert.deepStrictEqual(cols.dropdown_mkmam0v6, { labels: ['Facebook'] });
  assert.deepStrictEqual(cols.dropdown_mkmaaxss, { labels: ['Deck'] });
  assert.strictEqual(cols.text_mm7trz, 'winter-promo');
  assert.strictEqual(cols.text_mm1726wa, '30301');
  assert.strictEqual(cols.lead_phone.phone, '15551234567');
  assert.strictEqual(mon[0].body.variables.board, '8231609872');
  assert.match(mon[1].body.variables.body, /winter-promo/);

  const em = calls.filter((c) => c.url.includes('resend'));
  assert.strictEqual(em.length, 6);
  assert.ok(em.every((c) => c.headers['Idempotency-Key']));
  assert.ok(em.filter((c) => c.body.tags[0].value !== 'internal').every((c) => c.body.to[0] === 'me@example.com'));
});

test('monday failure still sends the team alert', async () => {
  const sent = [];
  const fetchImpl = async (url, opts) => {
    if (url.includes('monday')) return { ok: false, status: 500, json: async () => ({ error_message: 'down' }) };
    sent.push(JSON.parse(opts.body));
    return { ok: true, status: 200, json: async () => ({ id: 'x' }) };
  };
  const cfg = load({ DRY_RUN: 'false', MONDAY_API_TOKEN: 't', RESEND_API_KEY: 'k', INTERNAL_NOTIFY_TO: 'team@example.com', SEND_FOLLOW_UPS: 'false' });
  const res = fakeRes();
  await makeHandler({ cfg, fetchImpl, log: quiet })(fakeReq(good), res);
  assert.strictEqual(res.statusCode, 200);
  assert.ok(sent.some((m) => m.subject.startsWith('New lead')));
});

test('instagram utm_source maps to Instagram lead source', () => {
  const { buildColumnValues } = require('../lib/monday');
  const lead = validateLead({ ...good, utm_source: 'ig' }).lead;
  const v = buildColumnValues(lead, load({}), new Date('2026-12-17T21:00:00Z'));
  assert.deepStrictEqual(v.dropdown_mkmam0v6, { labels: ['Instagram'] });
  assert.deepStrictEqual(v.date_mm5wg4pk, { date: '2026-12-17', time: '21:00:00' });
});

test('google ads click maps to Google Ad source and keeps gclid + keyword', () => {
  const { buildColumnValues, buildUpdateBody } = require('../lib/monday');
  const lead = validateLead({ ...good, fbclid: undefined, utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'search_south_denver_decks', utm_content: '12345', utm_term: 'deck builder', gclid: 'Cj0KCQ-test' }).lead;
  const v = buildColumnValues(lead, load({}), new Date());
  assert.deepStrictEqual(v.dropdown_mkmam0v6, { labels: ['Google Ad'] });
  assert.strictEqual(v.text_mm7tn7pp, 'google');
  assert.strictEqual(v.text_mm7t56dz, '12345');
  assert.ok(buildUpdateBody(lead).includes('gclid: Cj0KCQ-test'));
  assert.ok(buildUpdateBody(lead).includes('utm_term: deck builder'));
  // Optional gclid column only when configured.
  assert.ok(!Object.values(v).includes('Cj0KCQ-test'));
  const v2 = buildColumnValues(lead, load({ MONDAY_GCLID_COLUMN: 'text_gclid' }), new Date());
  assert.strictEqual(v2.text_gclid, 'Cj0KCQ-test');
});
