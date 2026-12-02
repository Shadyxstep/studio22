-- Studio 22 enquiry system (PLAN §4). Run once in the Neon console at launch (PLAN §11 step 4).
-- gen_random_uuid() is built into Postgres 13+, which Neon runs.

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
  status        text not null default 'open' -- 'open' | 'booked' | 'not-interested' | 'paused' | 'unsubscribed'
                check (status in ('open', 'booked', 'not-interested', 'paused', 'unsubscribed')),
  auto_reply_at timestamptz,                 -- when the instant reply was sent (response-time metric)
  followup1_at  timestamptz,
  followup2_at  timestamptz,
  closed_at     timestamptz,
  ip_hash       text                         -- sha256(ip + daily salt) for rate limiting; never the raw IP
);
create index on enquiries (status, created_at);
create index on enquiries (ip_hash, created_at);

create table enquiry_events (
  id         bigserial primary key,
  enquiry_id uuid references enquiries(id) on delete cascade,
  at         timestamptz not null default now(),
  type       text not null,
  detail     jsonb
);
create index on enquiry_events (enquiry_id);

-- Once-only guard for the daily digest and weekly report (key e.g. 'digest:2026-12-02'),
-- so a re-run cron never sends either twice.
create table enquiry_jobs (
  key text primary key,
  at  timestamptz not null default now()
);
