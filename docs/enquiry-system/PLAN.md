# Studio 22 Enquiry System: technical plan (Milestone 5)

Status: approved by Leo (AEGIS Software Studio), 24 Nov 2026. Owner: Studio 22 (pilot, included in the existing retainer).
This document is the source of truth for Milestone 5. It amends SPEC.md as stated in §2 below.

## 1. Goal

Every website enquiry gets a useful reply within one minute, day or night, and nobody who enquires is forgotten.

Today the site's only enquiry paths are `mailto:` links (sign-up flow fallback, Visit section, contact page), WhatsApp, phone and the
exercise.com purchase/assessment links. A visitor without a configured mail app is lost silently, nothing is recorded, and every reply
is manual. Milestone 5 replaces the `mailto:` paths with a real form backed by a small serverless system.

### Success metrics (the case study)

| Metric | Baseline (measure before launch) | Target after 30 days |
| --- | --- | --- |
| Time to first reply to a website enquiry | not measured (dropped by Leo, 2 Dec 2026) | under 1 minute (auto) |
| Enquiries recorded | 0 (mailto leaves no record) | 100% of form submissions |
| Enquiries followed up if quiet | 0 | 100% (day 2 and day 5) |
| Trials or packages booked from enquiries | unknown | counted via owner's one-click "Booked" link |

## 2. SPEC amendments (owner-directed, 24 Nov 2026)

These override SPEC.md for Milestone 5 tasks only. Everything else in SPEC.md still applies.

1. **§2 / ROADMAP "out of scope": form backends and email services are now in scope** for the enquiry system only. Still out of scope:
   admin UI, auth/accounts, CMS, class scheduling, real Stripe payments.
2. **§3 approved dependencies: add `@neondatabase/serverless`.** Email is sent with `fetch` to the provider's HTTP API, so no email SDK is
   added. Any other new dependency still requires a `DECISION NEEDED` stop.
3. **§3 network rule:** production code paths in `src/lib/enquiry/**` and `src/app/api/enquiry/**`, `src/app/api/cron/**` may call
   (a) the database and (b) the email provider API. **Tests still make zero network calls**: every external dependency sits behind an
   interface with an in-memory fake used in tests.
4. **Cut-over, no feature flag (Leo, 2 Dec 2026, replaces the original `STUDIO22_ENQUIRIES` switch).** The form replaces the `mailto:`
   entry points outright; there is no flag and no mailto mode. The site still builds and renders with an empty .env (SPEC §5): the
   routes answer 501 `not-configured` until every required variable is present, and the form's error state then shows the email
   address and WhatsApp link. Milestone 5 lives on branch `feature/enquiry-system`; merging it to `main` IS the launch (T5.9), so it
   merges only after the env vars are set in Vercel.
5. **§9 sign-up flow:** step 3's mailto branch becomes the enquiry form posting to `/api/enquiry`. The `purchaseUrl` branch
   (exercise.com) is unchanged.
6. **§7 copy:** reply, follow-up and alert copy is new. Claude Code writes drafts into `content/enquiry.json`, marks every string
   `"draft": true` in a `_meta` block, and logs it under "Decisions made". The owner signs it off before launch (T5.9). Components still
   contain zero copy.

## 3. Architecture

```
Visitor ─▶ EnquiryForm (client) ─POST─▶ /api/enquiry ─▶ validate (zod) ─▶ spam checks ─▶ LeadStore.insert
                                                     │                                 │
                                                     │                                 ├─▶ Mailer.send(instant reply → visitor)
                                                     │                                 └─▶ Mailer.send(alert → owner, with signed action links)
                                                     ▼
                                              { ok: true } envelope → form shows success state

Vercel Cron (every 15 min) ─▶ /api/cron/enquiries ─▶ dueActions(lead, now) for open leads
                                                     ├─▶ follow-up day 2 / day 5 (9:00–19:00 Europe/Dublin only)
                                                     ├─▶ owner daily digest (08:30 Europe/Dublin)
                                                     ├─▶ weekly report to owner + Leo (Mon 08:30)
                                                     └─▶ retention purge (leads older than 12 months)

Owner clicks signed link in alert/digest ─▶ /api/enquiry/action?t=<token> ─▶ mark booked | not interested | pause | (visitor) unsubscribe
```

- Runtime: Next.js 15 route handlers on Vercel (existing project `studio22`), Node runtime (not edge) for the DB driver.
- Database: Neon Postgres, provisioned through the Vercel Marketplace (free tier is enough). One table plus an events table.
- Email: provider behind a `Mailer` interface. Default implementation `ResendMailer` (HTTP API via fetch, from
  `admin@studio-22.ie` once the domain is verified, `reply_to` = owner inbox so replies land where the owner already works).
  If the owner's mail host makes a different sender better (e.g. Google Workspace → Gmail API send-as), add a second implementation
  behind the same interface in Phase 2 without touching callers.
- Time zone: all scheduling in `Europe/Dublin`.

## 4. Data model (`docs/enquiry-system/schema.sql`, applied manually at launch)

```sql
create table enquiries (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  source        text not null,               -- 'signup-flow' | 'visit' | 'contact' | 'get-started'
  interest      text not null,               -- 'gym-trial' | 'reformer-intro' | 'golf' | 'membership' | 'other'
  package_id    text,                        -- id from content/packages.json when chosen
  name          text not null,
  email         text not null,
  phone         text,
  message       text,
  status        text not null default 'open',-- 'open' | 'booked' | 'not-interested' | 'paused' | 'unsubscribed'
  auto_reply_at timestamptz,                 -- when the instant reply was sent (response-time metric)
  followup1_at  timestamptz,
  followup2_at  timestamptz,
  closed_at     timestamptz,
  ip_hash       text                         -- sha256(ip + daily salt) for rate limiting; never the raw IP
);
create index on enquiries (status, created_at);
create table enquiry_events (
  id bigserial primary key, enquiry_id uuid references enquiries(id) on delete cascade,
  at timestamptz not null default now(), type text not null, detail jsonb
);
-- once-only guard for the daily digest and weekly report (key e.g. 'digest:2026-12-02'), so a re-run cron never sends twice
create table enquiry_jobs (key text primary key, at timestamptz not null default now());
```

## 5. Modules (all new code under `src/lib/enquiry/`)

| File | Responsibility | Tested with |
| --- | --- | --- |
| `schema.ts` | zod: `EnquiryInput` (name 1-80, email, phone optional, interest enum, packageId must exist in catalog, message ≤ 1000, honeypot `company` must be empty, `t` = form render timestamp), `EnquiryContent` for `content/enquiry.json` | unit |
| `config.ts` | reads env; `getEnquiryConfig()` returns the config only when every required var is present, else throws `NotConfiguredError` | unit |
| `store.ts` | `LeadStore` interface + `MemoryLeadStore` (tests) + `PostgresLeadStore` (Neon) | unit (memory only) |
| `mailer.ts` | `Mailer` interface + `FakeMailer` (records sends) + `ResendMailer` | unit (fake only) |
| `templates.ts` | pure: picks template by `interest`, fills `{firstName}`, package name/price (via `formatPrice`), links from `site.json`/catalog; returns `{subject, text, html}` | unit, snapshot-free assertions |
| `tokens.ts` | HMAC-SHA256 signed action tokens `{id, action, exp}` with `ENQUIRY_SIGNING_SECRET`; 30-day expiry | unit |
| `schedule.ts` | pure `dueActions(lead, now)` → list of `followup1` / `followup2` / none; business-hours window; never acts on closed leads | unit (table-driven, DST edge cases) |
| `spam.ts` | honeypot, min fill time 3s, max 5 submissions per ip_hash per hour | unit |
| `service.ts` | `submitEnquiry(input, deps)` orchestrates store + mailer; reply failure is logged as an event but the lead is still saved and the owner still alerted | unit with fakes |

Routes:

| Route | Method | Behaviour |
| --- | --- | --- |
| `/api/enquiry` | POST | 501 `{ok:false,error:'not-configured'}` when disabled; 400 on zod failure; 429 on rate limit; 200 `{ok:true}` on success (also 200 for honeypot hits, silently dropped) |
| `/api/enquiry/action` | GET, POST | GET verifies the token and renders a confirm page with one button; POST applies the status change and renders the result. Two steps because mail scanners (Outlook Safe Links, Gmail) prefetch GET links and would otherwise mark leads booked or unsubscribed by themselves. POST also serves RFC 8058 one-click unsubscribe (`List-Unsubscribe-Post`). |
| `/api/cron/enquiries` | GET | requires `Authorization: Bearer ${CRON_SECRET}`; runs follow-ups, digest, weekly report, purge; idempotent (re-running sends nothing twice) |

`vercel.json` crons: `/api/cron/enquiries` every 15 minutes (`*/15 * * * *`). The handler decides what is due.

## 6. Front end

- `src/components/sections/EnquiryForm.tsx` (client): fields name, email, phone (optional), interest (pre-set from the chosen
  package or the button that opened it), message (optional), hidden honeypot + render timestamp. States: idle, submitting, success,
  error (error state offers the mailto + WhatsApp links as fallback). All labels and messages from `content/enquiry.json`.
- Wire it in where `mailto:` is used today, replacing the link (no flag, see §2.4):
  1. `SignUpFlow` mailto branch (packages without `purchaseUrl`),
  2. `(home)/_components/Visit.tsx` email button → opens the form (dialog or inline expand),
  3. `/contact` contact panel email link.
- Fire the existing analytics/GTM event (`_lib/track.ts`) `enquiry_submitted` with `interest` and `source` (no personal data).
- Accessibility: labelled inputs, error text linked with `aria-describedby`, focus moves to the success message.

## 7. Email content (`content/enquiry.json`, drafts for owner sign-off)

- **Instant reply** per interest. Each one: thanks by first name; the 2-3 most relevant options with prices from `packages.json`
  (gym-trial → Strength Membership Trial €120 + Unlimited Gym; reformer-intro → Reformer Intro 5-session pack €120 + Pilates Membership;
  golf → Trackman packages; membership → Complete Studio Package); the direct exercise.com purchase link; the discovery-call booking
  link from `site.json`; the WhatsApp link; "just reply to this email" line. Plain, warm, under 150 words, no em dashes.
- **"Something else" is not a sales lead** (owner-directed, 2 Dec 2026): suppliers, job seekers and existing members pick it, so its
  instant reply is a plain acknowledgement (greeting, "one of the team will reply personally", sign-off, footer) with no packages or
  booking links, and it never gets follow-ups. The owner alert and digest are unchanged. Because of this the form has no default
  interest: the visitor must choose one (`form.interestPlaceholder`, `form.errors.interest`).
- **Follow-up 1** (day 2, if still open): short, one question ("did you get a chance to look at the trial?"), same thread subject.
- **Follow-up 2** (day 5, if still open): last note, offers a call, says this is the final email.
- Every visitor email ends with a one-click unsubscribe link (signed token) and the studio address.
- **Owner alert** (instant): who, what they asked, phone/email, the reply that went out, three buttons: Booked / Not interested / Pause.
- **Daily digest** (08:30): new enquiries yesterday, open leads, who got follow-ups, any that need a call.
- **Weekly report** (Mon 08:30, to owner and Leo): enquiries, median auto-reply time, bookings marked, by interest and source.

## 8. Environment variables (add to `.env.example` in the task that introduces each)

```
DATABASE_URL=                     # Neon (Vercel Marketplace sets it)
RESEND_API_KEY=                   # HUMAN TODO at launch
ENQUIRY_FROM="Studio 22 <admin@studio-22.ie>"
ENQUIRY_REPLY_TO=admin@studio-22.ie
ENQUIRY_OWNER_ALERT_TO=           # owner's inbox (HUMAN TODO)
ENQUIRY_REPORT_CC=leo@aegis-software.studio
ENQUIRY_SIGNING_SECRET=           # 32+ random bytes
CRON_SECRET=                      # Vercel sets/uses this for cron auth
```

## 9. Privacy and compliance

- Lawful basis: the visitor asked to be contacted about their enquiry. Follow-ups are limited to that enquiry (max 2), each carries an
  unsubscribe link, and an unsubscribe closes the lead immediately.
- A one-line notice under the submit button links to the privacy page (owner to confirm wording; HUMAN TODO if no privacy page exists).
- Data minimisation: no raw IPs stored; leads purged after 12 months; no personal data sent to analytics.
- Not legal advice: owner to confirm the privacy wording.

## 10. Milestone 5 tasks (mirrored in ROADMAP.md)

Each task follows the CLAUDE.md loop. Gates: `pnpm typecheck && pnpm lint && pnpm test`, plus `pnpm build` at the milestone end.

- **T5.1 Enquiry content + schemas.** `content/enquiry.json` (draft copy, `_meta.draft: true`), zod `EnquiryContent` + `EnquiryInput`
  in `src/lib/content/schema.ts` / `src/lib/enquiry/schema.ts`, loader. *Accept:* content parses; invalid input cases rejected with
  useful messages (empty name, bad email, unknown packageId, filled honeypot, message over 1000 chars).
- **T5.2 Config, tokens, spam.** `config.ts`, `tokens.ts`, `spam.ts`, `.env.example` updated. *Accept:* not configured unless all
  vars are present; tokens round-trip, reject tampering and expiry; rate limit and fill-time rules unit-tested.
- **T5.3 Store + mailer interfaces.** `store.ts` (memory + Postgres), `mailer.ts` (fake + Resend), `docs/enquiry-system/schema.sql`,
  `@neondatabase/serverless` added. *Accept:* service-level tests run entirely on fakes; Postgres/Resend classes compile and are covered by
  type tests only (no network in tests).
- **T5.4 Templates + submit service + POST /api/enquiry.** *Accept:* per-interest template picks the right packages/links and prices to
  the cent; route returns 501/400/429/200 envelopes as specified; a mailer failure still stores the lead and alerts the owner.
- **T5.5 Action links.** `/api/enquiry/action`. *Accept:* booked / not-interested / pause / unsubscribe each set status + closed_at and
  log an event; bad or expired token shows the error page; idempotent on repeat clicks.
- **T5.6 EnquiryForm + wiring.** *Accept:* the three mailto entry points render the form instead (no mailto link left on them);
  states tested with mocked fetch, including the 501 not-configured error state; zero copy in components.
- **T5.7 Follow-ups, digest, weekly report, purge + cron route + vercel.json.** *Accept:* `dueActions` table tests (day 2/day 5, business
  hours, weekends allowed, closed leads skipped, DST change in late March and late October); cron route rejects missing/wrong secret;
  running the cron twice sends nothing twice.
- **T5.8 Metrics + baseline doc.** Weekly report numbers computed by a pure function; `docs/enquiry-system/BASELINE.md` template for the
  pre-launch speed test. *Accept:* median response time and counts unit-tested on fixtures.
- **T5.9 Launch (human-led, agent assists).** Checklist in §11. Agent stops here.

## 11. Launch checklist (Leo + owner)

1. Confirm which branch is production (repo has `main`, `v3-live`, `feature/v2-platform`); build Milestone 5 on that branch.
2. ~~Baseline speed test~~ dropped by Leo (2 Dec 2026): the launch test is of the new system's functionality, not the old reply time.
3. Owner signs off every string in `content/enquiry.json`; flip `_meta.draft` to false.
4. Vercel → Storage → add Neon Postgres to project `studio22`; run `docs/enquiry-system/schema.sql` in the Neon console.
5. Resend: add domain `studio-22.ie`, add its DNS records (DKIM CNAME/TXT, return-path MX/SPF). **Merge** SPF with the existing mail
   host's include rather than replacing it, or the owner's normal email will break.
6. Set env vars in Vercel (Production + Preview).
7. Preview smoke test on the `feature/enquiry-system` preview deployment: submit each interest with a test address; check instant reply,
   owner alert, action links, unsubscribe; trigger the cron route manually with the secret.
8. Merge to `main` (this is the cut-over), submit one real test, then measure for 30 days → case study.

## 12. Phase 2 (after the admin@studio-22.ie login arrives; not in Milestone 5)

- Inbox watcher for enquiries that arrive by plain email (not the form): Gmail API watch or IMAP poll, depending on the host. Creates a
  lead, sends the instant reply, alerts the owner.
- Detect the owner's own reply in the thread → close the lead's follow-ups and record the human response time.
- Optional: send as the owner's real mailbox instead of Resend (second `Mailer` implementation).

## 13. Phase 3 (later)

WhatsApp Business and Instagram DM auto-replies via Meta's Cloud API (needs a Meta Business account and app review).
