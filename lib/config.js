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
      // Griffin Decks main account (griffindecksllcs-team) > CRM > Leads, group "New Leads"
      boardId: env.MONDAY_BOARD_ID || '8231609872',
      groupId: env.MONDAY_GROUP_ID || 'topics',
      columns: {
        status: 'lead_status',
        email: 'lead_email',
        phone: 'lead_phone',
        lastInteraction: 'date__1',
        leadReceived: 'date_mm5wg4pk',
        source: 'dropdown_mkmam0v6', // dropdown: Facebook / Instagram / ...
        projectType: 'dropdown_mkmaaxss', // dropdown
        addressText: 'text_mm1726wa',
        leadQuality: 'color_mm7t7pdr',
        utmSource: 'text_mm7tn7pp',
        utmMedium: 'text_mm7twnjh',
        utmCampaign: 'text_mm7trz',
        utmContent: 'text_mm7t56dz',
        // Optional: text column for the Google click id. Off until the board has one;
        // the gclid is always included in the item's update either way.
        gclid: env.MONDAY_GCLID_COLUMN || '',
      },
      statusLabel: 'New Lead',
      sourceLabel: env.MONDAY_SOURCE_LABEL || 'Facebook',
      googleSourceLabel: 'Google Ad', // existing Lead Source option
      leadQualityLabel: 'Pending',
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
      phone: env.BUSINESS_PHONE || '(303) 720-7777',
      site: env.BUSINESS_SITE || 'https://griffindeck.com',
      serviceArea: env.SERVICE_AREA || 'your area',
    },
  };
}

module.exports = { load };
