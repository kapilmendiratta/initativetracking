import Link from "next/link";
import { type Group, type Member, type Roster, type DayState, centralTimes, coverOn, dayState, indiaTimes, kindLabel, shortDay } from "./roster-logic";

type Row = { m: Member; s: DayState };

function awayReason({ s }: Row) {
  if (!s.leave) return "";
  return `${kindLabel(s.leave.kind)}${s.leave.half_day ? ", half day" : ""}${s.leave.status === "pending" ? ", waiting for approval" : ""}`;
}

function People({ title, rows, empty, text }: { title: string; rows: Row[]; empty: string; text: (r: Row) => string }) {
  return (
    <div>
      <h4>{title} ({rows.length})</h4>
      {rows.length === 0 ? <p className="tiny muted">{empty}</p> : (
        <ul>{rows.map((r) => <li key={r.m.id}>{r.m.full_name}<span>{text(r)}</span></li>)}</ul>
      )}
    </div>
  );
}

/** One day in detail: who is working, who is away, and who is off that day and could be asked to cover. */
export function RosterDay({ roster, groups, day, closeHref }: { roster: Roster; groups: Group[]; day: string; closeHref: string }) {
  const rows: Row[] = roster.members.flatMap((m) => {
    const s = dayState(roster, m, day);
    return s ? [{ m, s }] : [];
  });
  return (
    <section className="card no-print" aria-label={`Details for ${shortDay(day)}`}>
      <div className="spread" style={{ alignItems: "center" }}>
        <h2>{shortDay(day)}{roster.holidays[day] ? `, ${roster.holidays[day]}` : ""}</h2>
        <Link className="btn2" href={closeHref}>Close day</Link>
      </div>
      {groups.map((g) => {
        const own = rows.filter((r) => r.s.pattern.group_id === g.id);
        if (!own.length) return null;
        const c = coverOn(roster, g, day);
        return (
          <div className="rs-day" key={g.id}>
            <div className="row-c">
              <h3>{g.name}</h3>
              <span className={`chip ${c.short ? "rs-chip-short" : "ok"}`}>
                {c.short ? `Needs cover: ${c.working} working, ${c.needed} needed` : `Covered: ${c.working} working, ${c.needed} needed`}
              </span>
            </div>
            <div className="rs-day-cols">
              <People title="Working" rows={own.filter((r) => r.s.working > 0)} empty="Nobody"
                text={(r) => `${indiaTimes(r.s.pattern)} IST, ${centralTimes(r.s.pattern, day)} CT${r.s.leave ? ` (${awayReason(r)})` : ""}`} />
              <People title="On leave" rows={own.filter((r) => r.s.working === 0 && r.s.leave)} empty="Nobody" text={awayReason} />
              <People title="Off, could be asked to cover" rows={own.filter((r) => r.s.plan !== "work")} empty="Nobody is off"
                text={(r) => (r.s.plan === "off" ? "Weekly off" : "Holiday")} />
            </div>
          </div>
        );
      })}
    </section>
  );
}
