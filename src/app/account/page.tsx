import { AppShell } from "@/components/AppShell";
import { Flash } from "@/components/Flash";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRole } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/constants";
import { shownEmail } from "@/lib/format";
import { changePassword } from "./actions";

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole();
  const sp = await searchParams;
  return (
    <AppShell me={me} active="/account">
      <div>
        <h1>Account</h1>
        <p className="muted" style={{ marginTop: 6 }}>{me.full_name} · {me.username} · {shownEmail(me.email)} · {ROLE_LABEL[me.role]}</p>
      </div>
      {sp.reset ? <div className="flash ok" role="status">You&apos;re signed in. Choose a new password below.</div> : null}
      <Flash sp={sp} />
      <div className="card stack-sm" style={{ maxWidth: 520 }}>
        <h2>Change password</h2>
        <p className="small muted">If your admin gave you a temporary password, change it here.</p>
        <form action={changePassword} className="stack-sm">
          <label className="lbl">
            New password
            <input className="fld" type="password" name="password" minLength={8} autoComplete="new-password" required />
          </label>
          <label className="lbl">
            Type it again
            <input className="fld" type="password" name="password2" minLength={8} autoComplete="new-password" required />
          </label>
          <div><SubmitButton>Change password</SubmitButton></div>
        </form>
      </div>
    </AppShell>
  );
}
