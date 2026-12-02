/*
 * Europe/Dublin wall-clock helpers (PLAN §3: all scheduling in Dublin time).
 * Built on Intl so summer time (IST, UTC+1) and winter time (GMT) are both
 * handled by the platform's time-zone data, not by hand.
 */
const TZ = "Europe/Dublin";

const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type DublinParts = {
  /** YYYY-MM-DD */
  date: string;
  hour: number;
  minute: number;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
};

export function dublinParts(at: Date): DublinParts {
  const p = Object.fromEntries(fmt.formatToParts(at).map((x) => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    hour: Number(p.hour),
    minute: Number(p.minute),
    weekday: WEEKDAYS.indexOf(p.weekday),
  };
}

export function dublinDate(at: Date): string {
  return dublinParts(at).date;
}

/** Minutes since Dublin midnight. */
export function dublinMinutes(at: Date): number {
  const { hour, minute } = dublinParts(at);
  return hour * 60 + minute;
}

/** The instant Dublin's day `date` (YYYY-MM-DD) begins. */
export function dublinMidnight(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d);
  // Dublin is UTC+0 or UTC+1, and midnight never falls in a clock change.
  for (const offsetHours of [0, 1]) {
    const at = new Date(utcMidnight - offsetHours * 3_600_000);
    const p = dublinParts(at);
    if (p.date === date && p.hour === 0 && p.minute === 0) return at;
  }
  throw new Error(`Could not resolve Dublin midnight for ${date}`);
}

/** YYYY-MM-DD shifted by whole calendar days. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
