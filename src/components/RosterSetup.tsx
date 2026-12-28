import { SubmitButton } from "@/components/SubmitButton";
import { fmtDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { addMember, removeHoliday, removeMember, removePattern, saveGroup, saveHoliday, saveMember, savePattern } from "./roster-actions";
import { loadRoster, type LoadProblem } from "./roster-data";
import { ROSTER_START, WEEKDAYS, type Group, type Member, type Pattern, centralTimes, indiaTimes, offText, patternOn, shortDay, todayIndia } from "./roster-logic";

const Back = () => <input type="hidden" name="back" value="/roster?tab=setup" />;
type Login = { id: string; full_name: string; username: string };

function LoginSelect({ logins, taken, current }: { logins: Login[]; taken: Set<string>; current?: string | null }) {
  const options = logins.filter((l) => l.id === current || !taken.has(l.id));
  return (
    <label className="lbl">Login <span className="hint">Lets them ask for leave themselves</span>
      <select className="fld" name="profile_id" defaultValue={current ?? ""}>
        <option value="">Not connected</option>
        {current && !options.some((l) => l.id === current) ? <option value={current}>Connected (another manager&apos;s team)</option> : null}
        {options.map((l) => <option key={l.id} value={l.id}>{l.full_name} ({l.username})</option>)}
      </select>
    </label>
  );
}

function PatternFields({ groups, p, from }: { groups: Group[]; p?: Pattern; from: string }) {
  return (
    <>
      <div className="row">
        <label className="lbl" style={{ flexBasis: 150 }}>Group
          <select className="fld" name="group_id" required defaultValue={p?.group_id ?? groups[0]?.id}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <label className="lbl" style={{ flexBasis: 130 }}>Shift start (IST)
          <input className="fld" type="time" name="shift_start" required defaultValue={p?.shift_start.slice(0, 5) ?? "09:30"} />
        </label>
        <label className="lbl" style={{ flexBasis: 130 }}>Shift end (IST)
          <input className="fld" type="time" name="shift_end" required defaultValue={p?.shift_end.slice(0, 5) ?? "19:00"} />
        </label>
        <label className="lbl" style={{ flexBasis: 150 }}>Starting from
          <input className="fld" type="date" name="effective_from" required min={ROSTER_START} defaultValue={from} />
        </label>
      </div>
      <fieldset className="rs-offs">
        <legend>Weekly off</legend>
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <label className="rs-check" key={d}><input type="checkbox" name="off" value={d} defaultChecked={(p?.weekly_off ?? [6, 0]).includes(d)} /> {WEEKDAYS[d]}</label>
        ))}
      </fieldset>
    </>
  );
}

export async function RosterSetup({ problem: Problem }: { problem: (p: { error: LoadProblem }) => React.ReactNode }) {
  const today = todayIndia();
  const from = today < ROSTER_START ? ROSTER_START : today;
  const supabase = await createClient();
  const [{ roster, error }, { data: profiles }] = await Promise.all([
    loadRoster(ROSTER_START, "2099-12-31"),
    supabase.from("profiles").select("id, full_name, username").eq("active", true).neq("role", "admin").order("full_name"),
  ]);
  if (error) return <Problem error={error} />;
  const logins = (profiles ?? []) as Login[];
  const taken = new Set(roster.members.flatMap((m) => (m.profile_id ? [m.profile_id] : [])));
  const isPast = (m: Member) => !!m.last_day && m.last_day < from;
  const current = (m: Member) => patternOn(m, from) ?? m.patterns[0];
  const connected = roster.members.filter((m) => !isPast(m) && m.profile_id).length;
  const active = roster.members.filter((m) => !isPast(m));
  const past = roster.members.filter(isPast);

  const person = (m: Member) => {
    const p = current(m);
    const later = m.patterns.filter((x) => x.effective_from > from && x !== p);
    return (
      <div className="item" key={m.id}>
        <details className="inline rs-person">
          <summary>
            <span><strong>{m.full_name}</strong><span className={`chip ${m.profile_id ? "ok" : "grey"}`}>{m.profile_id ? "Login connected" : "No login"}</span></span>
            <span className="small muted">
              {p ? `${indiaTimes(p)} IST (${centralTimes(p, from)} CT), off ${offText(p.weekly_off)}` : "No shift"}
              {m.last_day ? `, last day ${fmtDate(m.last_day)}` : ""}
            </span>
            <span className="rs-edit">Edit</span>
          </summary>
          <div className="edit-form stack">
            <form action={saveMember} className="stack-sm">
              <Back /><input type="hidden" name="id" value={m.id} />
              <div className="row">
                <label className="lbl">Name<input className="fld" name="full_name" required maxLength={120} defaultValue={m.full_name} /></label>
                <LoginSelect logins={logins} taken={taken} current={m.profile_id} />
                <label className="lbl" style={{ flexBasis: 150 }}>Last day <span className="hint">When they leave the team</span>
                  <input className="fld" type="date" name="last_day" min={ROSTER_START} defaultValue={m.last_day ?? ""} />
                </label>
              </div>
              <div><SubmitButton className="btn2">Save details</SubmitButton></div>
            </form>
            <form action={savePattern} className="stack-sm rs-divide">
              <h3>Change shift, group or weekly off</h3>
              <p className="small muted">The change applies from the date you choose. Earlier days stay as they were.</p>
              <Back /><input type="hidden" name="id" value={m.id} />
              <PatternFields groups={roster.groups} p={p} from={from} />
              <div><SubmitButton className="btn2">Save change</SubmitButton></div>
            </form>
            {later.map((x) => (
              <form action={removePattern} key={x.effective_from} className="row-c small">
                <Back /><input type="hidden" name="id" value={m.id} /><input type="hidden" name="effective_from" value={x.effective_from} />
                <span>From {fmtDate(x.effective_from)}: {roster.groups.find((g) => g.id === x.group_id)?.name}, {indiaTimes(x)} IST, off {offText(x.weekly_off)}</span>
                <SubmitButton className="btn2 danger" pendingText="…">Remove change</SubmitButton>
              </form>
            ))}
            <details className="inline rs-divide">
              <summary className="small rs-link">Added by mistake?</summary>
              <form action={removeMember} className="row-c">
                <Back /><input type="hidden" name="id" value={m.id} />
                <span className="small">This deletes {m.full_name} from every month. For someone leaving the team, set a last day instead.</span>
                <SubmitButton className="btn2 danger" pendingText="Deleting…">Delete from roster</SubmitButton>
              </form>
            </details>
          </div>
        </details>
      </div>
    );
  };

  return (
    <>
      <details className="card inline">
        <summary className="btn">Add a person</summary>
        <form action={addMember} className="stack-sm">
          <Back />
          <div className="row">
            <label className="lbl">Name<input className="fld" name="full_name" required maxLength={120} /></label>
            <LoginSelect logins={logins} taken={taken} />
          </div>
          <PatternFields groups={roster.groups} from={from} />
          <div><SubmitButton>Add to roster</SubmitButton></div>
        </form>
      </details>

      <div className="card">
        <h2>People on the roster ({active.length})</h2>
        <p className="small muted" style={{ marginTop: 4 }}>
          {connected} of {active.length} can ask for leave with their own login. The admin creates logins under Managers &amp; teams; then connect them here with Edit.
        </p>
        {roster.groups.map((g) => {
          const people = active.filter((m) => current(m)?.group_id === g.id);
          return people.length ? <section key={g.id} className="rs-group"><h3>{g.name} ({people.length})</h3>{people.map(person)}</section> : null;
        })}
        {past.length ? <section className="rs-group"><h3>Left the team ({past.length})</h3>{past.map(person)}</section> : null}
      </div>

      <div className="card">
        <h2>Fewest people needed</h2>
        <p className="small muted" style={{ marginTop: 4 }}>A day with fewer people working than this is marked as needing cover.</p>
        {[...roster.groups, null].map((g) => (
          <form action={saveGroup} className="item row" key={g?.id ?? "new"}>
            <Back />{g ? <input type="hidden" name="id" value={g.id} /> : null}
            <label className="lbl">{g ? "Group" : "New group"}<input className="fld" name="name" required maxLength={60} defaultValue={g?.name} /></label>
            {([["min_weekday", "Weekday"], ["min_weekend", "Sat and Sun"], ["min_holiday", "Holiday"]] as const).map(([key, label]) => (
              <label className="lbl" key={key} style={{ flex: "0 1 110px" }}>{label}
                <input className="fld" type="number" name={key} min={0} max={99} required defaultValue={g?.[key] ?? 0} />
              </label>
            ))}
            <SubmitButton className="btn2" pendingText="…">{g ? "Save" : "Add group"}<span className="sr-only"> {g?.name}</span></SubmitButton>
          </form>
        ))}
      </div>

      <div className="card">
        <h2>Holidays</h2>
        <p className="small muted" style={{ marginTop: 4 }}>Everyone due to work is shown as on holiday. On the roster, choose the boxes of the people who will work and set them to Working.</p>
        {Object.entries(roster.holidays).map(([day, name]) => (
          <form action={removeHoliday} className="item spread" style={{ alignItems: "center" }} key={day}>
            <Back /><input type="hidden" name="day" value={day} />
            <span><strong>{name}</strong> <span className="muted">{shortDay(day)}, {day.slice(0, 4)}</span></span>
            <SubmitButton className="btn2 danger" pendingText="…">Remove<span className="sr-only"> {name}</span></SubmitButton>
          </form>
        ))}
        <form action={saveHoliday} className="item row">
          <Back />
          <label className="lbl" style={{ flex: "0 1 170px" }}>Date<input className="fld" type="date" name="day" required min={ROSTER_START} /></label>
          <label className="lbl">Holiday<input className="fld" name="name" required maxLength={80} /></label>
          <SubmitButton className="btn2">Add holiday</SubmitButton>
        </form>
      </div>
    </>
  );
}
