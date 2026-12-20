"use client";
import { useActionState, useState } from "react";
import { createUser, resetUserPassword, type AdminResult } from "./actions";

function Result({ r }: { r: AdminResult }) {
  if (!r) return null;
  return (
    <div role={r.ok ? "status" : "alert"} className={`flash ${r.ok ? "ok" : "err"} stack-sm`}>
      <span>{r.message}</span>
      {r.password ? (
        <span className="stack-sm">
          {r.username ? <span>Username: <strong>{r.username}</strong></span> : null}
          {r.email ? <span>Email: <strong>{r.email}</strong></span> : null}
          <span>Temporary password: <span className="secret">{r.password}</span></span>
          <span className="tiny">This is shown only once.</span>
        </span>
      ) : null}
    </div>
  );
}

export function CreateUserForm({ managers }: { managers: { id: string; full_name: string }[] }) {
  const [state, action, pending] = useActionState(createUser, null);
  const [role, setRole] = useState<"manager" | "member" | "admin">(managers.length ? "member" : "manager");
  return (
    <form action={action} className="stack-sm">
      <div className="row">
        <label className="lbl" style={{ flex: "1 1 160px" }}>
          Role
          <select className="fld" name="role" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            <option value="manager">Manager</option>
            <option value="member">Team member</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        {role === "member" ? (
          <label className="lbl" style={{ flex: "1 1 200px" }}>
            Reports to
            <select className="fld" name="manager_id" defaultValue={managers[0]?.id ?? ""}>
              <option value="">Not assigned yet</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>{m.full_name}</option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <div className="row">
        <label className="lbl">
          Full name
          <input className="fld" name="full_name" required maxLength={120} placeholder="First and last name" />
        </label>
        <label className="lbl">
          Username <span className="hint">Used to sign in. Lowercase, e.g. anita.lee</span>
          <input className="fld" name="username" required maxLength={40} pattern="[a-z0-9._\-]{3,40}" autoCapitalize="none" spellCheck={false} />
        </label>
        <label className="lbl">
          Work email <span className="hint">Optional</span>
          <input className="fld" type="email" name="email" maxLength={200} placeholder="name@company.com" />
        </label>
        <label className="lbl">
          Job title <span className="hint">Optional</span>
          <input className="fld" name="job_title" maxLength={120} />
        </label>
      </div>
      {role === "member" && managers.length === 0 ? (
        <p className="small muted">Tip: create the manager first, then assign team members to them.</p>
      ) : null}
      <div>
        <button className="btn" type="submit" disabled={pending}>{pending ? "Creating…" : "Create login"}</button>
      </div>
      <Result r={state} />
    </form>
  );
}

export function ResetPasswordButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(resetUserPassword, null);
  return (
    <form action={action} className="stack-sm">
      <input type="hidden" name="id" value={id} />
      <button className="btn2" type="submit" disabled={pending}>{pending ? "Resetting…" : "Reset password"}</button>
      <Result r={state} />
    </form>
  );
}
