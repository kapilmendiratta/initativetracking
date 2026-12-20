import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "./actions";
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
        <div className="row-c">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0F5C63" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <path d="M8 12l3 3 5-6" />
          </svg>
          <h1 style={{ fontSize: 22 }}>Team Tracker</h1>
        </div>
        <p className="muted">Sign in with the email and password your admin gave you.</p>
        {error ? <div role="alert" className="flash err">{error}</div> : null}
        <form action={signIn} className="stack-sm">
          <label className="lbl">
            Work email
            <input className="fld" type="email" name="email" autoComplete="username" required />
          </label>
          <label className="lbl">
            Password
            <input className="fld" type="password" name="password" autoComplete="current-password" required />
          </label>
          <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
        </form>
        <Link href="/forgot-password" className="small">Forgot your password?</Link>
      </div>
    </div>
  );
}
