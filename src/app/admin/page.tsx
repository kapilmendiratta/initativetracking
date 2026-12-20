import { AppShell } from "@/components/AppShell";
import { Flash } from "@/components/Flash";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { NO_EMAIL_DOMAIN } from "@/lib/constants";
import { shownEmail } from "@/lib/format";
import { assignManager, setActive, updateProfile } from "./actions";
import { CreateUserForm, ResetPasswordButton } from "./AdminForms";

function ActiveToggle({ p, me }: { p: Profile; me: Profile }) {
  if (p.id === me.id) return <span className="tiny muted">You</span>;
  return (
    <form action={setActive}>
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="active" value={p.active ? "false" : "true"} />
      <SubmitButton className={`btn2 ${p.active ? "danger" : ""}`} pendingText="…">
        {p.active ? "Deactivate" : "Reactivate"}
      </SubmitButton>
    </form>
  );
}

function EditDetails({ p }: { p: Profile }) {
  return (
    <details className="inline">
      <summary className="btn2">Edit details</summary>
      <form action={updateProfile} className="stack-sm edit-form">
        <input type="hidden" name="id" value={p.id} />
        <label className="lbl">
          Full name
          <input className="fld" name="full_name" required maxLength={120} defaultValue={p.full_name} />
        </label>
        <label className="lbl">
          Job title <span className="hint">Optional</span>
          <input className="fld" name="job_title" maxLength={120} defaultValue={p.job_title ?? ""} />
        </label>
        <label className="lbl">
          Username <span className="hint">Used to sign in. Lowercase letters, numbers, . - _</span>
          <input className="fld" name="username" required maxLength={40} pattern="[a-z0-9._\-]{3,40}" autoCapitalize="none" spellCheck={false} defaultValue={p.username ?? ""} />
        </label>
        <label className="lbl">
          Work email <span className="hint">Optional</span>
          <input className="fld" type="email" name="email" maxLength={200} defaultValue={p.email.endsWith(`@${NO_EMAIL_DOMAIN}`) ? "" : p.email} />
        </label>
        <div><SubmitButton className="btn2" pendingText="Saving…">Save changes</SubmitButton></div>
      </form>
    </details>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole("admin");
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").order("full_name");
  const all = (data ?? []) as Profile[];
  const managers = all.filter((p) => p.role === "manager");
  const members = all.filter((p) => p.role === "member");
  const admins = all.filter((p) => p.role === "admin");
  const activeManagers = managers.filter((m) => m.active);

  return (
    <AppShell me={me} active="/admin">
      <div>
        <h1>Managers &amp; teams</h1>
        <p className="muted" style={{ marginTop: 6 }}>Create managers first, then add team members and assign them to a manager.</p>
      </div>
      <Flash sp={sp} />

      <div className="card stack-sm">
        <h2>Add a person</h2>
        <CreateUserForm managers={activeManagers.map((m) => ({ id: m.id, full_name: m.full_name }))} />
      </div>

      <div className="card flush">
        <h2>Managers ({managers.length})</h2>
        <div className="tablewrap">
          <table className="t">
            <thead>
              <tr><th scope="col">Name</th><th scope="col">Login</th><th scope="col">Team size</th><th scope="col">Status</th><th scope="col">Actions</th></tr>
            </thead>
            <tbody>
              {managers.map((m) => (
                <tr key={m.id}>
                  <th scope="row"><strong>{m.full_name}</strong><div className="sub">{m.job_title}</div></th>
                  <td><strong>{m.username}</strong><div className="sub">{shownEmail(m.email)}</div></td>
                  <td>{members.filter((p) => p.manager_id === m.id).length}</td>
                  <td>{m.active ? <span className="chip ok">Active</span> : <span className="chip grey">Deactivated</span>}</td>
                  <td><div className="row-c actions"><EditDetails p={m} /><ResetPasswordButton id={m.id} /><ActiveToggle p={m} me={me} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
          {managers.length === 0 ? <p className="empty">No managers yet. Add one above.</p> : null}
        </div>
      </div>

      <div className="card flush">
        <h2>Team members ({members.length})</h2>
        <div className="tablewrap">
          <table className="t">
            <thead>
              <tr><th scope="col">Name</th><th scope="col">Login</th><th scope="col">Manager</th><th scope="col">Status</th><th scope="col">Actions</th></tr>
            </thead>
            <tbody>
              {members.map((p) => (
                <tr key={p.id}>
                  <th scope="row"><strong>{p.full_name}</strong><div className="sub">{p.job_title}</div></th>
                  <td><strong>{p.username}</strong><div className="sub">{shownEmail(p.email)}</div></td>
                  <td>
                    <form action={assignManager} className="row-c">
                      <input type="hidden" name="member_id" value={p.id} />
                      <label className="sr-only" htmlFor={`mgr-${p.id}`}>Manager for {p.full_name}</label>
                      <select id={`mgr-${p.id}`} className="fld" name="manager_id" defaultValue={p.manager_id ?? ""} style={{ width: 190 }}>
                        <option value="">Unassigned</option>
                        {managers.map((m) => (
                          <option key={m.id} value={m.id}>{m.full_name}{m.active ? "" : " (deactivated)"}</option>
                        ))}
                      </select>
                      <SubmitButton className="btn2" pendingText="…">Save</SubmitButton>
                    </form>
                    {!p.manager_id ? <span className="chip warn" style={{ marginTop: 6 }}>Unassigned</span> : null}
                  </td>
                  <td>{p.active ? <span className="chip ok">Active</span> : <span className="chip grey">Deactivated</span>}</td>
                  <td><div className="row-c actions"><EditDetails p={p} /><ResetPasswordButton id={p.id} /><ActiveToggle p={p} me={me} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
          {members.length === 0 ? <p className="empty">No team members yet.</p> : null}
        </div>
      </div>

      <div className="card flush">
        <h2>Admins ({admins.length})</h2>
        <div className="tablewrap">
          <table className="t">
            <thead><tr><th scope="col">Name</th><th scope="col">Login</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {admins.map((a) => (
                <tr key={a.id}>
                  <th scope="row"><strong>{a.full_name}</strong></th>
                  <td><strong>{a.username}</strong><div className="sub">{shownEmail(a.email)}</div></td>
                  <td>{a.active ? <span className="chip ok">Active</span> : <span className="chip grey">Deactivated</span>}</td>
                  <td><div className="row-c actions"><EditDetails p={a} /><ActiveToggle p={a} me={me} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="small muted">Admins manage logins and teams only. They can&apos;t see activities, 1:1 notes or ratings.</p>
    </AppShell>
  );
}
