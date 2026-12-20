import { AppShell } from "@/components/AppShell";
import { Flash } from "@/components/Flash";
import { SubmitButton } from "@/components/SubmitButton";
import { YearPicker } from "@/components/YearPicker";
import { requireRole } from "@/lib/auth";
import { loadYear } from "@/lib/data";
import { REC_STATUS_LABEL } from "@/lib/constants";
import { fmtDate, pickYear } from "@/lib/format";
import { commentOnOneOnOne, updateMyTraining } from "../actions";

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole("member");
  const sp = await searchParams;
  const year = pickYear(sp.year);
  const { notes, recs } = await loadYear([me.id], year);
  const back = `/me/feedback?year=${year}`;
  const open = recs.filter((r) => r.status === "suggested" || r.status === "in_progress");
  const closed = recs.filter((r) => !(r.status === "suggested" || r.status === "in_progress"));

  return (
    <AppShell me={me} active="/me/feedback">
      <div className="spread">
        <div>
          <h1>Feedback &amp; training</h1>
          <p className="muted" style={{ marginTop: 6 }}>What your manager suggested for your growth, and your 1:1 notes.</p>
        </div>
        <YearPicker year={year} />
      </div>
      <Flash sp={sp} />

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Recommendations &amp; training</h2>
        {recs.length === 0 ? <p className="muted">Nothing recommended yet.</p> : null}
        {[...open, ...closed].map((r) => (
          <div className="item stack-sm" key={r.id}>
            <div className="row-c">
              <span className={`chip ${r.kind === "training" ? "info" : "warn"}`}>{r.kind === "training" ? "Training" : "Recommendation"}</span>
              <strong>{r.topic}</strong>
              <span className="chip grey">{REC_STATUS_LABEL[r.status]}</span>
            </div>
            {r.reason ? <div className="small muted">Why: {r.reason}</div> : null}
            {r.resource ? <div className="small muted">Resource: {r.resource}</div> : null}
            {r.target_date ? <div className="small muted">Target: {fmtDate(r.target_date)}</div> : null}
            {r.status !== "not_needed" ? (
              <form action={updateMyTraining} className="row">
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="back" value={back} />
                <label className="lbl" style={{ flex: "0 1 180px" }}>
                  Progress
                  <select className="fld" name="status" defaultValue={r.status}>
                    <option value="suggested">Not started</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
                <label className="lbl" style={{ flex: "3 1 260px" }}>
                  Note <span className="hint">Optional: certificate link or what you learned</span>
                  <input className="fld" name="completion_note" maxLength={1000} defaultValue={r.completion_note ?? ""} />
                </label>
                <SubmitButton className="btn2">Update</SubmitButton>
              </form>
            ) : null}
          </div>
        ))}
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 8 }}>1:1 notes · {year}</h2>
        {notes.length === 0 ? <p className="muted">No 1:1 notes in {year} yet.</p> : null}
        {notes.map((n) => (
          <div className="item stack-sm" key={n.id}>
            <div className="small" style={{ fontWeight: 600, color: "var(--brand)" }}>{fmtDate(n.meeting_date)}</div>
            {n.projects ? <p className="small"><strong>Projects:</strong> {n.projects}</p> : null}
            <p className="pre">{n.topics}</p>
            {n.action_items ? <p className="small pre"><strong>Action items:</strong> {n.action_items}</p> : null}
            <form action={commentOnOneOnOne} className="row">
              <input type="hidden" name="id" value={n.id} />
              <input type="hidden" name="back" value={back} />
              <label className="lbl" style={{ flex: "3 1 260px" }}>
                Your comment <span className="hint">Add anything that&apos;s missing</span>
                <input className="fld" name="member_comment" maxLength={2000} defaultValue={n.member_comment ?? ""} />
              </label>
              <SubmitButton className="btn2">Save comment</SubmitButton>
            </form>
          </div>
        ))}
      </div>

      <div className="card private-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4A2F86" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 018 0v4" />
        </svg>
        <span className="small">Your manager&apos;s ratings are private and are not shown in your view.</span>
      </div>
    </AppShell>
  );
}
