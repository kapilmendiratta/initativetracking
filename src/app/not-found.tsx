import Link from "next/link";

export default function NotFound() {
  return (
    <div className="auth-wrap">
      <div className="card auth-card stack">
        <h1 style={{ fontSize: 22 }}>Page not found</h1>
        <p className="muted">It may have moved, or you may not have access to it.</p>
        <Link className="btn" href="/">Go to my home page</Link>
      </div>
    </div>
  );
}
