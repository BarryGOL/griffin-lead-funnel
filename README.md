# Griffin Outdoor Living lead funnel (prototype)

Replaces the ClickFunnels funnel for Facebook/Instagram ads:

1. **Landing page** (`public/index.html`) with the lead form. Captures UTMs and `fbclid` from the ad click.
2. **Form handler** (`api/lead.js`) that:
   - creates a lead on monday **CRM > Leads** (board `8231609872`, group "New Leads") with Status New Lead, Lead Source Facebook/Instagram, Project Type, email, phone, ZIP, Lead Received time, Lead Quality Pending and the UTM columns;
   - posts timeline, budget, notes and fbclid as an update on that lead (no columns or labels are added);
   - sends a team alert email and the customer email sequence through Resend.
3. **Thank-you page** (`public/thank-you.html`) that fires the Meta Pixel `Lead` event.

## Email sequence (lib/emails.js)
| Step | When | Subject |
|---|---|---|
| confirm | right away | Got it, {first}! Here's what happens next |
| day1 | +1 day | How to get the most out of your free consultation |
| day3 | +3 days | Wood vs. composite: what actually matters |
| day7 | +7 days | Still planning your {project}? |
| day14 | +14 days | Should we keep your project on our list? |
| internal | right away | New lead: {name} ({project}, {zip}) to INTERNAL_NOTIFY_TO |

Follow-ups are scheduled with Resend's `scheduled_at`, so there's no cron or database. Scheduled emails can be cancelled in the Resend dashboard if a lead books.

## Safety switches
(Test mode since Dec 17 2026: DRY_RUN=false with TEST_EMAIL_OVERRIDE set in Vercel, so every customer email goes to the owner.)

- `DRY_RUN=true` (the default): nothing is written to monday and no email is sent; everything is logged.
- `TEST_EMAIL_OVERRIDE=you@...`: with real keys, every customer email goes to you instead of the lead.
- Hidden honeypot field drops bot submissions.

## Run locally
```
node server.js          # http://localhost:3000, dry run
npm test                # 7 tests, mocks monday + Resend
```

## Deploy (Vercel suggested)
Import the folder as a Vercel project (no framework). `public/` is served as the site and `api/lead.js` becomes `/api/lead`. Set the variables from `.env.example` in Vercel's settings. Works the same on Netlify Functions or any Node host with small changes.

## Before go-live
- Replace the placeholder reviews. Meta Pixel 1753182275764540: PageView on both pages, Lead (eventID = submissionId) on thank-you after a real submit.
- Verify the sending domain in Resend; set `EMAIL_FROM`, `RESEND_API_KEY`, `INTERNAL_NOTIFY_TO`.
- Create a monday API token and set `MONDAY_API_TOKEN`.
- Test with `DRY_RUN=false` + `TEST_EMAIL_OVERRIDE`, then remove the override.
