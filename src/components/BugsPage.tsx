import { AppShell } from "@/components/AppShell";
import { Flash } from "@/components/Flash";
import { EntryActions, Field, LoadError, SensitiveNote, Stamp } from "@/components/OpsParts";
import { SubmitButton } from "@/components/SubmitButton";
import { UpdateRights } from "@/components/UpdateRights";
import { requireRole } from "@/lib/auth";
import { type KnownBug } from "@/lib/ops";
import { canUpdateOps } from "@/lib/ops-actions";
import { createClient } from "@/lib/supabase/server";
import { deleteBug, saveBug } from "./bugs-actions";

function BugFields({ b }: { b?: KnownBug }) {
  return (
    <>
      <div className="row">
        <label className="lbl" style={{ flex: "3 1 280px" }}>
          Bug Name
          <input className="fld" name="title" required maxLength={200} defaultValue={b?.title} placeholder="e.g. VPN tunnels drop after failover" />
        </label>
        <label className="lbl" style={{ flex: "2 1 200px" }}>
          Related Incidents
          <input className="fld" name="related_incidents" maxLength={500} defaultValue={b?.related_incidents ?? ""} placeholder="Incident numbers caused by this bug" />
        </label>
      </div>
      <label className="lbl">
        Bug Description <span className="hint">Affected device or platform, version, symptoms and vendor bug ID</span>
        <textarea className="fld" name="description" required maxLength={4000} defaultValue={b?.description} />
      </label>
      <label className="lbl">
        Permanent Fix <span className="hint">The fix that removes the bug, such as a software version. Leave blank if not known yet</span>
        <textarea className="fld" name="permanent_fix" maxLength={2000} defaultValue={b?.permanent_fix ?? ""} />
      </label>
      <label className="lbl">
        Next Plan of Action <span className="hint">The next step, such as an upgrade, a vendor case or a change request</span>
        <textarea className="fld" name="next_action" required maxLength={2000} defaultValue={b?.next_action} />
      </label>
      <label className="lbl">
        Notes
        <textarea className="fld" name="notes" maxLength={4000} defaultValue={b?.notes ?? ""} />
      </label>
      <SensitiveNote />
    </>
  );
}

export default async function BugsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data, error }, canUpdate] = await Promise.all([supabase.from("known_bugs").select("*").order("created_at", { ascending: false }), canUpdateOps()]);
  const rows = (data ?? []) as KnownBug[];

  return (
    <AppShell me={me} active="/bugs">
      <div>
        <h1>Known bugs</h1>
        <p className="muted" style={{ marginTop: 6 }}>Bugs in the network and security devices we support, each with its next plan of action.</p>
      </div>
      <Flash sp={sp} />
      {error ? <LoadError error={error} /> : (
        <>
          {canUpdate ? (
            <details className="card inline no-print">
              <summary className="btn">Add a known bug</summary>
              <form action={saveBug} className="stack-sm">
                <BugFields />
                <div><SubmitButton>Add bug</SubmitButton></div>
              </form>
            </details>
          ) : null}
          <UpdateRights me={me} back="/bugs" />

          <div className="card">
            <h2>Known bugs ({rows.length})</h2>
            {rows.length === 0 ? <p className="muted" style={{ paddingTop: 16 }}>No known bugs yet.</p> : null}
            {rows.map((b) => (
              <article className="item stack-sm" key={b.id} style={{ padding: "18px 0" }}>
                <h3>{b.title}</h3>
                <Field label="Related Incidents" value={b.related_incidents} empty="None recorded" />
                <Field label="Bug Description" value={b.description} />
                <Field label="Permanent Fix" value={b.permanent_fix} empty="Not identified yet" />
                <div style={{ background: "var(--bg)", borderLeft: "4px solid var(--orange)", borderRadius: 8, padding: "10px 14px" }}>
                <Field label="Next Plan of Action" value={b.next_action} />
              </div>
                <Field label="Notes" value={b.notes} />
                <Stamp e={b} />
                {canUpdate ? (
                  <EntryActions key={b.updated_at} e={b} save={saveBug} remove={deleteBug} canDelete={me.role !== "member"}>
                    <BugFields b={b} />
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
