"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { cancelLeave, decideLeave, saveLeave, setDay } from "./roster-actions";
import {
  LEAVE_KINDS, type DayState, type Member, type Roster, WEEKDAYS, centralTimes, coverOn, dayState, indiaTimes, kindLabel, patternOn, rangeText, shortDay, weekday,
} from "./roster-logic";

/** The short code, colour and full wording for one cell. */
function cellOf(s: DayState | null) {
  if (!s) return { code: "", cls: "none", text: "Not on the roster" };
  if (s.leave) {
    const waiting = s.leave.status === "pending";
    return {
      code: s.leave.half_day ? "½" : s.leave.kind,
      cls: waiting ? "wait" : `lv ${s.leave.kind}`,
      text: `${kindLabel(s.leave.kind)}${s.leave.half_day ? ", half day" : ""}${waiting ? ", waiting for approval" : ""}`,
    };
  }
  if (s.plan === "off") return { code: "WO", cls: "off", text: "Weekly off" };
  if (s.plan === "holiday") return { code: "H", cls: "hol", text: "Holiday" };
  return s.extra ? { code: "W", cls: "extra", text: "Working on a day off or holiday" } : { code: "", cls: "work", text: "Working" };
}

const LEGEND = [
  ["work", "", "Working"], ["extra", "W", "Working on a day off or holiday"], ["off", "WO", "Weekly off"], ["hol", "H", "Holiday"],
  ["lv PTO", "PTO", "PTO"], ["lv SL", "SL", "Sick leave"], ["lv CO", "CO", "Comp off"], ["wait", "PTO", "Waiting for approval"], ["lv PTO", "½", "Half day"],
];

export function RosterGrid({
  roster, days, title, today, picked, dayHrefs, back, canEdit, mineId,
}: {
  roster: Roster; days: string[]; title: string; today: string; picked: string | null; dayHrefs: Record<string, string>; back: string; canEdit: boolean; mineId: string | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<{ m: Member; day: string } | null>(null);
  const close = () => dialog.current?.close();

  // Someone who moves group during the month is listed under each group, for the days they are in it.
  const sections = roster.groups.map((g) => ({
    g, people: roster.members.filter((m) => days.some((d) => patternOn(m, d)?.group_id === g.id)),
  })).filter((x) => x.people.length);
  const inGroup = (m: Member, gid: string) => patternOn(m, days.find((d) => patternOn(m, d)?.group_id === gid)!)!;
  const clockChanges = sections.some((x) => x.people.some((m) => {
    const p = inGroup(m, x.g.id);
    return centralTimes(p, days[0]) !== centralTimes(p, days[days.length - 1]);
  }));

  function download() {
    const safe = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const lines = [["Group", "Name", "Shift IST", "Shift CT", ...days.map((d) => `${d} ${WEEKDAYS[weekday(d)]}`)]];
    for (const { g, people } of sections) {
      for (const m of people) {
        const p = inGroup(m, g.id);
        lines.push([g.name, m.full_name, indiaTimes(p), centralTimes(p, days[0]), ...days.map((d) => {
          const s = dayState(roster, m, d);
          if (!s || s.pattern.group_id !== g.id) return "";
          return s.leave || s.plan !== "work" ? cellOf(s).text : "Working";
        })]);
      }
      lines.push([g.name, "Number working", "", "", ...days.map((d) => String(coverOn(roster, g, d).working))]);
    }
    const url = URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.map(safe).join(",")).join("\r\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `roster-${days[0].slice(0, 7)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const state = open ? dayState(roster, open.m, open.day) : null;

  return (
    <div className="rs-panel">
      <div className="rs-scroll" tabIndex={0} role="region" aria-label={`Roster for ${title}`}>
        <table className="rs-grid">
          <thead>
            <tr>
              <th scope="col" className="who">Team member</th>
              {days.map((d) => {
                const w = weekday(d);
                const cls = [w === 0 || w === 6 ? "we" : "", d === today ? "today" : "", d === picked ? "picked" : ""].join(" ");
                return (
                  <th scope="col" key={d} className={cls}>
                    <Link href={dayHrefs[d]} scroll={false} title={`${shortDay(d)}${roster.holidays[d] ? `, ${roster.holidays[d]}` : ""}: see who is working`}>
                      <span>{WEEKDAYS[w].slice(0, 2)}</span>{Number(d.slice(8))}
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          {sections.map(({ g, people }) => (
            <tbody key={g.id}>
              <tr className="grp"><th scope="rowgroup" className="who">{g.name}</th><td colSpan={days.length} /></tr>
              {people.map((m) => {
                const p = inGroup(m, g.id);
                return (
                  <tr key={m.id} className={m.id === mineId ? "mine" : undefined}>
                    <th scope="row" className="who">
                      {m.full_name}{m.id === mineId ? " (you)" : ""}
                      <span>{indiaTimes(p)} IST<i> / {centralTimes(p, days[0])} CT</i></span>
                    </th>
                    {days.map((d) => {
                      const s = dayState(roster, m, d);
                      const here = s && s.pattern.group_id === g.id ? s : null;
                      const c = cellOf(here);
                      const label = `${m.full_name}, ${shortDay(d)}: ${c.text}`;
                      return (
                        <td key={d} className={d === today ? "today" : undefined}>
                          {canEdit && here ? (
                            <button type="button" className={`rs-c ${c.cls}`} title={label} aria-label={label}
                              onClick={() => { setOpen({ m, day: d }); dialog.current?.showModal(); }}>{c.code}</button>
                          ) : (
                            <span className={`rs-c ${c.cls}`} title={here ? label : undefined}><span aria-hidden="true">{c.code}</span><span className="sr-only">{c.text}</span></span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr className="sum">
                <th scope="row" className="who">Number working</th>
                {days.map((d) => {
                  const c = coverOn(roster, g, d);
                  return <td key={d} className={c.short ? "short" : undefined} title={`${shortDay(d)}: ${c.working} working, ${c.needed} needed`}>{c.working}{c.short ? <span className="sr-only"> needs cover</span> : null}</td>;
                })}
              </tr>
            </tbody>
          ))}
        </table>
      </div>
      <div className="rs-foot">
        <ul className="rs-legend" aria-label="What the codes mean">
          {LEGEND.map(([cls, code, text]) => <li key={text}><span className={`rs-c ${cls}`} aria-hidden="true">{code}</span>{text}</li>)}
          <li><span className="rs-c shortkey" aria-hidden="true">2</span>Fewer working than needed</li>
        </ul>
        <div className="row-c no-print">
          <button type="button" className="btn2" onClick={download}>Download for Excel</button>
          <button type="button" className="btn2" onClick={() => window.print()}>Print</button>
        </div>
      </div>
      <p className="rs-tip no-print">
        Choose a date to see who is working and who could cover.{canEdit ? " Choose any box to change that day or record leave." : ""}
        {clockChanges ? " US clocks change this month, so CT times are for the first of the month. Choose a date for its exact times." : ""}
      </p>

      {canEdit ? (
        <dialog ref={dialog} className="rs-dialog" aria-labelledby="rs-dialog-title" onClick={(e) => { if (e.target === dialog.current) close(); }}>
          {open && state ? (
            <div className="stack" key={`${open.m.id}|${open.day}`}>
              <div className="spread" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
                <div>
                  <h2 id="rs-dialog-title">{open.m.full_name}</h2>
                  <p className="small muted">{shortDay(open.day)}: {cellOf(state).text}</p>
                </div>
                <button type="button" className="btn2" onClick={close}>Close</button>
              </div>

              {state.leave ? (
                <div className="stack-sm">
                  <p className="small"><strong>{kindLabel(state.leave.kind)}</strong> {rangeText(state.leave)}</p>
                  {state.leave.status === "pending" ? (
                    <form action={decideLeave} onSubmit={close} className="row-c">
                      <input type="hidden" name="back" value={back} />
                      <input type="hidden" name="id" value={state.leave.id} />
                      <button className="btn" name="decision" value="approved">Approve</button>
                      <button className="btn2 danger" name="decision" value="declined">Decline</button>
                    </form>
                  ) : (
                    <form action={cancelLeave} onSubmit={close}>
                      <input type="hidden" name="back" value={back} />
                      <input type="hidden" name="id" value={state.leave.id} />
                      <SubmitButton className="btn2 danger" pendingText="Cancelling…">Cancel this leave</SubmitButton>
                    </form>
                  )}
                </div>
              ) : (
                <>
                  <form action={setDay} onSubmit={close} className="stack-sm">
                    <h3>Change this day</h3>
                    <input type="hidden" name="back" value={back} />
                    <input type="hidden" name="member_id" value={open.m.id} />
                    <input type="hidden" name="day" value={open.day} />
                    <div className="row-c">
                      {state.plan !== "work" ? <button className="btn2" name="code" value="work">Working</button> : null}
                      {state.plan !== "off" ? <button className="btn2" name="code" value="off">Weekly off</button> : null}
                      {state.plan !== "holiday" ? <button className="btn2" name="code" value="holiday">Holiday</button> : null}
                      {roster.changes[`${open.m.id}|${open.day}`] ? <button className="btn2" name="code" value="usual">Back to usual</button> : null}
                    </div>
                  </form>
                  {state.plan === "work" ? (
                    <form action={saveLeave} onSubmit={close} className="stack-sm rs-divide">
                      <h3>Record leave</h3>
                      <input type="hidden" name="back" value={back} />
                      <input type="hidden" name="member_id" value={open.m.id} />
                      <input type="hidden" name="start_date" value={open.day} />
                      <div className="row">
                        <label className="lbl" style={{ flexBasis: 130 }}>Type
                          <select className="fld" name="kind">{LEAVE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
                        </label>
                        <label className="lbl" style={{ flexBasis: 150 }}>Last day
                          <input className="fld" type="date" name="end_date" min={open.day} defaultValue={open.day} required />
                        </label>
                      </div>
                      <label className="rs-check"><input type="checkbox" name="half_day" /> Half day, {shortDay(open.day)} only</label>
                      <div><SubmitButton>Save leave</SubmitButton></div>
                    </form>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
        </dialog>
      ) : null}
    </div>
  );
}
