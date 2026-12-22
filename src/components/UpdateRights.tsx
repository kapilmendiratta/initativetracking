import { SubmitButton } from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { setUpdateRights } from "./ops-rights-actions";

/** Lets the admin (everyone) and managers (their own team) choose who can update the shared lists. */
export async function UpdateRights({ me, back }: { me: Profile; back: "/bugs" | "/critical-issues" }) {
  if (me.role === "member") return null;
  const supabase = await createClient();
  let query = supabase.from("profiles").select("id, full_name, job_title").eq("role", "member").eq("active", true).order("full_name");
  if (me.role === "manager") query = query.eq("manager_id", me.id);
  const [{ data: people }, { data: editors }] = await Promise.all([query, supabase.from("ops_editors").select("member_id")]);
  const allowed = new Set((editors ?? []).map((e) => e.member_id as string));
  const list = people ?? [];
  const count = list.filter((p) => allowed.has(p.id)).length;

  return (
    <details className="card inline no-print">
      <summary className="btn2">Who can update ({count} of {list.length} team members)</summary>
      <p className="small muted">
        Everyone with a login can view Known bugs and Critical issues. Managers and the admin can always update them. Choose which{" "}
        {me.role === "admin" ? "team members" : "of your team members"} can too. It covers both lists.
      </p>
      {list.length === 0 ? <p className="muted small" style={{ marginTop: 10 }}>No team members yet.</p> : null}
      {list.map((p) => {
        const on = allowed.has(p.id);
        return (
          <form action={setUpdateRights} className="item spread" style={{ alignItems: "center" }} key={p.id}>
            <input type="hidden" name="member_id" value={p.id} />
            <input type="hidden" name="on" value={on ? "false" : "true"} />
            <input type="hidden" name="back" value={back} />
            <span>
              <strong>{p.full_name}</strong> <span className="tiny muted">{p.job_title}</span>
            </span>
            <span className="row-c">
              <span className={`chip ${on ? "ok" : "grey"}`}>{on ? "Can update" : "View only"}</span>
              <SubmitButton className="btn2">
                {on ? "Remove rights" : "Give update rights"}<span className="sr-only"> for {p.full_name}</span>
              </SubmitButton>
            </span>
          </form>
        );
      })}
    </details>
  );
}
