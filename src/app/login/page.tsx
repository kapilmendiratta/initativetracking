import { redirect } from "next/navigation";
import { signIn } from "./actions";
import { BrandMark } from "@/components/BrandMark";
import { SubmitButton } from "@/components/SubmitButton";
import { getCurrentProfile, homeFor } from "@/lib/auth";

const ERRORS: Record<string, string> = {
  "no-profile": "Your login isn't set up yet. Ask your admin to add you.",
  inactive: "Your account has been deactivated.",
  "link-expired": "That link has expired or was already used. Request a new one.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const me = await getCurrentProfile().catch(() => null);
  if (me?.active) redirect(homeFor(me.role));
  const error = sp.error ? ERRORS[sp.error] ?? sp.error : null;

  return (
    <div className="auth-wrap">
      <div className="card auth-card stack">
        <div className="auth-brand">
          <BrandMark large />
        </div>
        <h1 className="auth-title">Sign in</h1>
        <p className="muted">Sign in with the username and password your admin gave you.</p>
        {error ? <div role="alert" className="flash err">{error}</div> : null}
        <form action={signIn} className="stack-sm">
          <label className="lbl">
            Username
            <input className="fld" type="text" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
          </label>
          <label className="lbl">
            Password
            <input className="fld" type="password" name="password" autoComplete="current-password" required />
          </label>
          <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
        </form>
        <p className="small muted">Forgot your password? Ask your admin to reset it.</p>
      </div>
    </div>
  );
}
