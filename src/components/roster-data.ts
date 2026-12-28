import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { DayCode, Group, Leave, Member, Pattern, Roster } from "./roster-logic";

export type LoadProblem = { code?: string; message: string };
const PAGE = 1000;

/** Everything needed to work out the roster between two dates. */
export async function loadRoster(from: string, to: string): Promise<{ roster: Roster; error: LoadProblem | null }> {
  const supabase = await createClient();

  // The database returns at most 1,000 rows at a time, and a long range can hold more one-day changes than that.
  async function loadChanges() {
    const rows: { member_id: string; day: string; code: DayCode }[] = [];
    for (let start = 0; ; start += PAGE) {
      const { data, error } = await supabase.from("roster_days").select("member_id, day, code")
        .gte("day", from).lte("day", to).order("day").order("member_id").range(start, start + PAGE - 1);
      if (error) return { rows, error };
      rows.push(...((data ?? []) as typeof rows));
      if (!data || data.length < PAGE) return { rows, error: null };
    }
  }

  const [g, m, h, c, l] = await Promise.all([
    supabase.from("roster_groups").select("*").order("sort").order("name"),
    supabase.from("roster_members")
      .select("id, full_name, profile_id, sort, last_day, patterns:roster_patterns(effective_from, group_id, shift_start, shift_end, weekly_off)")
      .order("sort").order("full_name"),
    supabase.from("roster_holidays").select("day, name").gte("day", from).lte("day", to).order("day"),
    loadChanges(),
    supabase.rpc("roster_leave", { from_day: from, to_day: to }),
  ]);

  const members = ((m.data ?? []) as (Omit<Member, "patterns"> & { patterns: Pattern[] })[]).map((x) => ({
    ...x,
    patterns: [...x.patterns].sort((a, b) => a.effective_from.localeCompare(b.effective_from)),
  }));
  return {
    roster: {
      groups: (g.data ?? []) as Group[],
      members,
      holidays: Object.fromEntries((h.data ?? []).map((x) => [x.day as string, x.name as string])),
      changes: Object.fromEntries(c.rows.map((x) => [`${x.member_id}|${x.day}`, x.code])),
      leave: (l.data ?? []) as Leave[],
    },
    error: g.error ?? m.error ?? h.error ?? c.error ?? l.error,
  };
}
