import Link from "next/link";
import type { Profile } from "@/lib/types";
import { ROLE_LABEL } from "@/lib/constants";
import { avatarColor, initials } from "@/lib/format";
import { signOut } from "@/app/login/actions";

const NAV: Record<Profile["role"], { href: string; label: string }[]> = {
  admin: [{ href: "/admin", label: "Managers & teams" }],
  manager: [
    { href: "/team", label: "My team" },
    { href: "/team/report", label: "Leadership report" },
  ],
  member: [
    { href: "/me", label: "My activities" },
    { href: "/me/feedback", label: "Feedback & training" },
    { href: "/me/summary", label: "Yearly summary" },
  ],
};

export function AppShell({ me, active, children }: { me: Profile; active: string; children: React.ReactNode }) {
  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7FD1C7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <path d="M8 12l3 3 5-6" />
          </svg>
          Team Tracker
        </Link>
        <div className="row-c">
          <Link href="/account" className="linkbtn">Account</Link>
          <form action={signOut}>
            <button className="linkbtn" type="submit">Sign out</button>
          </form>
        </div>
      </header>
      <div className="layout">
        <nav className="sidenav" aria-label="Main">
          <div className="me">
            <div className="av" style={{ background: avatarColor(me.id) }}>{initials(me.full_name)}</div>
            <div>
              <div style={{ fontWeight: 600 }}>{me.full_name}</div>
              <div className="tiny muted">{me.job_title || ROLE_LABEL[me.role]}</div>
            </div>
          </div>
          {NAV[me.role].map((n) => (
            <Link key={n.href} href={n.href} aria-current={active === n.href ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
          <div className="foot">Review year runs January to December.</div>
        </nav>
        <main>{children}</main>
      </div>
    </>
  );
}
