"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="auth-wrap">
      <div className="card auth-card stack">
        <h1 style={{ fontSize: 22 }}>Something went wrong</h1>
        <p className="muted">
          Please try again. If this is a new setup, check the Supabase environment variables in Vercel (see the README).
          {error.digest ? ` Reference: ${error.digest}` : ""}
        </p>
        <button className="btn" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}
