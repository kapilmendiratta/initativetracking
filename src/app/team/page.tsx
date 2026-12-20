import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { Flash } from "@/components/Flash";
import { YearPicker } from "@/components/YearPicker";
import { requireRole } from "@/lib/auth";
import { getTeam, loadYear } from "@/lib/data";
import { fmtDate, pickYear } from "@/lib/format";

export default async function TeamPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole("manager");
  const sp = await searchParams;
  const year = pickYear(sp.year);
  const team = await getTeam(me.id);
  const { activities, notes } = await loadYear(team.map((p) => p.id), year);
  const nameOf = (id: string) => team.find((p) => p.id === id)?.full_name ?? "—";
  const toReview = activities.filter((a) => a.status === "submitted");

  const rows = team.map((p) => {
    const acts = activities.filter((a) => a.member_id === p.id);
    const last = notes.find((n) => n.member_id === p.id);
    return {
      p,
      count: acts.length,
      hl: acts.filter((a) => a.is_highlight).length,
      pending: acts.filter((a) => a.status === "submitted").length,
      last: last ? fmtDate(last.meeting_date) : "—",
    };
  });

  return (
    <AppShell me={me} active="/team">
      <div className="spread">
        <div>
          <h1>My team</h1>
          <p className="muted" style={{ marginTop: 6 }}>Everything your team logged in {year}, ready for 1:1s and year-end reviews.</p>
        </div>
        <YearPicker year={year} />
      </div>
      <Flash sp={sp} />

      <div className="grid-kpi">
        <div className="card kpi"><div className="label">Team members</div><div className="value">{team.length}</div></div>
        <div className="card kpi"><div className="label">Activities in {year}</div><div className="value">{activities.length}</div></div>
        <div className="card kpi"><div className="label">Waiting for your review</div><div className="value">{toReview.length}</div></div>
        <div className="card kpi"><div className="label">Leadership highlights</div><div className="value">{activities.filter((a) => a.is_highlight).length}</div></div>
      </div>

      <div className="card flush">
        <div className="card-head">
          <h2>Team members</h2>
          <span className="small muted">Open a name to see their activities, 1:1s, training and review</span>
        </div>
        <div className="tablewrap">
          <table className="t">
            <thead>
              <tr><th scope="col">Member</th><th scope="col">Activities</th><th scope="col">Highlights</th><th scope="col">Last 1:1</th><th scope="col">Status</th></tr>
            </thead>
            <tbody>
              {rows.map(({ p, count, hl, pending, last }) => (
                <tr key={p.id}>
                  <th scope="row">
                    <Link href={`/team/${p.id}?year=${year}`} className="row-c" style={{ textDecoration: "none", color: "inherit", flexWrap: "nowrap" }}>
                      <Avatar id={p.id} name={p.full_name} />
                      <span>
                        <span style={{ display: "block", fontWeight: 600, color: "var(--brand)" }}>{p.full_name}</span>
                        <span className="tiny muted">{p.job_title}{p.active ? "" : " · deactivated"}</span>
                      </span>
                    </Link>
                  </th>
                  <td>{count}</td>
                  <td>{hl}</td>
                  <td>{last}</td>
                  <td>{pending ? <span className="chip warn">{pending} to review</span> : <span className="chip ok">Up to date</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {team.length === 0 ? <p className="empty">No one is assigned to you yet. Ask your admin to add your team members.</p> : null}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Waiting for your review</h2>
        {toReview.length === 0 ? <p className="muted">You&apos;re all caught up.</p> : null}
        {toReview.slice(0, 10).map((a) => (
          <div className="item row-c" key={a.id} style={{ flexWrap: "wrap" }}>
            <Avatar id={a.member_id} name={nameOf(a.member_id)} />
            <div style={{ flex: "1 1 240px", minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{a.title}</div>
              <div className="tiny muted">{nameOf(a.member_id)} · {fmtDate(a.activity_date)} · {a.category}</div>
            </div>
            <Link className="btn2" href={`/team/${a.member_id}?year=${year}#a-${a.id}`}>Review</Link>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
