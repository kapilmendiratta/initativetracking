import Link from "next/link";
import { sendReset } from "@/app/login/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Flash } from "@/components/Flash";

export default async function ForgotPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return (
    <div className="auth-wrap">
      <div className="card auth-card stack">
        <h1 style={{ fontSize: 22 }}>Reset your password</h1>
        <p className="muted">We&apos;ll email you a link to choose a new password.</p>
        <Flash sp={sp} />
        <form action={sendReset} className="stack-sm">
          <label className="lbl">
            Work email
            <input className="fld" type="email" name="email" autoComplete="username" required />
          </label>
          <SubmitButton pendingText="Sending…">Send reset link</SubmitButton>
        </form>
        <Link href="/login" className="small">Back to sign in</Link>
      </div>
    </div>
  );
}
