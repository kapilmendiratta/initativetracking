import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ActivityFields } from "@/components/ActivityFields";
import { Flash } from "@/components/Flash";
import { MonthBars } from "@/components/MonthBars";
import { SubmitButton } from "@/components/SubmitButton";
import { YearPicker } from "@/components/YearPicker";
import { requireRole } from "@/lib/auth";
import { loadYear } from "@/lib/data";
import { MONTHS, MONTHS_LONG } from "@/lib/constants";
import { fmtDate, monthOf, pickMonth, pickYear, safeUrl } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { addMyActivity, deleteMyActivity, updateMyActivity } from "./actions";

export default async function MyActivitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole("member");
  const sp = await searchParams;
  const year = pickYear(sp.year);
  const month = pickMonth(sp.month);
  const { activities } = await loadYear([me.id], year);

  const supabase = await createClient();
  const { data: mgr } = me.manager_id
    ? await supabase.from("profiles").select("full_name").eq("id", me.manager_id).maybeSingle()
    : { data: null };
  const managerName = mgr?.full_name ?? "Your manager";

  const counts = MONTHS.map((_, i) => activities.filter((a) => monthOf(a.activity_date) === i).length);
  const shown = month < 0 ? activities : activities.filter((a) => monthOf(a.activity_date) === month);
  const period = month < 0 ? `${year}` : `${MONTHS_LONG[month]} ${year}`;
  const q = (m: number) => `/me?year=${year}${m >= 0 ? `&month=${m}` : ""}`;
  const back = q(month);

  return (
    <AppShell me={me} active="/me">
      <div className="spread">
        <div>
          <h1>My activities</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Log good work as it happens, ideally the same week. {managerName} reviews it and brings it to your 1:1s.
          </p>
        </div>
        <YearPicker year={year} />
      </div>
      <Flash sp={sp} />
      {!me.manager_id ? <div className="flash err">You aren&apos;t assigned to a manager yet. Ask your admin, so your manager can see your activities.</div> : null}

      <div className="card stack-sm">
        <h2>Log an activity</h2>
        <form action={addMyActivity} className="stack-sm">
          <input type="hidden" name="back" value={back} />
          <ActivityFields />
          <div><SubmitButton pendingText="Submitting…">Submit for review</SubmitButton></div>
        </form>
        <p className="tiny muted">A good entry states the result, not only the effort: &quot;Cut report prep from 4 hours to 30 minutes&quot; beats &quot;Worked on reports&quot;.</p>
      </div>

      <div className="card">
        <div className="card-head" style={{ padding: 0, marginBottom: 12 }}>
          <h2>By month · {year}</h2>
          {month >= 0 ? <Link className="btn2" href={q(-1)} scroll={false}>Show all months</Link> : null}
        </div>
        <MonthBars counts={counts} selected={month} hrefFor={q} />
      </div>

      <div className="card flush">
        <h2>Logged in {period} ({shown.length})</h2>
        {shown.length === 0 ? <p className="empty">Nothing logged in {period}.</p> : null}
        <div style={{ padding: "0 20px" }}>
          {shown.map((a) => {
            const link = safeUrl(a.evidence_url);
            return (
              <div className="item stack-sm" key={a.id} style={{ padding: "16px 0" }}>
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
                {a.manager_comment ? (
                  <p className="small pre" style={{ background: "#f4f6f8", padding: 10, borderRadius: 8 }}><strong>{managerName}:</strong> {a.manager_comment}</p>
                ) : null}
                {a.status === "submitted" ? (
                  <details className="inline">
                    <summary className="btn2">Edit</summary>
                    <form action={updateMyActivity} className="stack-sm">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="back" value={back} />
                      <ActivityFields a={a} />
                      <div><SubmitButton>Save changes</SubmitButton></div>
                    </form>
                    <form action={deleteMyActivity} style={{ marginTop: 10 }}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="back" value={back} />
                      <SubmitButton className="btn2 danger" pendingText="Deleting…">Delete activity</SubmitButton>
                    </form>
                  </details>
                ) : (
                  <p className="tiny muted">Reviewed activities can no longer be edited.</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
