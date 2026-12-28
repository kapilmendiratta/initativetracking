import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Flash } from "@/components/Flash";
import { requireRole } from "@/lib/auth";
import { MONTHS_LONG } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { RosterDay } from "./RosterDay";
import { RosterGrid } from "./RosterGrid";
import { RosterLeave } from "./RosterLeave";
import { RosterSetup } from "./RosterSetup";
import { loadRoster, type LoadProblem } from "./roster-data";
import { ROSTER_START, addDays, centralTimes, coverOn, dayState, indiaTimes, isRealDate, offText, patternOn, shortDay, todayIndia } from "./roster-logic";
import "./roster.css";

const FIRST_MONTH = ROSTER_START.slice(0, 7);
const addMonths = (ym: string, n: number) => {
  const i = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1 + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
};
const monthName = (ym: string) => `${MONTHS_LONG[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;

function Problem({ error }: { error: LoadProblem }) {
  // The tables or the functions don't exist yet.
  const missing = ["PGRST205", "PGRST202", "PGRST200", "42P01"].includes(error.code ?? "");
  return (
    <div role="alert" className="flash err">
      {missing
        ? "This page needs a database update first. In Supabase, open SQL Editor and run 0004_roster.sql."
        : `The roster couldn't be loaded: ${error.message}`}
    </div>
  );
}

export default async function RosterPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole();
  const sp = await searchParams;
  const manages = me.role !== "member";
  const tab = sp.tab === "leave" || (sp.tab === "setup" && manages) ? sp.tab : "roster";
  const today = todayIndia();

  let waiting = 0;
  if (manages) {
    const supabase = await createClient();
    const { count } = await supabase.from("leave_requests").select("*", { count: "exact", head: true }).eq("status", "pending");
    waiting = count ?? 0;
  }
  const tabs = [
    { key: "roster", label: "Roster", href: "/roster" },
    { key: "leave", label: manages && waiting ? `Leave (${waiting} waiting)` : "Leave", href: "/roster?tab=leave" },
    ...(manages ? [{ key: "setup", label: "People & setup", href: "/roster?tab=setup" }] : []),
  ];

  return (
    <AppShell me={me} active="/roster">
      <div>
        <h1>Roster &amp; leave</h1>
        <p className="muted no-print" style={{ marginTop: 6 }}>Who is working, who is away, and where a day needs cover.</p>
      </div>
      <Flash sp={sp} />
      <nav className="tabs" aria-label="Roster sections">
        {tabs.map((t) => <Link key={t.key} href={t.href} aria-current={tab === t.key ? "page" : undefined}>{t.label}</Link>)}
      </nav>
      {tab === "leave" ? <RosterLeave me={me} problem={Problem} /> : null}
      {tab === "setup" ? <RosterSetup problem={Problem} /> : null}
      {tab === "roster" ? <Month sp={sp} today={today} myProfile={me.id} manages={manages} /> : null}
    </AppShell>
  );
}

async function Month({ sp, today, myProfile, manages }: { sp: Record<string, string | undefined>; today: string; myProfile: string; manages: boolean }) {
  const thisMonth = today.slice(0, 7) < FIRST_MONTH ? FIRST_MONTH : today.slice(0, 7);
  const pickedDay = sp.day && isRealDate(sp.day) && sp.day >= ROSTER_START ? sp.day : null;
  const asked = pickedDay ? pickedDay.slice(0, 7) : sp.month && /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.month) ? sp.month : thisMonth;
  const month = asked < FIRST_MONTH ? FIRST_MONTH : asked;
  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  const days = Array.from({ length: Number(last.slice(8)) }, (_, i) => addDays(first, i));

  const { roster, error } = await loadRoster(first, last);
  if (error) return <Problem error={error} />;

  const onRoster = roster.members.filter((m) => patternOn(m, first) || patternOn(m, last) || days.some((d) => patternOn(m, d)));
  const group = roster.groups.find((g) => g.id === sp.g);
  const groups = group ? [group] : roster.groups;
  const href = (o: { month?: string; g?: string | null; day?: string }) => {
    const q = new URLSearchParams();
    if (o.day) q.set("day", o.day); else q.set("month", o.month ?? month);
    const g = o.g === undefined ? group?.id : o.g;
    if (g) q.set("g", g);
    return `/roster?${q}`;
  };

  const short = groups
    .map((g) => ({ g, days: days.map((d) => ({ d, c: coverOn(roster, g, d) })).filter((x) => x.c.short) }))
    .filter((x) => x.days.length && onRoster.some((m) => days.some((d) => patternOn(m, d)?.group_id === x.g.id)));

  const mine = roster.members.find((m) => m.profile_id === myProfile);
  const myPattern = mine ? patternOn(mine, today > first && today <= last ? today : first) : null;
  const myLeave = mine ? days.reduce((n, d) => {
    const s = dayState(roster, mine, d);
    return n + (s?.leave?.status === "approved" ? 1 - s.working : 0);
  }, 0) : 0;

  return (
    <>
      <div className="spread rs-bar">
        <div className="row-c">
          {month > FIRST_MONTH
            ? <Link className="rs-arrow no-print" href={href({ month: addMonths(month, -1) })} aria-label={`Previous month, ${monthName(addMonths(month, -1))}`}>‹</Link>
            : <span className="rs-arrow off no-print" aria-hidden="true">‹</span>}
          <h2 className="rs-month">{monthName(month)}</h2>
          <Link className="rs-arrow no-print" href={href({ month: addMonths(month, 1) })} aria-label={`Next month, ${monthName(addMonths(month, 1))}`}>›</Link>
          {month !== thisMonth ? <Link className="small no-print" href={href({ month: thisMonth })}>Go to {monthName(thisMonth)}</Link> : null}
        </div>
        <div className="rs-filters no-print" role="group" aria-label="Show group">
          <Link href={href({ g: null })} aria-current={group ? undefined : "true"}>Everyone</Link>
          {roster.groups.map((g) => <Link key={g.id} href={href({ g: g.id })} aria-current={group?.id === g.id ? "true" : undefined}>{g.name}</Link>)}
        </div>
      </div>

      {mine && myPattern ? (
        <p className="rs-mine no-print">
          <span><strong>Your shift</strong> {indiaTimes(myPattern)} IST ({centralTimes(myPattern, first)} CT)</span>
          <span><strong>Weekly off</strong> {offText(myPattern.weekly_off)}</span>
          <span><strong>Leave this month</strong> {myLeave === 0 ? "None" : myLeave === 1 ? "1 day" : `${myLeave} days`}</span>
          <Link href="/roster?tab=leave">Ask for leave</Link>
        </p>
      ) : null}

      {short.length ? (
        <section className="rs-short no-print" aria-label="Days that need cover">
          <h3>Days that need cover</h3>
          {short.map(({ g, days: list }) => (
            <div key={g.id} className="rs-short-row">
              <strong>{g.name}</strong>
              <div>
                {list.map(({ d, c }) => (
                  <Link key={d} href={href({ day: d })}>{shortDay(d)}<span> {c.working} of {c.needed}</span></Link>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {pickedDay ? <RosterDay roster={roster} groups={groups} day={pickedDay} closeHref={href({ month })} /> : null}

      {onRoster.length === 0
        ? <p className="card muted">Nobody is on the roster this month.{manages ? " Add people under People & setup." : ""}</p>
        : (
          <RosterGrid
            key={`${month}-${group?.id ?? "all"}`}
            roster={{ ...roster, members: onRoster, groups }}
            days={days}
            title={monthName(month)}
            today={today}
            picked={pickedDay}
            dayHrefs={Object.fromEntries(days.map((d) => [d, href({ day: d })]))}
            back={pickedDay ? href({ day: pickedDay }) : href({ month })}
            canEdit={manages}
            mineId={mine?.id ?? null}
          />
        )}
    </>
  );
}
