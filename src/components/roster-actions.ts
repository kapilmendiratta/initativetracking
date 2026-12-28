"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { optStr, str, withFlash } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { loadRoster } from "./roster-data";
import { LEAVE_KINDS, ROSTER_START, isRealDate, kindLabel, leaveImpact, plural, rangeText, shortDay, todayIndia } from "./roster-logic";

type Problem = { code?: string; message: string } | null;

function done(form: FormData, error: Problem | string, msg: string): never {
  const asked = str(form, "back");
  const back = asked === "/roster" || asked.startsWith("/roster?") ? asked : "/roster";
  revalidatePath("/roster");
  redirect(withFlash(back, error ? { error: typeof error === "string" ? error : friendly(error) } : { msg }));
}

function friendly(e: { code?: string; message: string }) {
  if (e.code === "23505") {
    if (e.message.includes("profile_id")) return "That login is already connected to someone else on the roster.";
    if (e.message.includes("roster_groups")) return "There is already a group with that name.";
    return "That is already on the roster.";
  }
  if (e.code === "42501") return "You don't have access to change this.";
  return e.message;
}

/** A change that touched no rows didn't happen, even without an error. */
function check(res: { data: unknown[] | null; error: Problem }, missing = "That entry wasn't found. It may have been changed by someone else."): Problem | string {
  return res.error ?? (res.data?.length ? null : missing);
}

const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

function readPattern(form: FormData) {
  const from = str(form, "effective_from");
  const start = str(form, "shift_start");
  const end = str(form, "shift_end");
  const group = str(form, "group_id");
  const off = [...new Set(form.getAll("off").map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  if (!isRealDate(from) || from < ROSTER_START) return { error: "Choose a start date from January 1, 2027 onwards." } as const;
  if (!isTime(start) || !isTime(end)) return { error: "Enter the shift start and end time." } as const;
  if (!group) return { error: "Choose a group." } as const;
  if (off.length === 7) return { error: "Leave at least one working day in the week." } as const;
  return { from, start, end, group, off } as const;
}

// ---- Leave -----------------------------------------------------------------

export async function saveLeave(form: FormData) {
  const me = await requireRole();
  const manages = me.role !== "member";
  const kind = str(form, "kind");
  const half = form.get("half_day") === "on";
  const from = str(form, "start_date");
  const to = half ? from : str(form, "end_date") || from;
  const memberId = str(form, "member_id");

  if (!LEAVE_KINDS.some((k) => k.value === kind)) done(form, "Choose the type of leave.", "");
  if (!isRealDate(from) || !isRealDate(to)) done(form, "Choose the leave dates.", "");
  if (from < ROSTER_START) done(form, "The roster starts on January 1, 2027. Choose a later date.", "");
  if (to < from) done(form, "The last day can't be before the first day.", "");
  if (Date.parse(to) - Date.parse(from) > 92 * 86400000) done(form, "One request can cover up to 3 months. Split longer leave into two.", "");
  if (!manages && kind !== "SL" && from < todayIndia()) done(form, "Only sick leave can be entered for past dates. Ask your manager to record this one.", "");

  const { roster, error: loadError } = await loadRoster(from, to);
  if (loadError) done(form, loadError, "");
  const member = roster.members.find((m) => m.id === memberId);
  if (!member || (!manages && member.profile_id !== me.id)) done(form, "You can only ask for leave for yourself.", "");
  const { days } = leaveImpact(roster, member!, from, to, half);
  if (days === 0) done(form, "Those dates have no working days to take as leave. They are already days off or on leave.", "");

  const supabase = await createClient();
  const { error } = await supabase.from("leave_requests").insert({
    member_id: memberId, kind, start_date: from, end_date: to, half_day: half, note: optStr(form, "note"),
    status: manages ? "approved" : "pending",
  });
  const what = `${kindLabel(kind)}, ${rangeText({ start_date: from, end_date: to, half_day: half })}`;
  done(form, error, manages
    ? `Leave saved for ${member!.full_name}: ${what}.`
    : `Request sent: ${what} (${plural(days, "working day", "working days")}). It shows on the roster as waiting for approval.`);
}

export async function decideLeave(form: FormData) {
  await requireRole("manager", "admin");
  const approve = str(form, "decision") === "approved";
  const supabase = await createClient();
  const res = await supabase.from("leave_requests")
    .update({ status: approve ? "approved" : "declined", decision_note: optStr(form, "decision_note") })
    .eq("id", str(form, "id")).eq("status", "pending").select("id");
  done(form, check(res, "This request was already answered or withdrawn."), approve ? "Leave approved. The roster is updated." : "Leave declined.");
}

export async function cancelLeave(form: FormData) {
  await requireRole();
  const supabase = await createClient();
  const res = await supabase.from("leave_requests").update({ status: "cancelled" })
    .eq("id", str(form, "id")).in("status", ["pending", "approved"]).select("id");
  done(form, check(res, "This leave was already closed."), "Leave cancelled. The roster is updated.");
}

// ---- Roster changes (managers and the admin) -------------------------------

export async function setDay(form: FormData) {
  await requireRole("manager", "admin");
  const member_id = str(form, "member_id");
  const day = str(form, "day");
  const code = str(form, "code");
  if (!isRealDate(day) || day < ROSTER_START) done(form, "Choose a day from January 1, 2027 onwards.", "");
  const supabase = await createClient();
  if (code === "usual") {
    const { error } = await supabase.from("roster_days").delete().eq("member_id", member_id).eq("day", day);
    done(form, error, `${shortDay(day)} is back to the usual pattern.`);
  }
  const { error } = await supabase.from("roster_days").upsert({ member_id, day, code });
  done(form, error, `${shortDay(day)} changed.`);
}

export async function addMember(form: FormData) {
  await requireRole("manager", "admin");
  const p = readPattern(form);
  if ("error" in p) done(form, p.error!, "");
  const name = str(form, "full_name");
  if (!name) done(form, "Enter the person's name.", "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_roster_member", {
    p_name: name, p_profile: optStr(form, "profile_id"), p_group: p.group, p_from: p.from, p_start: p.start, p_end: p.end, p_off: p.off,
  });
  done(form, error, `${name} is on the roster from ${shortDay(p.from!)}.`);
}

export async function saveMember(form: FormData) {
  await requireRole("manager", "admin");
  const full_name = str(form, "full_name");
  const last_day = optStr(form, "last_day");
  if (!full_name) done(form, "Enter the person's name.", "");
  if (last_day && !isRealDate(last_day)) done(form, "Choose a valid last day.", "");
  const supabase = await createClient();
  const res = await supabase.from("roster_members")
    .update({ full_name, last_day, profile_id: optStr(form, "profile_id") }).eq("id", str(form, "id")).select("id");
  done(form, check(res), `${full_name} saved.`);
}

export async function removeMember(form: FormData) {
  await requireRole("manager", "admin");
  const supabase = await createClient();
  const res = await supabase.from("roster_members").delete().eq("id", str(form, "id")).select("id");
  if (res.error?.code === "23503") done(form, "This person has leave on record, so they can't be deleted. Set their last day instead.", "");
  done(form, check(res), "Removed from the roster.");
}

export async function savePattern(form: FormData) {
  await requireRole("manager", "admin");
  const p = readPattern(form);
  if ("error" in p) done(form, p.error!, "");
  const supabase = await createClient();
  const { error } = await supabase.from("roster_patterns").upsert({
    member_id: str(form, "id"), effective_from: p.from, group_id: p.group, shift_start: p.start, shift_end: p.end, weekly_off: p.off,
  });
  done(form, error, `Change saved. It applies from ${shortDay(p.from!)}.`);
}

export async function removePattern(form: FormData) {
  await requireRole("manager", "admin");
  const supabase = await createClient();
  const { count } = await supabase.from("roster_patterns").select("*", { count: "exact", head: true }).eq("member_id", str(form, "id"));
  if ((count ?? 0) < 2) done(form, "A person needs at least one shift pattern.", "");
  const res = await supabase.from("roster_patterns").delete()
    .eq("member_id", str(form, "id")).eq("effective_from", str(form, "effective_from")).select("member_id");
  done(form, check(res), "Change removed.");
}

export async function saveGroup(form: FormData) {
  await requireRole("manager", "admin");
  const fields = { name: str(form, "name"), min_weekday: Number(str(form, "min_weekday")), min_weekend: Number(str(form, "min_weekend")), min_holiday: Number(str(form, "min_holiday")) };
  if (!fields.name) done(form, "Enter the group's name.", "");
  if ([fields.min_weekday, fields.min_weekend, fields.min_holiday].some((n) => !Number.isInteger(n) || n < 0 || n > 99)) {
    done(form, "Enter each minimum as a whole number from 0 to 99.", "");
  }
  const supabase = await createClient();
  const id = str(form, "id");
  if (!id) {
    const { error } = await supabase.from("roster_groups").insert(fields);
    done(form, error, `${fields.name} added.`);
  }
  done(form, check(await supabase.from("roster_groups").update(fields).eq("id", id).select("id")), `${fields.name} saved.`);
}

export async function saveHoliday(form: FormData) {
  await requireRole("manager", "admin");
  const day = str(form, "day");
  const name = str(form, "name");
  if (!isRealDate(day) || day < ROSTER_START || !name) done(form, "Enter the holiday's date and name.", "");
  const supabase = await createClient();
  const { error } = await supabase.from("roster_holidays").upsert({ day, name });
  done(form, error, `${name} added on ${shortDay(day)}.`);
}

export async function removeHoliday(form: FormData) {
  await requireRole("manager", "admin");
  const supabase = await createClient();
  done(form, check(await supabase.from("roster_holidays").delete().eq("day", str(form, "day")).select("day")), "Holiday removed.");
}
