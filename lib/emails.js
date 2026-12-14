// Email copy for the lead funnel: one internal alert, one instant confirmation,
// and a follow-up sequence scheduled through Resend's scheduled_at.
// Edit the copy here; placeholders come from config.business and the lead.

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

function layout(biz, bodyHtml) {
  return `<!doctype html><html><body style="margin:0;background:#f4f1ec;font-family:Arial,Helvetica,sans-serif;color:#2b2b2b">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:#2f3e2e;color:#ffffff;padding:18px 24px;font-size:20px;font-weight:bold">${esc(biz.name)}</td></tr>
<tr><td style="padding:24px;font-size:16px;line-height:1.55">${bodyHtml}</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:#777;border-top:1px solid #eee">
${esc(biz.name)} · ${esc(biz.phone)} · <a href="${esc(biz.site)}" style="color:#777">${esc(biz.site.replace(/^https?:\/\//, ''))}</a><br>
You're getting this because you asked us about an outdoor living project. Reply "stop" and we won't email you again.
</td></tr></table></td></tr></table></body></html>`;
}

function button(href, label) {
  return `<p style="margin:24px 0"><a href="${esc(href)}" style="background:#c8742c;color:#fff;text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:bold;display:inline-block">${esc(label)}</a></p>`;
}

function telHref(phone) {
  return 'tel:' + String(phone).replace(/[^\d+]/g, '');
}

// Each step: delay (Resend scheduled_at phrase, or null for "now"), subject, html.
function sequence(lead, biz) {
  const f = esc(lead.firstName);
  const p = esc(lead.projectType.toLowerCase());
  const call = button(telHref(biz.phone), `Call us: ${biz.phone}`);

  return [
    {
      key: 'confirm',
      delay: null,
      subject: `Got it, ${lead.firstName}! Here's what happens next`,
      html: layout(biz, `<p>Hi ${f},</p>
<p>Thanks for reaching out about your <b>${p}</b>. Your request is in, and someone from our team will call you within one business day to set up a free on-site design consultation.</p>
<p><b>What happens next:</b></p>
<ol><li>We call to learn about your space, style and budget.</li>
<li>We visit, measure, and talk through options with you.</li>
<li>You get a clear, written proposal. No pressure, no surprises.</li></ol>
<p>Want to talk sooner? Just call or reply to this email.</p>${call}
<p>Talk soon,<br>The ${esc(biz.name)} team</p>`),
    },
    {
      key: 'day1',
      delay: 'in 1 day',
      subject: 'How to get the most out of your free consultation',
      html: layout(biz, `<p>Hi ${f},</p>
<p>A few things that make your design consultation more useful:</p>
<ul><li><b>Photos or a sketch</b> of the area, even rough ones.</li>
<li><b>Ideas you like:</b> screenshots, Pinterest boards, a neighbor's deck.</li>
<li><b>How you'll use it:</b> grilling, dining, a hot tub, shade, privacy.</li>
<li><b>A rough budget range.</b> It helps us show you options that fit.</li></ul>
<p>If we haven't connected yet, give us a call and we'll get you on the calendar.</p>${call}
<p>The ${esc(biz.name)} team</p>`),
    },
    {
      key: 'day3',
      delay: 'in 3 days',
      subject: 'Wood vs. composite: what actually matters',
      html: layout(biz, `<p>Hi ${f},</p>
<p>The most common question we get is whether to build with wood or composite. The short version:</p>
<ul><li><b>Pressure-treated wood</b> costs less up front, but needs staining or sealing every couple of years.</li>
<li><b>Composite</b> costs more up front, but resists fading, staining and rot, and needs little more than an occasional wash.</li>
<li>Over 10+ years, composite often comes out close in total cost once you count maintenance.</li></ul>
<p>We'll bring samples to your consultation so you can see and feel the difference.</p>${call}
<p>The ${esc(biz.name)} team</p>`),
    },
    {
      key: 'day7',
      delay: 'in 7 days',
      subject: `Still planning your ${lead.projectType.toLowerCase()}?`,
      html: layout(biz, `<p>Hi ${f},</p>
<p>Just checking in. Building season books up fast, and the earlier we design, the more flexibility you have on start dates.</p>
<p>If now isn't the right time, no problem. Just reply and tell us when to follow up.</p>${call}
<p>The ${esc(biz.name)} team</p>`),
    },
    {
      key: 'day14',
      delay: 'in 14 days',
      subject: 'Should we keep your project on our list?',
      html: layout(biz, `<p>Hi ${f},</p>
<p>We haven't been able to connect about your ${p}, so this is our last scheduled email.</p>
<p>If you'd still like a free design consultation, reply "yes" or give us a call and we'll pick it right back up.</p>${call}
<p>Thanks,<br>The ${esc(biz.name)} team</p>`),
    },
  ];
}

function internalAlert(lead, biz, mondayItemId) {
  const rows = [
    ['Name', `${lead.firstName} ${lead.lastName}`],
    ['Phone', lead.phone],
    ['Email', lead.email],
    ['ZIP', lead.zip],
    ['Project', lead.projectType],
    ['Timeline', lead.timeline || '-'],
    ['Budget', lead.budget || '-'],
    ['Details', lead.details || '-'],
    ['Campaign', lead.tracking?.utm_campaign || '-'],
    ['monday item', mondayItemId || '-'],
  ];
  return {
    subject: `New lead: ${lead.firstName} ${lead.lastName} (${lead.projectType}, ${lead.zip})`,
    html: layout(biz, `<p><b>New funnel lead. Call within the hour if you can.</b></p>
<table cellpadding="6" style="border-collapse:collapse;font-size:14px">${rows
      .map(([k, v]) => `<tr><td style="color:#777">${esc(k)}</td><td>${esc(v)}</td></tr>`)
      .join('')}</table>`),
  };
}

module.exports = { sequence, internalAlert };
