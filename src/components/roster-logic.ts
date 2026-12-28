// Works out who is working on any day. Used on the server and in the browser, so it has no imports from either side.

/** The first day the roster covers. */
export const ROSTER_START = "2027-01-01";

export const LEAVE_KINDS = [
  { value: "PTO", label: "PTO" },
  { value: "SL", label: "Sick leave" },
  { value: "CO", label: "Comp off" },
] as const;
export type LeaveKind = (typeof LEAVE_KINDS)[number]["value"];
export const kindLabel = (k: string) => LEAVE_KINDS.find((x) => x.value === k)?.label ?? k;

export type DayCode = "work" | "off" | "holiday";
export type Group = { id: string; name: string; sort: number; min_weekday: number; min_weekend: number; min_holiday: number };
export type Pattern = { effective_from: string; group_id: string; shift_start: string; shift_end: string; weekly_off: number[] };
export type Member = { id: string; full_name: string; profile_id: string | null; sort: number; last_day: string | null; patterns: Pattern[] };
export type Leave = {
  id: string; member_id: string; kind: LeaveKind; start_date: string; end_date: string; half_day: boolean; status: "pending" | "approved";
};
export type Roster = {
  groups: Group[];
  members: Member[];
  holidays: Record<string, string>;
  /** Key is `${member_id}|${day}`. */
  changes: Record<string, DayCode>;
  leave: Leave[];
};

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
export const weekday = (day: string) => utc(day).getUTCDay();
export function addDays(day: string, n: number) {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
/** A real calendar date written as YYYY-MM-DD. */
export function isRealDate(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utc(v).getTime()) && utc(v).toISOString().slice(0, 10) === v;
}
/** e.g. "Thu, Jan 14" */
export function shortDay(day: string) {
  return `${WEEKDAYS[weekday(day)]}, ${MONTH_NAMES[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8))}`;
}
export function rangeText(l: { start_date: string; end_date: string; half_day: boolean }) {
  if (l.start_date === l.end_date) return `${shortDay(l.start_date)}${l.half_day ? " (half day)" : ""}`;
  return `${shortDay(l.start_date)} to ${shortDay(l.end_date)}`;
}

/** The date in India, where the shifts are planned. */
export function todayIndia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

const hhmm = (t: string) => t.slice(0, 5);
export const indiaTimes = (p: Pattern) => `${hhmm(p.shift_start)}-${hhmm(p.shift_end)}`;

function toCentral(day: string, time: string) {
  const instant = new Date(`${day}T${hhmm(time)}:00+05:30`);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "America/Chicago", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(instant);
}
/** The same shift in US Central Time on that day. Allows for daylight saving. */
export const centralTimes = (p: Pattern, day: string) => `${toCentral(day, p.shift_start)}-${toCentral(day, p.shift_end)}`;

export function patternOn(m: Member, day: string): Pattern | null {
  if (m.last_day && day > m.last_day) return null;
  let hit: Pattern | null = null;
  for (const p of m.patterns) if (p.effective_from <= day && (!hit || p.effective_from > hit.effective_from)) hit = p;
  return hit;
}

export type DayState = {
  pattern: Pattern;
  /** What the day is before any leave. */
  plan: DayCode;
  /** Working although it would normally be a weekly off or a holiday. */
  extra: boolean;
  /** Leave on a day the person would otherwise work. */
  leave: Leave | null;
  /** 1 working, 0.5 half day, 0 not working. Leave that isn't approved yet still counts as working. */
  working: number;
};

/** Null when the person isn't on the roster that day. */
export function dayState(r: Roster, m: Member, day: string): DayState | null {
  const pattern = patternOn(m, day);
  if (!pattern) return null;
  const usual: DayCode = pattern.weekly_off.includes(weekday(day)) ? "off" : r.holidays[day] ? "holiday" : "work";
  const plan = r.changes[`${m.id}|${day}`] ?? usual;
  if (plan !== "work") return { pattern, plan, extra: false, leave: null, working: 0 };
  const leave = r.leave.find((l) => l.member_id === m.id && l.start_date <= day && l.end_date >= day) ?? null;
  const working = leave?.status === "approved" ? (leave.half_day ? 0.5 : 0) : 1;
  return { pattern, plan, extra: usual !== "work", leave, working };
}

export function minimumFor(r: Roster, g: Group, day: string) {
  if (r.holidays[day]) return g.min_holiday;
  const w = weekday(day);
  return w === 0 || w === 6 ? g.min_weekend : g.min_weekday;
}

export type Cover = { working: number; needed: number; short: boolean };
export function coverOn(r: Roster, g: Group, day: string): Cover {
  let working = 0;
  for (const m of r.members) {
    const s = dayState(r, m, day);
    if (s && s.pattern.group_id === g.id) working += s.working;
  }
  const needed = minimumFor(r, g, day);
  return { working, needed, short: working < needed };
}

/** What a leave request changes: the working days it uses, and the days it leaves a group short. */
export function leaveImpact(r: Roster, m: Member, from: string, to: string, half: boolean, ignoreLeaveId?: string) {
  const others = { ...r, leave: r.leave.filter((l) => l.id !== ignoreLeaveId) };
  let days = 0;
  const short: { day: string; group: string; working: number; needed: number }[] = [];
  for (const day of daysBetween(from, to)) {
    const s = dayState(others, m, day);
    if (!s || s.working === 0) continue;
    const used = half ? Math.min(0.5, s.working) : s.working;
    days += used;
    const g = r.groups.find((x) => x.id === s.pattern.group_id);
    if (!g) continue;
    const c = coverOn(others, g, day);
    if (c.working - used < c.needed) short.push({ day, group: g.name, working: c.working - used, needed: c.needed });
  }
  const group = patternOn(m, from)?.group_id;
  const alsoAway = others.leave.filter((l) => {
    if (l.member_id === m.id || l.start_date > to || l.end_date < from) return false;
    const o = r.members.find((x) => x.id === l.member_id);
    return !!o && patternOn(o, from)?.group_id === group;
  });
  return { days, short, alsoAway };
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export function offText(off: number[]) {
  // Saturday before Sunday, as a weekend is usually said.
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => off.includes(d));
  if (off.includes(0) && off.includes(1) && !off.includes(6)) order.sort((a, b) => a - b);
  return order.length ? order.map((d) => WEEKDAYS[d]).join(", ") : "None";
}
