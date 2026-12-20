import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Activity, OneOnOne, Profile, Recommendation } from "@/lib/types";
import { yearRange } from "@/lib/format";

export async function getTeam(managerId: string): Promise<Profile[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("manager_id", managerId)
    .eq("role", "member")
    .order("full_name");
  return (data ?? []) as Profile[];
}

/** Everything for the given people in one review year. RLS limits rows to what the caller may see. */
export async function loadYear(memberIds: string[], year: number) {
  const empty = { activities: [] as Activity[], notes: [] as OneOnOne[], recs: [] as Recommendation[] };
  if (memberIds.length === 0) return empty;
  const supabase = await createClient();
  const { from, to } = yearRange(year);
  const [a, n, r] = await Promise.all([
    supabase.from("activities").select("*").in("member_id", memberIds).gte("activity_date", from).lte("activity_date", to)
      .order("activity_date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("one_on_ones").select("*").in("member_id", memberIds).gte("meeting_date", from).lte("meeting_date", to)
      .order("meeting_date", { ascending: false }),
    // Recommendations aren't tied to one year: show all, newest first.
    supabase.from("recommendations").select("*").in("member_id", memberIds).order("created_at", { ascending: false }),
  ]);
  return {
    activities: (a.data ?? []) as Activity[],
    notes: (n.data ?? []) as OneOnOne[],
    recs: (r.data ?? []) as Recommendation[],
  };
}

/** Was this recommendation's training completed in the given year? */
export function completedIn(r: Recommendation, year: number) {
  return r.status === "completed" && (r.completed_at ? r.completed_at.startsWith(String(year)) : r.created_at.startsWith(String(year)));
}
