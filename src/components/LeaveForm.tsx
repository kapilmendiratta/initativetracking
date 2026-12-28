"use client";
import { useState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { saveLeave } from "./roster-actions";
import { LEAVE_KINDS, type Roster, kindLabel, leaveImpact, plural, rangeText, shortDay } from "./roster-logic";

/** Leave form that shows, before sending, what the dates would do to the group's cover. */
export function LeaveForm({ roster, ownId, min, max }: { roster: Roster; ownId: string | null; min: string; max: string }) {
  const [memberId, setMemberId] = useState(ownId ?? "");
  const [kind, setKind] = useState("PTO");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [half, setHalf] = useState(false);

  const member = roster.members.find((m) => m.id === memberId);
  const last = half ? from : to || from;
  const ready = member && from >= min && last >= from && last <= max && Date.parse(last) - Date.parse(from) <= 92 * 86400000;
  const impact = ready ? leaveImpact(roster, member, from, last, half) : null;
  const nameOf = (id: string) => roster.members.find((m) => m.id === id)?.full_name ?? "Someone";

  return (
    <form action={saveLeave} className="stack-sm">
      <input type="hidden" name="back" value="/roster?tab=leave" />
      {ownId ? <input type="hidden" name="member_id" value={ownId} /> : null}
      <div className="row">
        {ownId ? null : (
          <label className="lbl">Team member
            <select className="fld" name="member_id" required value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              <option value="">Choose a person</option>
              {roster.groups.map((g) => (
                <optgroup key={g.id} label={g.name}>
                  {roster.members.filter((m) => m.patterns[m.patterns.length - 1]?.group_id === g.id).map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        )}
        <label className="lbl" style={{ flexBasis: 140 }}>Type
          <select className="fld" name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            {LEAVE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </label>
        <label className="lbl" style={{ flexBasis: 150 }}>First day
          <input className="fld" type="date" name="start_date" required min={min} max={max} value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        {half ? null : (
          <label className="lbl" style={{ flexBasis: 150 }}>Last day
            <input className="fld" type="date" name="end_date" required min={from || min} max={max} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        )}
      </div>
      <label className="rs-check"><input type="checkbox" name="half_day" checked={half} onChange={(e) => setHalf(e.target.checked)} /> Half day</label>
      <label className="lbl">Note <span className="hint">Optional. {ownId ? "Only you, managers and the admin can read it" : "Only the person, managers and the admin can read it"}. Please leave out medical details</span>
        <input className="fld" name="note" maxLength={500} />
      </label>
      <div role="status">
        {impact ? (
          <div className={`rs-impact ${impact.short.length ? "bad" : ""}`}>
            <p>
              <strong>{impact.days === 0 ? "No working days on these dates." : `${plural(impact.days, "working day", "working days")} of ${kind === "SL" ? "sick leave" : kindLabel(kind).replace("Comp", "comp")}.`}</strong>{" "}
              {impact.days === 0 ? "" : impact.short.length ? "These days would need cover:" : "The group still has enough people on every day."}
            </p>
            {impact.short.length ? (
              <ul>{impact.short.slice(0, 6).map((s) => <li key={s.day}>{shortDay(s.day)}: {s.group} would have {s.working} working, {s.needed} needed</li>)}
                {impact.short.length > 6 ? <li>and {plural(impact.short.length - 6, "more day", "more days")}</li> : null}</ul>
            ) : null}
            {impact.alsoAway.length ? (
              <p>Also away in the group: {impact.alsoAway.map((l) => `${nameOf(l.member_id)} (${rangeText(l)}${l.status === "pending" ? ", waiting" : ""})`).join("; ")}</p>
            ) : null}
          </div>
        ) : null}
      </div>
      <div><SubmitButton pendingText={ownId ? "Sending…" : "Saving…"}>{ownId ? "Send request" : "Save leave"}</SubmitButton></div>
    </form>
  );
}
