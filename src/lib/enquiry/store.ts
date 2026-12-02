import { randomUUID } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { EnquirySource, Interest } from "@/lib/content/schema";

/*
 * Lead storage (PLAN §4, §5). Callers depend on the LeadStore interface;
 * tests use MemoryLeadStore, production uses PostgresLeadStore (Neon over
 * HTTP). Table shape: docs/enquiry-system/schema.sql.
 */
export const LEAD_STATUSES = ["open", "booked", "not-interested", "paused", "unsubscribed"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type FollowupStep = 1 | 2;

export type Lead = {
  id: string;
  createdAt: Date;
  source: EnquirySource;
  interest: Interest;
  packageId: string | null;
  name: string;
  email: string;
  phone: string | null;
  message: string | null;
  status: LeadStatus;
  autoReplyAt: Date | null;
  followup1At: Date | null;
  followup2At: Date | null;
  closedAt: Date | null;
  ipHash: string | null;
};

export type NewLead = Pick<
  Lead,
  "createdAt" | "source" | "interest" | "packageId" | "name" | "email" | "phone" | "message" | "ipHash"
>;

export interface LeadStore {
  insert(lead: NewLead): Promise<Lead>;
  get(id: string): Promise<Lead | null>;
  /** Submissions from this IP hash at or after `since` (rate limit). */
  countByIpHashSince(ipHash: string, since: Date): Promise<number>;
  markAutoReplied(id: string, at: Date): Promise<void>;
  /**
   * Atomically stamps followup<step>_at if it is still empty and the lead is
   * open. True means this caller won and must send; false means skip. This is
   * what makes a re-run cron send nothing twice.
   */
  claimFollowup(id: string, step: FollowupStep, at: Date): Promise<boolean>;
  /** Sets status and closed_at (closed_at = null when reopening to "open"). */
  setStatus(id: string, status: LeadStatus, at: Date): Promise<void>;
  listOpen(): Promise<Lead[]>;
  listCreatedSince(since: Date): Promise<Lead[]>;
  addEvent(enquiryId: string, type: string, detail?: Record<string, unknown>): Promise<void>;
  /** Once-only guard for digest/report runs: true the first time a key is claimed. */
  claimJob(key: string, at: Date): Promise<boolean>;
  /** Deletes leads (and their events) created before `cutoff`; returns how many. */
  purgeCreatedBefore(cutoff: Date): Promise<number>;
}

export type LeadEvent = { enquiryId: string; type: string; detail?: Record<string, unknown> };

/** In-memory store for tests and local reasoning. */
export class MemoryLeadStore implements LeadStore {
  leads: Lead[] = [];
  events: LeadEvent[] = [];
  jobs = new Map<string, Date>();

  async insert(lead: NewLead): Promise<Lead> {
    const row: Lead = {
      ...lead,
      id: randomUUID(),
      status: "open",
      autoReplyAt: null,
      followup1At: null,
      followup2At: null,
      closedAt: null,
    };
    this.leads.push(row);
    return { ...row };
  }

  async get(id: string) {
    const lead = this.leads.find((l) => l.id === id);
    return lead ? { ...lead } : null;
  }

  async countByIpHashSince(ipHash: string, since: Date) {
    return this.leads.filter((l) => l.ipHash === ipHash && l.createdAt >= since).length;
  }

  async markAutoReplied(id: string, at: Date) {
    const lead = this.leads.find((l) => l.id === id);
    if (lead) lead.autoReplyAt = at;
  }

  async claimFollowup(id: string, step: FollowupStep, at: Date) {
    const lead = this.leads.find((l) => l.id === id);
    const key = step === 1 ? "followup1At" : "followup2At";
    if (!lead || lead.status !== "open" || lead[key] !== null) return false;
    lead[key] = at;
    return true;
  }

  async setStatus(id: string, status: LeadStatus, at: Date) {
    const lead = this.leads.find((l) => l.id === id);
    if (!lead) return;
    lead.status = status;
    lead.closedAt = status === "open" ? null : at;
  }

  async listOpen() {
    return this.leads.filter((l) => l.status === "open").map((l) => ({ ...l }));
  }

  async listCreatedSince(since: Date) {
    return this.leads.filter((l) => l.createdAt >= since).map((l) => ({ ...l }));
  }

  async addEvent(enquiryId: string, type: string, detail?: Record<string, unknown>) {
    this.events.push({ enquiryId, type, detail });
  }

  async claimJob(key: string, at: Date) {
    if (this.jobs.has(key)) return false;
    this.jobs.set(key, at);
    return true;
  }

  async purgeCreatedBefore(cutoff: Date) {
    const keep = this.leads.filter((l) => l.createdAt >= cutoff);
    const removed = new Set(this.leads.filter((l) => l.createdAt < cutoff).map((l) => l.id));
    this.leads = keep;
    this.events = this.events.filter((e) => !removed.has(e.enquiryId));
    return removed.size;
  }
}

type Row = Record<string, unknown>;

const date = (v: unknown): Date | null => (v === null || v === undefined ? null : new Date(v as string));
const text = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));

function toLead(r: Row): Lead {
  return {
    id: String(r.id),
    createdAt: new Date(r.created_at as string),
    source: r.source as EnquirySource,
    interest: r.interest as Interest,
    packageId: text(r.package_id),
    name: String(r.name),
    email: String(r.email),
    phone: text(r.phone),
    message: text(r.message),
    status: r.status as LeadStatus,
    autoReplyAt: date(r.auto_reply_at),
    followup1At: date(r.followup1_at),
    followup2At: date(r.followup2_at),
    closedAt: date(r.closed_at),
    ipHash: text(r.ip_hash),
  };
}

/** Neon Postgres over HTTP. Only constructed from route handlers (Node runtime). */
export class PostgresLeadStore implements LeadStore {
  private sql: NeonQueryFunction<false, false>;

  constructor(databaseUrl: string) {
    this.sql = neon(databaseUrl);
  }

  async insert(l: NewLead) {
    const rows = await this.sql`
      insert into enquiries (created_at, source, interest, package_id, name, email, phone, message, ip_hash)
      values (${l.createdAt}, ${l.source}, ${l.interest}, ${l.packageId}, ${l.name}, ${l.email},
              ${l.phone}, ${l.message}, ${l.ipHash})
      returning *`;
    return toLead(rows[0]);
  }

  async get(id: string) {
    const rows = await this.sql`select * from enquiries where id = ${id}`;
    return rows[0] ? toLead(rows[0]) : null;
  }

  async countByIpHashSince(ipHash: string, since: Date) {
    const rows = await this.sql`
      select count(*)::int as n from enquiries where ip_hash = ${ipHash} and created_at >= ${since}`;
    return Number(rows[0].n);
  }

  async markAutoReplied(id: string, at: Date) {
    await this.sql`update enquiries set auto_reply_at = ${at} where id = ${id}`;
  }

  async claimFollowup(id: string, step: FollowupStep, at: Date) {
    const rows =
      step === 1
        ? await this.sql`
            update enquiries set followup1_at = ${at}
            where id = ${id} and followup1_at is null and status = 'open' returning id`
        : await this.sql`
            update enquiries set followup2_at = ${at}
            where id = ${id} and followup2_at is null and status = 'open' returning id`;
    return rows.length === 1;
  }

  async setStatus(id: string, status: LeadStatus, at: Date) {
    const closedAt = status === "open" ? null : at;
    await this.sql`update enquiries set status = ${status}, closed_at = ${closedAt} where id = ${id}`;
  }

  async listOpen() {
    const rows = await this.sql`select * from enquiries where status = 'open' order by created_at`;
    return rows.map(toLead);
  }

  async listCreatedSince(since: Date) {
    const rows = await this.sql`select * from enquiries where created_at >= ${since} order by created_at`;
    return rows.map(toLead);
  }

  async addEvent(enquiryId: string, type: string, detail?: Record<string, unknown>) {
    await this.sql`
      insert into enquiry_events (enquiry_id, type, detail)
      values (${enquiryId}, ${type}, ${detail ? JSON.stringify(detail) : null}::jsonb)`;
  }

  async claimJob(key: string, at: Date) {
    const rows = await this.sql`
      insert into enquiry_jobs (key, at) values (${key}, ${at}) on conflict (key) do nothing returning key`;
    return rows.length === 1;
  }

  async purgeCreatedBefore(cutoff: Date) {
    const rows = await this.sql`delete from enquiries where created_at < ${cutoff} returning id`;
    return rows.length;
  }
}
