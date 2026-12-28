import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { LeaveForm } from "./LeaveForm";
import { cancelLeave, decideLeave } from "./roster-actions";
import { loadRoster, type LoadProblem } from "./roster-data";
import { LEAVE_KINDS, ROSTER_START, type LeaveKind, type Roster, addDays, kindLabel, leaveImpact, plural, rangeText, shortDay, todayIndia } from "./roster-logic";

type Request = {
  id: string; member_id: string; kind: LeaveKind; start_date: string; end_date: string; half_day: boolean; note: string | null;
  status: "pending" | "approved" | "declined" | "cancelled"; decision_note: string | null; decided_by_name: string | null;
};
const COLUMNS = "id, member_id, kind, start_date, end_date, half_day, note, status, decision_note, decided_by_name";
const STATUS = {
  pending: ["warn", "Waiting for approval"], approved: ["ok", "Approved"], declined: ["grey", "Declined"], cancelled: ["grey", "Cancelled"],
} as const;
const BACK = "/roster?tab=leave";

function CancelButton({ id, label, name }: { id: string; label: string; name: string }) {
  return (
    <form action={cancelLeave}>
      <input type="hidden" name="back" value={BACK} />
      <input type="hidden" name="id" value={id} />
      <SubmitButton className="btn2 danger" pendingText="…">{label}<span className="sr-only"> {name}</span></SubmitButton>
    </form>
  );
}

export async function RosterLeave({ me, problem: Problem }: { me: Profile; problem: (p: { error: LoadProblem }) => React.ReactNode }) {
  const manages = me.role !== "member";
  const today = todayIndia();
  const planFrom = today < ROSTER_START ? ROSTER_START : today;
  const year = planFrom.slice(0, 4);
  const max = addDays(planFrom, 400);

  const supabase = await createClient();
  const [{ roster, error }, open, own] = await Promise.all([
    loadRoster(`${year}-01-01`, max),
    manages
      ? supabase.from("leave_requests").select(COLUMNS).in("status", ["pending", "approved"]).gte("end_date", planFrom).order("start_date").limit(500)
      : null,
    supabase.from("leave_requests").select(`${COLUMNS}, member:roster_members!inner(profile_id)`).eq("member.profile_id", me.id)
      .order("start_date", { ascending: false }).limit(100),
  ]);
  const failed = error ?? open?.error ?? own.error;
  if (failed) return <Problem error={failed} />;

  const mine = roster.members.find((m) => m.profile_id === me.id);
  const requests = (open?.data ?? []) as Request[];
  // Requests whose dates have passed still need an answer.
  let waiting = requests.filter((r) => r.status === "pending");
  if (manages) {
    const { data } = await supabase.from("leave_requests").select(COLUMNS).eq("status", "pending").lt("end_date", planFrom).order("start_date");
    waiting = [...((data ?? []) as Request[]), ...waiting];
  }
  const coming = requests.filter((r) => r.status === "approved");
  const myRequests = (own.data ?? []) as unknown as Request[];
  const nameOf = (id: string) => roster.members.find((m) => m.id === id)?.full_name ?? "Former member";

  return (
    <>
      {manages ? (
        <div className="card">
          <h2>Waiting for approval ({waiting.length})</h2>
          {waiting.length === 0 ? <p className="muted small" style={{ marginTop: 8 }}>No requests to answer.</p> : null}
          {waiting.map((r) => <Waiting key={r.id} r={r} roster={roster} name={nameOf(r.member_id)} />)}
        </div>
      ) : null}

      <div className="card stack-sm">
        <h2>{manages ? "Record leave for someone" : "Ask for leave"}</h2>
        {manages ? <p className="small muted">For anyone who told you directly or doesn&apos;t have a login yet. It is approved straight away.</p> : null}
        {!manages && !mine
          ? <p className="flash err">Your login isn&apos;t connected to a name on the roster yet. Ask your manager to connect it under People &amp; setup.</p>
          : <LeaveForm key={requests.length + myRequests.length} roster={roster} ownId={manages ? null : mine!.id} min={ROSTER_START} max={max} />}
      </div>

      {!manages && mine ? (
        <div className="card">
          <h2>My leave</h2>
          {myRequests.length === 0 ? <p className="muted small" style={{ marginTop: 8 }}>You haven&apos;t asked for any leave yet.</p> : null}
          {myRequests.map((r) => {
            const [chip, label] = STATUS[r.status];
            const canCancel = r.status === "pending" || (r.status === "approved" && r.start_date > today);
            return (
              <div key={r.id} className="item spread" style={{ alignItems: "center" }}>
                <div>
                  <strong>{kindLabel(r.kind)}</strong> {rangeText(r)}
                  {r.note ? <p className="small muted">{r.note}</p> : null}
                  {r.decision_note ? <p className="small">{r.decided_by_name ?? "Manager"}: {r.decision_note}</p> : null}
                </div>
                <div className="row-c">
                  <span className={`chip ${chip}`}>{label}</span>
                  {canCancel ? <CancelButton id={r.id} label={r.status === "pending" ? "Withdraw" : "Cancel leave"} name={rangeText(r)} /> : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="card">
        <h2>{manages ? "Approved, now and coming up" : "Who else is away"}</h2>
        {manages ? (
          coming.length === 0 ? <p className="muted small" style={{ marginTop: 8 }}>No approved leave coming up.</p> : coming.map((r) => (
            <div key={r.id} className="item spread" style={{ alignItems: "center" }}>
              <div>
                <strong>{nameOf(r.member_id)}</strong> {kindLabel(r.kind)}, {rangeText(r)}
                {r.note ? <p className="small muted">{r.note}</p> : null}
              </div>
              <CancelButton id={r.id} label="Cancel leave" name={`for ${nameOf(r.member_id)}, ${rangeText(r)}`} />
            </div>
          ))
        ) : <Away roster={roster} from={planFrom} ownId={mine?.id} nameOf={nameOf} />}
      </div>

      {manages ? <YearTotals roster={roster} year={year} /> : null}
    </>
  );
}

function Waiting({ r, roster, name }: { r: Request; roster: Roster; name: string }) {
  const member = roster.members.find((m) => m.id === r.member_id);
  const impact = member ? leaveImpact(roster, member, r.start_date, r.end_date, r.half_day, r.id) : null;
  return (
    <div className="item rs-wait">
      <div>
        <p><strong>{name}</strong> {kindLabel(r.kind)}, {rangeText(r)}{impact ? ` (${plural(impact.days, "working day", "working days")})` : ""}</p>
        {r.note ? <p className="small muted">{r.note}</p> : null}
        {impact?.short.length ? (
          <div className="rs-impact bad">
            <p><strong>If approved, these days need cover:</strong></p>
            <ul>{impact.short.slice(0, 8).map((s) => (
              <li key={s.day}><Link href={`/roster?day=${s.day}`}>{shortDay(s.day)}</Link>: {s.group} would have {s.working} working, {s.needed} needed</li>
            ))}</ul>
          </div>
        ) : impact ? <p className="small rs-fine">The group still has enough people on every day.</p> : null}
      </div>
      <form action={decideLeave} className="row-c">
        <input type="hidden" name="back" value={BACK} />
        <input type="hidden" name="id" value={r.id} />
        <input className="fld" name="decision_note" maxLength={500} placeholder="Reply (optional)" aria-label={`Reply to ${name}`} style={{ width: 200 }} />
        <button className="btn2" name="decision" value="approved">Approve<span className="sr-only"> {name}</span></button>
        <button className="btn2 danger" name="decision" value="declined">Decline<span className="sr-only"> {name}</span></button>
      </form>
    </div>
  );
}

function Away({ roster, from, ownId, nameOf }: { roster: Roster; from: string; ownId?: string; nameOf: (id: string) => string }) {
  const list = roster.leave.filter((l) => l.member_id !== ownId && l.end_date >= from).slice(0, 40);
  if (!list.length) return <p className="muted small" style={{ marginTop: 8 }}>Nobody else has leave coming up.</p>;
  return list.map((l) => (
    <div key={l.id} className="item spread" style={{ alignItems: "center" }}>
      <span><strong>{nameOf(l.member_id)}</strong> {kindLabel(l.kind)}, {rangeText(l)}</span>
      <span className={`chip ${STATUS[l.status][0]}`}>{STATUS[l.status][1]}</span>
    </div>
  ));
}

/** Approved leave per person for the year, counted in working days. */
function YearTotals({ roster, year }: { roster: Roster; year: string }) {
  const rows = roster.members.map((m) => {
    const used: Record<string, number> = {};
    for (const l of roster.leave) {
      if (l.member_id !== m.id || l.status !== "approved") continue;
      const from = l.start_date < `${year}-01-01` ? `${year}-01-01` : l.start_date;
      const to = l.end_date > `${year}-12-31` ? `${year}-12-31` : l.end_date;
      if (from <= to) used[l.kind] = (used[l.kind] ?? 0) + leaveImpact(roster, m, from, to, l.half_day, l.id).days;
    }
    return { m, used, total: Object.values(used).reduce((a, b) => a + b, 0) };
  }).filter((r) => r.total > 0);
  return (
    <div className="card flush">
      <h2>Leave days in {year}</h2>
      {rows.length === 0 ? <p className="empty" style={{ paddingTop: 0 }}>No approved leave in {year} yet.</p> : (
        <div className="tablewrap">
          <table className="t">
            <thead><tr><th scope="col">Name</th>{LEAVE_KINDS.map((k) => <th scope="col" key={k.value}>{k.label}</th>)}<th scope="col">Total</th></tr></thead>
            <tbody>
              {rows.map(({ m, used, total }) => (
                <tr key={m.id}><th scope="row"><strong>{m.full_name}</strong></th>{LEAVE_KINDS.map((k) => <td key={k.value}>{used[k.value] ?? 0}</td>)}<td><strong>{total}</strong></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
