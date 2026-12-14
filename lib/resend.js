// Send funnel emails through Resend's REST API (https://resend.com/docs/api-reference/emails/send-email).
// Follow-ups use scheduled_at so no cron job or database is needed.

const { sequence, internalAlert } = require('./emails');

const API = 'https://api.resend.com/emails';

async function sendOne(cfg, msg, idemKey, fetchImpl) {
  const res = await fetchImpl(API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.resend.apiKey}`,
      'Idempotency-Key': idemKey.slice(0, 256),
    },
    body: JSON.stringify(msg),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend error ${res.status}: ${JSON.stringify(json)}`);
  return json.id;
}

function buildMessages(lead, cfg, mondayItemId) {
  const biz = cfg.business;
  const to = cfg.testEmailOverride || lead.email;
  const base = { from: cfg.resend.from };
  if (cfg.resend.replyTo) base.reply_to = cfg.resend.replyTo;

  const msgs = [];
  const steps = sequence(lead, biz).filter((s) => cfg.resend.followUps || s.delay === null);
  for (const s of steps) {
    const m = { ...base, to: [to], subject: s.subject, html: s.html, tags: [{ name: 'funnel_step', value: s.key }] };
    if (s.delay) m.scheduled_at = s.delay;
    msgs.push({ key: s.key, msg: m });
  }

  if (cfg.resend.internalTo.length) {
    const a = internalAlert(lead, biz, mondayItemId);
    msgs.push({
      key: 'internal',
      msg: { ...base, to: cfg.resend.internalTo, reply_to: lead.email, subject: a.subject, html: a.html, tags: [{ name: 'funnel_step', value: 'internal' }] },
    });
  }
  return msgs;
}

async function sendFunnelEmails(lead, cfg, mondayItemId, { fetchImpl = fetch, log = console, submissionId } = {}) {
  const msgs = buildMessages(lead, cfg, mondayItemId);

  if (cfg.dryRun) {
    for (const { key, msg } of msgs) {
      log.info('[dry-run] resend', { key, to: msg.to, subject: msg.subject, scheduled_at: msg.scheduled_at || 'now' });
    }
    return msgs.map(({ key }) => ({ key, id: 'dry-run' }));
  }
  if (!cfg.resend.apiKey) throw new Error('RESEND_API_KEY is not set');

  const results = [];
  for (const { key, msg } of msgs) {
    try {
      const id = await sendOne(cfg, msg, `${submissionId}-${key}`, fetchImpl);
      results.push({ key, id });
    } catch (err) {
      // One failed email shouldn't lose the lead; log and keep going.
      log.error(`email ${key} failed`, err.message);
      results.push({ key, error: err.message });
    }
  }
  return results;
}

module.exports = { sendFunnelEmails, buildMessages };
