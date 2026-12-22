import { AppShell } from "@/components/AppShell";
import { Flash } from "@/components/Flash";
import { EntryActions, Field, LoadError, SensitiveNote, Stamp } from "@/components/OpsParts";
import { SubmitButton } from "@/components/SubmitButton";
import { UpdateRights } from "@/components/UpdateRights";
import { requireRole } from "@/lib/auth";
import { ISSUE_TYPES, type CriticalIssue } from "@/lib/ops";
import { canUpdateOps } from "@/lib/ops-actions";
import { createClient } from "@/lib/supabase/server";
import { deleteIssue, saveIssue } from "./critical-issues-actions";

function IssueFields({ i }: { i?: CriticalIssue }) {
  return (
    <>
      <div className="row">
        <label className="lbl" style={{ flex: "3 1 280px" }}>
          Issue Name
          <input className="fld" name="title" required maxLength={200} defaultValue={i?.title} placeholder="e.g. Intermittent WAN outage at two clinics" />
        </label>
        <label className="lbl" style={{ flex: "1 1 180px" }}>
          Issue Type
          <select className="fld" name="issue_type" required defaultValue={i?.issue_type ?? ""}>
            <option value="" disabled>Choose a type</option>
            {ISSUE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            {i && !ISSUE_TYPES.includes(i.issue_type) ? <option value={i.issue_type}>{i.issue_type}</option> : null}
          </select>
        </label>
      </div>
      <label className="lbl">
        Reference Incidents
        <input className="fld" name="related_incidents" maxLength={500} defaultValue={i?.related_incidents ?? ""} placeholder="Incident numbers for reference" />
      </label>
      <label className="lbl">
        Detailed Description <span className="hint">What is happening, which services or sites are affected, and the business impact</span>
        <textarea className="fld" name="description" required maxLength={4000} defaultValue={i?.description} />
      </label>
      <label className="lbl">
        Comments <span className="hint">Latest progress and next steps</span>
        <textarea className="fld" name="comments" maxLength={4000} defaultValue={i?.comments ?? ""} />
      </label>
      <SensitiveNote />
    </>
  );
}

export default async function CriticalIssuesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data, error }, canUpdate] = await Promise.all([supabase.from("critical_issues").select("*").order("created_at", { ascending: false }), canUpdateOps()]);
  const rows = (data ?? []) as CriticalIssue[];

  return (
    <AppShell me={me} active="/critical-issues">
      <div>
        <h1>Gen Ops critical issues</h1>
        <p className="muted" style={{ marginTop: 6 }}>Critical issues that are still ongoing.</p>
      </div>
      <Flash sp={sp} />
      {error ? <LoadError error={error} /> : (
        <>
          {canUpdate ? (
            <details className="card inline no-print">
              <summary className="btn">Add a critical issue</summary>
              <form action={saveIssue} className="stack-sm">
                <IssueFields />
                <div><SubmitButton>Add issue</SubmitButton></div>
              </form>
            </details>
          ) : null}
          <UpdateRights me={me} back="/critical-issues" />

          <div className="card">
            <h2>Ongoing critical issues ({rows.length})</h2>
            {rows.length === 0 ? <p className="muted" style={{ paddingTop: 16 }}>No ongoing critical issues.</p> : null}
            {rows.map((i) => (
              <article className="item stack-sm" key={i.id} style={{ padding: "18px 0" }}>
                <h3>{i.title}</h3>
                <Field label="Issue Type" value={i.issue_type} />
                <Field label="Reference Incidents" value={i.related_incidents} empty="None recorded" />
                <Field label="Detailed Description" value={i.description} />
                <Field label="Comments" value={i.comments} />
                <Stamp e={i} />
                {canUpdate ? (
                  <EntryActions key={i.updated_at} e={i} save={saveIssue} remove={deleteIssue} canDelete={me.role !== "member"}>
                    <IssueFields i={i} />
                  </EntryActions>
                ) : null}
              </article>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}
