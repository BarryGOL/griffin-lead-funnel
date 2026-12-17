// Central configuration, read from environment variables.
// Safe defaults: DRY_RUN is ON unless explicitly set to "false",
// so nothing is written to monday or sent through Resend by accident.

function bool(v, dflt) {
  if (v === undefined || v === '') return dflt;
  return !['false', '0', 'no', 'off'].includes(String(v).toLowerCase());
}

function load(env = process.env) {
  return {
    dryRun: bool(env.DRY_RUN, true),

    // When set, every customer-facing email goes to this address instead of the lead.
    // Use it for testing with real APIs before go-live.
    testEmailOverride: env.TEST_EMAIL_OVERRIDE || '',

    monday: {
      token: env.MONDAY_API_TOKEN || '',
      boardId: env.MONDAY_BOARD_ID || '18439517521', // CRM > Leads
      groupId: env.MONDAY_GROUP_ID || 'topics', // "New Leads"
      columns: {
        status: 'lead_status',
        email: 'lead_email',
        phone: 'lead_phone',
        source: 'color_mkyb8krc',
        lastInteraction: 'date__1',
      },
      statusLabel: 'New Lead',
      sourceLabel: env.MONDAY_SOURCE_LABEL || 'Facebook ads',
    },

    resend: {
      apiKey: env.RESEND_API_KEY || '',
      from: env.EMAIL_FROM || 'Griffin Outdoor Living <hello@griffindeck.com>',
      replyTo: env.EMAIL_REPLY_TO || '',
      internalTo: (env.INTERNAL_NOTIFY_TO || '').split(',').map((s) => s.trim()).filter(Boolean),
      followUps: bool(env.SEND_FOLLOW_UPS, true),
    },

    business: {
      name: env.BUSINESS_NAME || 'Griffin Outdoor Living',
      phone: env.BUSINESS_PHONE || '(555) 555-5555',
      site: env.BUSINESS_SITE || 'https://griffindeck.com',
      serviceArea: env.SERVICE_AREA || 'your area',
    },
  };
}

module.exports = { load };
