import Link from "next/link";
import type { Profile } from "@/lib/types";
import { ROLE_LABEL } from "@/lib/constants";
import { avatarColor, initials } from "@/lib/format";
import { signOut } from "@/app/login/actions";
import { BrandMark } from "./BrandMark";

// Shared pages: everyone with a login sees these.
const OPS_NAV = [
  { href: "/roster", label: "Roster & leave" },
  { href: "/critical-issues", label: "Critical issues" },
  { href: "/bugs", label: "Known bugs" },
];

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
        <Link href="/" className="brand" aria-label="Home">
          <BrandMark />
        </Link>
        <div className="row-c topbar-actions">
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
          {[...NAV[me.role], ...OPS_NAV].map((n) => (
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
