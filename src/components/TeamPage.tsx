import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Flash } from "@/components/Flash";
import { YearSelect } from "@/components/YearSelect";
import { requireRole } from "@/lib/auth";
import { MONTHS } from "@/lib/constants";
import { getTeam, loadYear } from "@/lib/data";
import { currentYear, fmtDate, initials, monthOf, pickYear, today } from "@/lib/format";

const QUARTERS = ["Jan to Mar", "Apr to Jun", "Jul to Sep", "Oct to Dec"];
const quarterOf = (date: string) => Math.floor(monthOf(date) / 3);
const QUEUE_LIMIT = 10;

const ICONS = {
  review: "M3 2.5h10v11H3zM5.5 6h5M5.5 9.5h3",
  due: "M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2zM8 5v3.2l2 1.3",
  ok: "M3 8.5l3.2 3.2L13 4.8",
};

function Status({ kind, children }: { kind: keyof typeof ICONS; children: React.ReactNode }) {
  return (
    <span className={`tm-status ${kind}`}>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONS[kind]} />
      </svg>
      {children}
    </span>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function TeamPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole("manager");
  const sp = await searchParams;
  const year = pickYear(sp.year);
  const thisYear = currentYear();
  const isCurrent = year === thisYear;
  const team = await getTeam(me.id);
  const { activities, notes } = await loadYear(team.map((p) => p.id), year);
  const nameOf = (id: string) => team.find((p) => p.id === id)?.full_name ?? "—";
  const toReview = activities.filter((a) => a.status === "submitted");

  // One 1:1 per person each calendar quarter. Only the current quarter can be due.
  const now = today();
  const quarter = quarterOf(now);

  const people = team.map((p) => {
    const acts = activities.filter((a) => a.member_id === p.id);
    const held = notes.filter((n) => n.member_id === p.id);
    const months = MONTHS.map((_, i) => acts.filter((a) => monthOf(a.activity_date) === i).length);
    const quarters = new Set(held.map((n) => quarterOf(n.meeting_date)));
    return {
      p,
      months,
      count: acts.length,
      highlights: acts.filter((a) => a.is_highlight).length,
      pending: acts.filter((a) => a.status === "submitted").length,
      last: held[0]?.meeting_date,
      quartersHeld: quarters.size,
      due: isCurrent && p.active && !quarters.has(quarter),
    };
  });

  const sets = {
    all: people,
    review: people.filter((x) => x.pending > 0),
    due: people.filter((x) => x.due),
  };
  const show: keyof typeof sets = sp.show === "review" || (sp.show === "due" && isCurrent) ? sp.show : "all";
  const rows = sets[show];
  const filters: { key: keyof typeof sets; label: string }[] = [
    { key: "all", label: "Everyone" },
    { key: "review", label: "To review" },
    ...(isCurrent ? [{ key: "due" as const, label: "1:1 due" }] : []),
  ];
  const href = (y: number, s: string) => `/team?year=${y}${s === "all" ? "" : `&show=${s}`}`;
  const years = [...new Set([thisYear + 1, thisYear, thisYear - 1, thisYear - 2, thisYear - 3, year])].sort((a, b) => b - a);

  return (
    <AppShell me={me} active="/team">
      <div className="spread">
        <div>
          <h1>My team</h1>
          <p className="muted" style={{ marginTop: 6 }}>Who needs you now, and how each person&apos;s year is going.</p>
        </div>
        <YearSelect year={year} options={years.map((y) => ({ year: y, href: href(y, show) }))} />
      </div>
      <Flash sp={sp} />

      <section className="tm-totals" aria-label="Team totals">
        <div><div className="n review">{toReview.length}</div><div className="l">Activities to review</div></div>
        {isCurrent
          ? <div><div className="n due">{sets.due.length}</div><div className="l">1:1s due this quarter</div></div>
          : <div><div className="n">{notes.length}</div><div className="l">1:1s in {year}</div></div>}
        <div><div className="n">{activities.length}</div><div className="l">Activities in {year}</div></div>
        <div><div className="n">{activities.filter((a) => a.is_highlight).length}</div><div className="l">Leadership highlights</div></div>
      </section>

      <div className="tm-cols">
        <section className="tm-panel tm-team" aria-labelledby="team-h">
          <div className="tm-head">
            <h2 id="team-h">Team members</h2>
            <nav className="tm-filters no-print" aria-label="Show">
              {filters.map((f) => (
                <Link key={f.key} href={href(year, f.key)} aria-current={show === f.key ? "true" : undefined} scroll={false}>
                  {f.label} ({sets[f.key].length})
                </Link>
              ))}
            </nav>
          </div>
          {rows.length > 0 ? (
            <table className="tm-table">
              <thead>
                <tr><th scope="col">Member</th><th scope="col">January to December</th><th scope="col">Last 1:1</th><th scope="col">Status</th></tr>
              </thead>
              <tbody>
                {rows.map(({ p, months, count, highlights, pending, last, quartersHeld, due }) => (
                  <tr key={p.id}>
                    <th scope="row">
                      <div className="tm-person">
                        <span className="tm-av" aria-hidden="true">{initials(p.full_name)}</span>
                        <div>
                          <Link href={`/team/${p.id}?year=${year}`}>{p.full_name}</Link>
                          <div className="tm-sub">{p.job_title}{p.active ? "" : " (deactivated)"}</div>
                        </div>
                      </div>
                    </th>
                    <td>
                      <div className="tm-months" role="img" aria-label={`Activities by month: ${months.map((n, i) => `${MONTHS[i]} ${n}`).join(", ")}`}>
                        {months.map((n, i) => {
                          const ahead = n === 0 && (year > thisYear || (isCurrent && i > monthOf(now)));
                          return <span key={i} title={`${MONTHS[i]}: ${n}`} className={ahead ? "ahead" : n === 0 ? "" : n === 1 ? "some" : "many"} />;
                        })}
                      </div>
                      <div className="tm-sub">{plural(count, "activity", "activities")}, {plural(highlights, "highlight", "highlights")}</div>
                    </td>
                    <td>
                      <span className="tm-label">Last 1:1</span>
                      <div>{last ? fmtDate(last).replace(`, ${year}`, "") : "None yet"}</div>
                      <div className="tm-sub">{quartersHeld} of 4 quarters</div>
                    </td>
                    <td>
                      <div className="tm-statuses">
                        {pending ? <Status kind="review">{pending} to review</Status> : null}
                        {due ? <Status kind="due">1:1 due</Status> : null}
                        {!pending && !due ? <Status kind="ok">{isCurrent ? "Up to date" : "Nothing to review"}</Status> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty">
              {team.length === 0
                ? "No one is assigned to you yet. Ask your admin to add your team members."
                : show === "due" ? "Everyone has had a 1:1 this quarter." : "Nothing is waiting for your review."}
            </p>
          )}
          {team.length > 0 ? (
            <p className="tm-note">
              Each block is a month, and a darker block means more activities. Plan one 1:1 per person each quarter
              {isCurrent ? <>; this quarter is {QUARTERS[quarter]}</> : null}.
            </p>
          ) : null}
        </section>

        <section className="tm-panel tm-queue" aria-labelledby="queue-h">
          <h2 id="queue-h">Waiting for your review</h2>
          {toReview.length === 0 ? <p className="muted">You&apos;re all caught up.</p> : null}
          {toReview.slice(0, QUEUE_LIMIT).map((a) => (
            <div className="tm-task" key={a.id}>
              <div>
                <div className="t-title">{a.title}</div>
                <div className="tm-sub">{nameOf(a.member_id)}, {fmtDate(a.activity_date)}</div>
                <div className="tm-sub">{a.category}</div>
              </div>
              <Link className="btn2" href={`/team/${a.member_id}?year=${year}#a-${a.id}`} aria-label={`Review ${a.title}`}>Review</Link>
            </div>
          ))}
          {toReview.length > QUEUE_LIMIT ? <p className="tm-more">And {toReview.length - QUEUE_LIMIT} more. Open a team member to see all of theirs.</p> : null}
        </section>
      </div>
    </AppShell>
  );
}
