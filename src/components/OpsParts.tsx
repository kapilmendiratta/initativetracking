import { SubmitButton } from "@/components/SubmitButton";
import { fmtDate } from "@/lib/format";

/** Pieces shared by the Known bugs and Critical issues pages. */

/** One labelled field of an entry. Hidden when empty, unless there is wording for that. */
export function Field({ label, value, empty }: { label: string; value: string | null; empty?: string }) {
  if (!value && !empty) return null;
  return <p className="small pre"><strong>{label}:</strong> {value || <span className="muted">{empty}</span>}</p>;
}

export function Stamp({ e }: { e: { created_by_name: string | null; updated_by_name: string | null; created_at: string; updated_at: string } }) {
  return (
    <p className="tiny muted">
      Added by {e.created_by_name ?? "a former user"} on {fmtDate(e.created_at)}
      {e.updated_at !== e.created_at ? ` · Last updated by ${e.updated_by_name ?? "a former user"} on ${fmtDate(e.updated_at)}` : ""}
    </p>
  );
}

export function EntryActions({
  e, save, remove, canDelete, children,
}: {
  e: { id: string; updated_at: string };
  save: (form: FormData) => Promise<void>;
  remove: (form: FormData) => Promise<void>;
  canDelete: boolean;
  children: React.ReactNode;
}) {
  return (
    <details className="inline no-print">
      <summary className="btn2">Update</summary>
      <form action={save} className="stack-sm">
        <input type="hidden" name="id" value={e.id} />
        <input type="hidden" name="updated_at" value={e.updated_at} />
        {children}
        <div><SubmitButton>Save changes</SubmitButton></div>
      </form>
      {canDelete ? (
        <form action={remove} style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={e.id} />
          <SubmitButton className="btn2 danger" pendingText="Deleting…">Delete entry</SubmitButton>
        </form>
      ) : null}
    </details>
  );
}

export function LoadError({ error }: { error: { code?: string; message: string } }) {
  // PGRST205 / 42P01: the table doesn't exist yet.
  const missing = error.code === "PGRST205" || error.code === "42P01";
  return (
    <div role="alert" className="flash err">
      {missing
        ? "This page needs a database update first. In Supabase, open SQL Editor and run 0003_bugs_and_critical_issues.sql."
        : `The list couldn't be loaded: ${error.message}`}
    </div>
  );
}

export function SensitiveNote() {
  return <p className="tiny muted">Please don&apos;t include patient data, IP addresses, passwords or device configurations.</p>;
}
