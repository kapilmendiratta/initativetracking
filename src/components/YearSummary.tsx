import { CATEGORIES, MONTHS_LONG, REC_STATUS_LABEL } from "@/lib/constants";
import { fmtDate, monthOf, safeUrl } from "@/lib/format";
import { completedIn } from "@/lib/data";
import type { Activity, OneOnOne, Profile, Recommendation } from "@/lib/types";

export function CategoryBars({ activities }: { activities: Activity[] }) {
  const cats = [...CATEGORIES.map(String), ...new Set(activities.map((a) => a.category).filter((c) => !CATEGORIES.includes(c as never)))];
  return (
    <div>
      {cats.map((c) => {
        const n = activities.filter((a) => a.category === c).length;
        const w = activities.length ? Math.round((n / activities.length) * 100) : 0;
        return (
          <div className="catbar" key={c}>
            <span className="name">{c}</span>
            <span className="track"><span className="fill" style={{ width: `${w}%` }} /></span>
            <span className="num">{n}</span>
          </div>
        );
      })}
    </div>
  );
}

/** The yearly summary from the SOP: activities by month and category, highlights, completed training and 1:1 notes.
 *  Never shows ratings. */
export function YearSummary({
  member, managerName, year, activities, notes, recs,
}: {
  member: Profile; managerName?: string | null; year: number;
  activities: Activity[]; notes: OneOnOne[]; recs: Recommendation[];
}) {
  const highlights = activities.filter((a) => a.is_highlight);
  const training = recs.filter((r) => r.kind === "training" && completedIn(r, year));
  const byMonth = MONTHS_LONG.map((name, i) => ({ name, items: activities.filter((a) => monthOf(a.activity_date) === i) }))
    .filter((m) => m.items.length);
  const first = member.full_name.split(" ")[0];

  return (
    <div className="stack">
      <div className="print-only">
        <h1>Yearly summary · {year}</h1>
        <p>{member.full_name}{member.job_title ? ` · ${member.job_title}` : ""}{managerName ? ` · Manager: ${managerName}` : ""}</p>
      </div>
      <div className="grid-kpi">
        <div className="card kpi"><div className="label">Activities</div><div className="value">{activities.length}</div></div>
        <div className="card kpi"><div className="label">Highlights</div><div className="value">{highlights.length}</div></div>
        <div className="card kpi"><div className="label">Training completed</div><div className="value">{training.length}</div></div>
        <div className="card kpi"><div className="label">1:1 notes</div><div className="value">{notes.length}</div></div>
      </div>
      <p className="muted">
        {first} logged {activities.length} {activities.length === 1 ? "activity" : "activities"} in {year}
        {highlights.length ? `, and ${highlights.length} ${highlights.length === 1 ? "was" : "were"} highlighted for leadership` : ""}.
      </p>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginBottom: 12 }}>Activities by category</h2>
          <CategoryBars activities={activities} />
        </div>
        <div className="card">
          <h2 style={{ marginBottom: 12 }}>Highlights</h2>
          {highlights.length === 0 ? <p className="muted">No highlights yet.</p> : null}
          {highlights.map((h) => (
            <div className="item" key={h.id}>
              <strong>{h.title}</strong>
              <div className="small muted">{fmtDate(h.activity_date)}</div>
              <div className="small">{h.highlight_summary || h.impact}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 12 }}>Activities by month</h2>
        {byMonth.length === 0 ? <p className="muted">Nothing logged in {year}.</p> : null}
        {byMonth.map((m) => (
          <div key={m.name} style={{ marginBottom: 12 }}>
            <h3 style={{ marginBottom: 4 }}>{m.name}</h3>
            {m.items.map((a) => {
              const link = safeUrl(a.evidence_url);
              return (
                <div className="item" key={a.id}>
                  <strong>{a.title}</strong> <span className="small muted">· {a.category} · {fmtDate(a.activity_date)}</span>
                  {a.impact ? <div className="small">Impact: {a.impact}</div> : null}
                  {link ? <div className="tiny"><a href={link} target="_blank" rel="noopener noreferrer">Evidence</a></div> : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginBottom: 12 }}>Training &amp; recommendations</h2>
          {recs.length === 0 ? <p className="muted">None yet.</p> : null}
          {recs.map((r) => (
            <div className="item" key={r.id}>
              <span className={`chip ${r.kind === "training" ? "info" : "warn"}`}>{r.kind === "training" ? "Training" : "Recommendation"}</span>{" "}
              <strong>{r.topic}</strong>
              <div className="small muted">{REC_STATUS_LABEL[r.status]}{r.completed_at ? ` · ${fmtDate(r.completed_at)}` : ""}</div>
            </div>
          ))}
        </div>
        <div className="card">
          <h2 style={{ marginBottom: 12 }}>1:1 notes</h2>
          {notes.length === 0 ? <p className="muted">No 1:1 notes in {year}.</p> : null}
          {notes.map((n) => (
            <div className="item" key={n.id}>
              <div className="small" style={{ fontWeight: 600, color: "var(--brand)" }}>{fmtDate(n.meeting_date)}</div>
              <div className="pre small">{n.topics}</div>
              {n.action_items ? <div className="small"><strong>Action items:</strong> {n.action_items}</div> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
