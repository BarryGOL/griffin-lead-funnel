// POST /api/lead : the form handler.
// Works as a Vercel / Netlify-style Node function (req, res) and is also
// mounted by server.js for local testing.

const crypto = require('crypto');
const { load } = require('../lib/config');
const { validateLead } = require('../lib/validate');
const { createLead } = require('../lib/monday');
const { sendFunnelEmails } = require('../lib/resend');

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  const type = String(req.headers['content-type'] || '');
  if (type.includes('application/json')) return JSON.parse(raw);
  return Object.fromEntries(new URLSearchParams(raw));
}

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

function makeHandler({ cfg = load(), fetchImpl = fetch, log = console } = {}) {
  return async function handler(req, res) {
    if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method not allowed' });

    let body;
    try {
      body = await readBody(req);
    } catch {
      return send(res, 400, { ok: false, error: 'Bad request body' });
    }

    const { spam, errors, lead } = validateLead(body);
    if (spam) return send(res, 200, { ok: true }); // pretend success to bots
    if (!lead) return send(res, 422, { ok: false, errors });

    const submissionId = crypto.randomUUID();
    let itemId = null;
    try {
      ({ itemId } = await createLead(lead, cfg, { fetchImpl, log }));
    } catch (err) {
      // The CRM write is what matters most. If it fails, still alert the team by email below.
      log.error('monday create failed', err.message);
    }

    const emails = await sendFunnelEmails(lead, cfg, itemId, { fetchImpl, log, submissionId });

    return send(res, 200, { ok: true, submissionId, mondayItemId: itemId, emails, dryRun: cfg.dryRun });
  };
}

module.exports = makeHandler();
module.exports.makeHandler = makeHandler;
