// Validate and normalise a lead form submission.

const PROJECT_TYPES = ['New deck', 'Deck replacement', 'Covered patio / pergola', 'Screened porch', 'Deck repair / refinish', 'Other'];
const TIMELINES = ['ASAP', '1-3 months', '3-6 months', 'Just planning'];
const BUDGETS = ['Under $15k', '$15k-$30k', '$30k-$60k', '$60k+', 'Not sure'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clean(v, max = 200) {
  return String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
}

function normalisePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return '1' + digits;
  if (digits.length === 11 && digits.startsWith('1')) return digits;
  return null;
}

function validateLead(body) {
  const errors = {};
  const b = body || {};

  // Honeypot: real people never fill the hidden "company_website" field.
  if (clean(b.company_website)) return { spam: true, errors: {}, lead: null };

  const firstName = clean(b.first_name, 60);
  const lastName = clean(b.last_name, 60);
  const email = clean(b.email, 120).toLowerCase();
  const phone = normalisePhone(b.phone);
  const zip = clean(b.zip, 10);
  const projectType = clean(b.project_type, 60);
  const timeline = clean(b.timeline, 40);
  const budget = clean(b.budget, 40);
  const details = clean(b.details, 2000);

  if (!firstName) errors.first_name = 'Please enter your first name.';
  if (!lastName) errors.last_name = 'Please enter your last name.';
  if (!EMAIL_RE.test(email)) errors.email = 'Please enter a valid email.';
  if (!phone) errors.phone = 'Please enter a 10-digit phone number.';
  if (!/^\d{5}$/.test(zip)) errors.zip = 'Please enter a 5-digit ZIP code.';
  if (!PROJECT_TYPES.includes(projectType)) errors.project_type = 'Please choose a project type.';
  if (timeline && !TIMELINES.includes(timeline)) errors.timeline = 'Please choose a timeline.';
  if (budget && !BUDGETS.includes(budget)) errors.budget = 'Please choose a budget range.';
  if (b.consent !== true && b.consent !== 'on' && b.consent !== 'true') {
    errors.consent = 'Please agree to be contacted.';
  }

  const tracking = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'landing_page']) {
    if (b[k]) tracking[k] = clean(b[k], 300);
  }

  if (Object.keys(errors).length) return { spam: false, errors, lead: null };

  return {
    spam: false,
    errors: {},
    lead: { firstName, lastName, email, phone, zip, projectType, timeline, budget, details, tracking },
  };
}

module.exports = { validateLead, PROJECT_TYPES, TIMELINES, BUDGETS };
