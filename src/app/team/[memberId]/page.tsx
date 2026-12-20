import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ActivityFields } from "@/components/ActivityFields";
import { Avatar } from "@/components/Avatar";
import { Flash } from "@/components/Flash";
import { MonthBars } from "@/components/MonthBars";
import { SubmitButton } from "@/components/SubmitButton";
import { YearPicker } from "@/components/YearPicker";
import { CategoryBars } from "@/components/YearSummary";
import { requireRole } from "@/lib/auth";
import { loadYear } from "@/lib/data";
import { MONTHS, MONTHS_LONG, RATINGS, RATING_PERIODS, REC_STATUS_LABEL } from "@/lib/constants";
import { fmtDate, monthOf, pickMonth, pickYear, safeUrl, shownEmail, today } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Activity, OneOnOne, Profile, Rating, Recommendation } from "@/lib/types";
import {
  addActivityFor, addOneOnOne, addRecommendation, deleteActivity, deleteOneOnOne, deleteRecommendation,
  reviewActivity, saveRating, setHighlight, setRecommendationStatus, updateOneOnOne,
} from "../actions";

const TABS = [
  ["activities", "Activities"],
  ["notes", "1:1 notes"],
  ["training", "Training & recommendations"],
  ["review", "Year-end review"],
] as const;
type Tab = (typeof TABS)[number][0];

export default async function MemberPage({
  params, searchParams,
}: {
  params: Promise<{ memberId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const me = await requireRole("manager");
  const { memberId } = await params;
  const sp = await searchParams;
  const year = pickYear(sp.year);
  const month = pickMonth(sp.month);
  const tab: Tab = (TABS.find((t) => t[0] === sp.tab)?.[0] ?? "activities") as Tab;

  const supabase = await createClient();
  const { data: memberRow } = await supabase.from("profiles").select("*").eq("id", memberId).eq("manager_id", me.id).maybeSingle();
  if (!memberRow) notFound();
  const member = memberRow as Profile;
  const { activities, notes, recs } = await loadYear([member.id], year);

  const base = `/team/${member.id}`;
  const href = (o: { tab?: Tab; month?: number }) => {
    const q = new URLSearchParams({ year: String(year), tab: o.tab ?? tab });
    const m = o.month ?? month;
    if (m >= 0) q.set("month", String(m));
    return `${base}?${q}`;
  };
  const back = href({});
  const first = member.full_name.split(" ")[0];

  return (
    <AppShell me={me} active="/team">
      <div className="spread no-print">
        <Link href={`/team?year=${year}`} className="btn2">← Back to team</Link>
        <YearPicker year={year} keep={{ tab }} />
      </div>
      <div className="card row-c" style={{ gap: 16 }}>
        <Avatar id={member.id} name={member.full_name} large />
        <div style={{ flex: "1 1 200px" }}>
          <h1 style={{ fontSize: 24 }}>{member.full_name}</h1>
          <div className="muted" style={{ marginTop: 2 }}>{member.job_title || "Team member"} · {shownEmail(member.email)}</div>
        </div>
        <div className="row-c small muted" style={{ gap: 24 }}>
          <div><div style={{ fontSize: 22, fontWeight: 700, color: "var(--ink)" }}>{activities.length}</div>activities in {year}</div>
          <div><div style={{ fontSize: 22, fontWeight: 700, color: "var(--ink)" }}>{activities.filter((a) => a.is_highlight).length}</div>highlights</div>
        </div>
      </div>

      <nav className="tabs" aria-label="Sections">
        {TABS.map(([k, label]) => (
          <Link key={k} href={href({ tab: k })} aria-current={tab === k ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      <Flash sp={sp} />

      {tab === "activities" ? (
        <ActivitiesTab member={member} activities={activities} notes={notes} year={year} month={month} back={back} hrefFor={(m) => href({ month: m })} allHref={href({ month: -1 })} />
      ) : null}
      {tab === "notes" ? <NotesTab member={member} notes={notes} year={year} back={back} first={first} /> : null}
      {tab === "training" ? <TrainingTab member={member} recs={recs} back={back} first={first} /> : null}
      {tab === "review" ? <ReviewTab member={member} activities={activities} recs={recs} notes={notes} year={year} back={back} /> : null}
    </AppShell>
  );
}

function ActivitiesTab({
  member, activities, notes, year, month, back, hrefFor, allHref,
}: {
  member: Profile; activities: Activity[]; notes: OneOnOne[]; year: number; month: number; back: string;
  hrefFor: (m: number) => string; allHref: string;
}) {
  const counts = MONTHS.map((_, i) => activities.filter((a) => monthOf(a.activity_date) === i).length);
  const shown = month < 0 ? activities : activities.filter((a) => monthOf(a.activity_date) === month);
  const period = month < 0 ? `all of ${year}` : `${MONTHS_LONG[month]} ${year}`;
  const cats = new Set(shown.map((a) => a.category)).size;
  const latestNote = (month < 0 ? notes : notes.filter((n) => monthOf(n.meeting_date) === month))[0];

  return (
    <div className="stack">
      <div className="card">
        <div className="card-head" style={{ padding: 0, marginBottom: 12 }}>
          <h2>Monthly progress · {year}</h2>
          {month >= 0 ? <Link className="btn2" href={allHref} scroll={false}>Show all months</Link> : null}
        </div>
        <MonthBars counts={counts} selected={month} hrefFor={hrefFor} />
      </div>

      <div className="grid-kpi">
        <div className="card kpi"><div className="label">Activities · {period}</div><div className="value">{shown.length}</div></div>
        <div className="card kpi"><div className="label">Categories covered</div><div className="value">{cats}</div></div>
        <div className="card kpi"><div className="label">Highlights</div><div className="value">{shown.filter((a) => a.is_highlight).length}</div></div>
        <div className="card kpi"><div className="label">Open action items</div><div className="small" style={{ marginTop: 6 }}>{latestNote?.action_items || "None recorded"}</div></div>
      </div>

      <details className="card inline">
        <summary className="btn2">+ Add an activity for {member.full_name.split(" ")[0]}</summary>
        <form action={addActivityFor} className="stack-sm">
          <input type="hidden" name="member_id" value={member.id} />
          <input type="hidden" name="back" value={back} />
          <ActivityFields />
          <div><SubmitButton>Add activity</SubmitButton></div>
        </form>
      </details>

      <div className="card flush">
        <h2>Activities · {period}</h2>
        {shown.length === 0 ? <p className="empty">Nothing logged in {period}.</p> : null}
        <div style={{ padding: "0 20px" }}>
          {shown.map((a) => <ManagerActivity key={a.id} a={a} back={back} />)}
        </div>
      </div>
    </div>
  );
}

function ManagerActivity({ a, back }: { a: Activity; back: string }) {
  const link = safeUrl(a.evidence_url);
  return (
    <div className="item stack-sm" id={`a-${a.id}`} style={{ padding: "16px 0" }}>
      <div className="spread" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 300px", minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{a.title}</div>
          <div className="tiny muted">{fmtDate(a.activity_date)} · {a.category}{a.related_project ? ` · ${a.related_project}` : ""}</div>
        </div>
        <div className="row-c">
          {a.status === "submitted" ? <span className="chip warn">Submitted</span> : <span className="chip ok">Reviewed</span>}
          {a.is_highlight ? <span className="chip warn">★ Highlight</span> : null}
        </div>
      </div>
      {a.description ? <p className="pre small">{a.description}</p> : null}
      {a.impact ? <p className="small"><strong>Impact:</strong> {a.impact}</p> : null}
      {link ? <p className="small"><a href={link} target="_blank" rel="noopener noreferrer">Evidence link</a></p> : null}

      <div className="grid-2">
        <form action={reviewActivity} className="stack-sm">
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="back" value={back} />
          <label className="lbl">
            Your comment <span className="hint">Your team member sees this</span>
            <textarea className="fld" name="manager_comment" defaultValue={a.manager_comment ?? ""} style={{ minHeight: 60 }} />
          </label>
          <div><SubmitButton className={a.status === "submitted" ? "btn" : "btn2"}>{a.status === "submitted" ? "Mark reviewed" : "Save comment"}</SubmitButton></div>
        </form>
        {a.status === "reviewed" ? (
          <form action={setHighlight} className="stack-sm">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="back" value={back} />
            <input type="hidden" name="on" value={a.is_highlight ? "false" : "true"} />
            {a.is_highlight ? (
              <>
                <p className="small"><strong>For leadership:</strong> {a.highlight_summary || a.impact}</p>
                <div><SubmitButton className="btn2 star-on">★ Remove highlight</SubmitButton></div>
              </>
            ) : (
              <>
                <label className="lbl">
                  One-line summary for leadership
                  <input className="fld" name="highlight_summary" maxLength={300} defaultValue={a.impact} />
                </label>
                <div><SubmitButton className="btn2">☆ Highlight for leadership</SubmitButton></div>
              </>
            )}
          </form>
        ) : (
          <p className="small muted">Review an activity first to mark it as a leadership highlight.</p>
        )}
      </div>
      <form action={deleteActivity}>
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="back" value={back} />
        <SubmitButton className="btn2 danger" pendingText="Deleting…">Delete activity</SubmitButton>
      </form>
    </div>
  );
}

function NoteFields({ n }: { n?: OneOnOne }) {
  return (
    <>
      <div className="row">
        <label className="lbl" style={{ flex: "0 1 180px" }}>
          Date
          <input className="fld" type="date" name="meeting_date" required defaultValue={n?.meeting_date ?? today()} />
        </label>
        <label className="lbl">
          Projects discussed <span className="hint">Optional</span>
          <input className="fld" name="projects" maxLength={500} defaultValue={n?.projects ?? ""} />
        </label>
      </div>
      <label className="lbl">
        Topics discussed
        <textarea className="fld" name="topics" required maxLength={6000} defaultValue={n?.topics} placeholder="Projects, priorities, blockers, skill gaps, support needed…" />
      </label>
      <label className="lbl">
        Action items <span className="hint">Who does what by when</span>
        <textarea className="fld" name="action_items" maxLength={3000} defaultValue={n?.action_items ?? ""} style={{ minHeight: 60 }} />
      </label>
    </>
  );
}

function NotesTab({ member, notes, year, back, first }: { member: Profile; notes: OneOnOne[]; year: number; back: string; first: string }) {
  return (
    <div className="stack">
      <div className="card stack-sm">
        <h2>New 1:1 note</h2>
        <form action={addOneOnOne} className="stack-sm">
          <input type="hidden" name="member_id" value={member.id} />
          <input type="hidden" name="back" value={back} />
          <NoteFields />
          <div><SubmitButton>Save 1:1 note</SubmitButton></div>
        </form>
        <p className="tiny muted">{first} can read these notes and add a comment.</p>
      </div>
      {notes.length === 0 ? <p className="muted">No 1:1 notes in {year} yet.</p> : null}
      {notes.map((n) => (
        <div className="card stack-sm" key={n.id}>
          <div className="small" style={{ fontWeight: 600, color: "var(--brand)" }}>1:1 · {fmtDate(n.meeting_date)}</div>
          {n.projects ? <p className="small"><strong>Projects:</strong> {n.projects}</p> : null}
          <p className="pre">{n.topics}</p>
          {n.action_items ? <p className="small pre"><strong>Action items:</strong> {n.action_items}</p> : null}
          {n.member_comment ? <p className="small pre" style={{ background: "var(--bg)", padding: 10, borderRadius: 8 }}><strong>{first}&apos;s comment:</strong> {n.member_comment}</p> : null}
          <details className="inline">
            <summary className="btn2">Edit</summary>
            <form action={updateOneOnOne} className="stack-sm">
              <input type="hidden" name="id" value={n.id} />
              <input type="hidden" name="back" value={back} />
              <NoteFields n={n} />
              <div className="row-c"><SubmitButton>Save changes</SubmitButton></div>
            </form>
            <form action={deleteOneOnOne} style={{ marginTop: 10 }}>
              <input type="hidden" name="id" value={n.id} />
              <input type="hidden" name="back" value={back} />
              <SubmitButton className="btn2 danger" pendingText="Deleting…">Delete note</SubmitButton>
            </form>
          </details>
        </div>
      ))}
    </div>
  );
}

function TrainingTab({ member, recs, back, first }: { member: Profile; recs: Recommendation[]; back: string; first: string }) {
  return (
    <div className="stack">
      <div className="card stack-sm">
        <h2>Add training or a recommendation</h2>
        <form action={addRecommendation} className="stack-sm">
          <input type="hidden" name="member_id" value={member.id} />
          <input type="hidden" name="back" value={back} />
          <div className="row">
            <label className="lbl" style={{ flex: "0 1 180px" }}>
              Type
              <select className="fld" name="kind" defaultValue="training">
                <option value="training">Training</option>
                <option value="recommendation">Recommendation</option>
              </select>
            </label>
            <label className="lbl" style={{ flex: "3 1 260px" }}>
              Skill, topic or recommendation
              <input className="fld" name="topic" required maxLength={300} placeholder="e.g. Advanced Excel modelling" />
            </label>
          </div>
          <div className="row">
            <label className="lbl">
              Reason <span className="hint">Optional</span>
              <input className="fld" name="reason" maxLength={500} />
            </label>
            <label className="lbl">
              Suggested course or resource <span className="hint">Optional</span>
              <input className="fld" name="resource" maxLength={500} />
            </label>
            <label className="lbl" style={{ flex: "0 1 180px" }}>
              Target date <span className="hint">Optional</span>
              <input className="fld" type="date" name="target_date" />
            </label>
          </div>
          <div><SubmitButton>Add</SubmitButton></div>
        </form>
      </div>

      <div className="card flush">
        <div className="tablewrap">
          <table className="t">
            <thead><tr><th scope="col">Type</th><th scope="col">Suggestion</th><th scope="col">Target</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {recs.map((r) => (
                <tr key={r.id}>
                  <td><span className={`chip ${r.kind === "training" ? "info" : "warn"}`}>{r.kind === "training" ? "Training" : "Recommendation"}</span></td>
                  <td>
                    <strong>{r.topic}</strong>
                    {r.reason ? <div className="sub">Why: {r.reason}</div> : null}
                    {r.resource ? <div className="sub">Resource: {r.resource}</div> : null}
                    {r.completion_note ? <div className="sub">{first}: {r.completion_note}</div> : null}
                  </td>
                  <td>{fmtDate(r.target_date)}</td>
                  <td>
                    <form action={setRecommendationStatus} className="row-c" style={{ flexWrap: "nowrap" }}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="back" value={back} />
                      <label className="sr-only" htmlFor={`st-${r.id}`}>Status</label>
                      <select id={`st-${r.id}`} className="fld" name="status" defaultValue={r.status} style={{ width: 160 }}>
                        {Object.entries(REC_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                      <SubmitButton className="btn2" pendingText="…">Save</SubmitButton>
                    </form>
                  </td>
                  <td>
                    <form action={deleteRecommendation}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="back" value={back} />
                      <SubmitButton className="btn2 danger" pendingText="…">Remove</SubmitButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {recs.length === 0 ? <p className="empty">Nothing recommended yet.</p> : null}
        </div>
      </div>
      <p className="small muted">{first} can see everything on this tab and update their progress.</p>
    </div>
  );
}

async function ReviewTab({
  member, activities, recs, notes, year, back,
}: {
  member: Profile; activities: Activity[]; recs: Recommendation[]; notes: OneOnOne[]; year: number; back: string;
}) {
  const supabase = await createClient();
  const { data } = await supabase.from("ratings").select("*").eq("member_id", member.id).eq("year", year);
  const ratings = (data ?? []) as Rating[];
  const first = member.full_name.split(" ")[0];
  const label = (v: number | null) => RATINGS.find((r) => r.value === v)?.label ?? "Not rated";
  const done = recs.filter((r) => r.kind === "training" && r.status === "completed").length;

  return (
    <div className="stack">
      <div className="grid-2">
        <div className="card stack-sm">
          <div className="row-c">
            <h2>Rating · {year}</h2>
            <span className="chip private">Only you can see this</span>
          </div>
          <p className="small muted">
            {first} logged {activities.length} activities in {year}, {activities.filter((a) => a.is_highlight).length} highlighted,
            {" "}{done} training completed and {notes.length} 1:1 notes on file.
          </p>
          <form action={saveRating} className="stack-sm">
            <input type="hidden" name="member_id" value={member.id} />
            <input type="hidden" name="year" value={year} />
            <input type="hidden" name="back" value={back} />
            <div className="row">
              <label className="lbl">
                Period
                <select className="fld" name="period" defaultValue="year">
                  {RATING_PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </label>
              <label className="lbl">
                Rating
                <select className="fld" name="rating" defaultValue="">
                  <option value="">Not rated yet</option>
                  {RATINGS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </label>
            </div>
            <label className="lbl">
              Manager comments <span className="hint">Private to you</span>
              <textarea className="fld" name="comments" maxLength={6000} />
            </label>
            <div><SubmitButton>Save rating</SubmitButton></div>
          </form>
          <p className="tiny muted">Saving again for the same period replaces the earlier rating.</p>
        </div>

        <div className="card">
          <h2 style={{ marginBottom: 12 }}>Ratings saved for {year}</h2>
          {ratings.length === 0 ? <p className="muted">No ratings yet.</p> : null}
          {RATING_PERIODS.map((p) => {
            const r = ratings.find((x) => x.period === p.value);
            if (!r) return null;
            return (
              <div className="item" key={p.value}>
                <strong>{p.label}:</strong> {label(r.rating)}
                {r.comments ? <p className="small pre" style={{ marginTop: 4 }}>{r.comments}</p> : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginBottom: 12 }}>Activities by category</h2>
          <CategoryBars activities={activities} />
        </div>
        <div className="card stack-sm">
          <h2>Yearly summary</h2>
          <p className="small muted">The full summary of {first}&apos;s year: activities by month and category, highlights, training and 1:1 notes. Ratings are not included.</p>
          <div><Link className="btn" href={`/team/${member.id}/summary?year=${year}`}>Open yearly summary</Link></div>
        </div>
      </div>
    </div>
  );
}
