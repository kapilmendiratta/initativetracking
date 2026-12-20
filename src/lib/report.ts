import "server-only";
import { getTeam, loadYear, completedIn } from "@/lib/data";
import { monthOf } from "@/lib/format";

/** Leadership report data: highlights and per-person totals for months [from..to] of a year. Never includes ratings. */
export async function buildReport(managerId: string, year: number, from: number, to: number) {
  const team = await getTeam(managerId);
  const { activities, notes, recs } = await loadYear(team.map((p) => p.id), year);
  const inRange = (d: string) => {
    const m = monthOf(d);
    return m >= from && m <= to;
  };
  const acts = activities.filter((a) => inRange(a.activity_date));
  const nameOf = (id: string) => team.find((p) => p.id === id)?.full_name ?? "—";
  const highlights = acts
    .filter((a) => a.is_highlight)
    .sort((a, b) => a.activity_date.localeCompare(b.activity_date))
    .map((a) => ({ ...a, who: nameOf(a.member_id) }));
  const summary = team.map((p) => {
    const mine = acts.filter((a) => a.member_id === p.id);
    return {
      id: p.id,
      name: p.full_name,
      title: p.job_title ?? "",
      activities: mine.length,
      highlights: mine.filter((a) => a.is_highlight).length,
      training: recs.filter((r) => r.member_id === p.id && r.kind === "training" && completedIn(r, year) && (!r.completed_at || inRange(r.completed_at))).length,
      oneOnOnes: notes.filter((n) => n.member_id === p.id && inRange(n.meeting_date)).length,
    };
  });
  return { team, highlights, summary };
}

export function pickRange(fromRaw?: string, toRaw?: string) {
  const f = Number(fromRaw);
  const t = Number(toRaw);
  const from = Number.isInteger(f) && f >= 0 && f <= 11 ? f : 0;
  const to = Number.isInteger(t) && t >= 0 && t <= 11 ? t : 11;
  return from <= to ? { from, to } : { from: to, to: from };
}
