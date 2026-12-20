"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isDate, optStr, safePath, safeUrl, str, today, withFlash } from "@/lib/format";
import { CATEGORIES } from "@/lib/constants";

function backTo(form: FormData) {
  return safePath(str(form, "back"), "/team");
}

function done(form: FormData, error: { message: string } | null, msg: string, noRows = false): never {
  revalidatePath("/team", "layout");
  const back = backTo(form);
  if (error) redirect(withFlash(back, { error: error.message }));
  if (noRows) redirect(withFlash(back, { error: "That item wasn't found or you can't change it." }));
  redirect(withFlash(back, { msg }));
}

function activityFields(form: FormData) {
  const title = str(form, "title");
  const activity_date = str(form, "activity_date");
  const category = str(form, "category");
  if (!title || !isDate(activity_date) || !CATEGORIES.includes(category as never)) return null;
  return {
    title,
    activity_date,
    category,
    description: str(form, "description"),
    impact: str(form, "impact"),
    related_project: optStr(form, "related_project"),
    evidence_url: safeUrl(optStr(form, "evidence_url")),
  };
}

// ---------- Activities ----------
export async function addActivityFor(form: FormData) {
  await requireRole("manager");
  const fields = activityFields(form);
  if (!fields) redirect(withFlash(backTo(form), { error: "Fill in the title, date and category." }));
  const supabase = await createClient();
  const { error } = await supabase.from("activities").insert({ ...fields, member_id: str(form, "member_id") });
  done(form, error, "Activity added.");
}

export async function reviewActivity(form: FormData) {
  await requireRole("manager");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("activities")
    .update({ status: "reviewed", manager_comment: optStr(form, "manager_comment") })
    .eq("id", str(form, "id"))
    .select("id");
  done(form, error, "Saved and marked reviewed.", !error && !data?.length);
}

export async function setHighlight(form: FormData) {
  await requireRole("manager");
  const on = str(form, "on") === "true";
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("activities")
    .update(on ? { is_highlight: true, highlight_summary: optStr(form, "highlight_summary") } : { is_highlight: false })
    .eq("id", str(form, "id"))
    .eq("status", "reviewed")
    .select("id");
  done(form, error, on ? "Marked as a highlight for leadership." : "Highlight removed.", !error && !data?.length);
}

export async function deleteActivity(form: FormData) {
  await requireRole("manager");
  const supabase = await createClient();
  const { data, error } = await supabase.from("activities").delete().eq("id", str(form, "id")).select("id");
  done(form, error, "Activity deleted.", !error && !data?.length);
}

// ---------- 1:1 notes ----------
function noteFields(form: FormData) {
  const meeting_date = str(form, "meeting_date") || today();
  const topics = str(form, "topics");
  if (!topics || !isDate(meeting_date)) return null;
  return { meeting_date, topics, projects: optStr(form, "projects"), action_items: optStr(form, "action_items") };
}

export async function addOneOnOne(form: FormData) {
  const me = await requireRole("manager");
  const fields = noteFields(form);
  if (!fields) redirect(withFlash(backTo(form), { error: "Write what you discussed first." }));
  const supabase = await createClient();
  const { error } = await supabase.from("one_on_ones").insert({ ...fields, member_id: str(form, "member_id"), manager_id: me.id });
  done(form, error, "1:1 note saved. Your team member can see it.");
}

export async function updateOneOnOne(form: FormData) {
  await requireRole("manager");
  const fields = noteFields(form);
  if (!fields) redirect(withFlash(backTo(form), { error: "Write what you discussed first." }));
  const supabase = await createClient();
  const { data, error } = await supabase.from("one_on_ones").update(fields).eq("id", str(form, "id")).select("id");
  done(form, error, "1:1 note updated.", !error && !data?.length);
}

export async function deleteOneOnOne(form: FormData) {
  await requireRole("manager");
  const supabase = await createClient();
  const { data, error } = await supabase.from("one_on_ones").delete().eq("id", str(form, "id")).select("id");
  done(form, error, "1:1 note deleted.", !error && !data?.length);
}

// ---------- Training & recommendations ----------
export async function addRecommendation(form: FormData) {
  const me = await requireRole("manager");
  const topic = str(form, "topic");
  const kind = str(form, "kind") === "recommendation" ? "recommendation" : "training";
  const target = str(form, "target_date");
  if (!topic) redirect(withFlash(backTo(form), { error: "Enter the skill, topic or recommendation." }));
  const supabase = await createClient();
  const { error } = await supabase.from("recommendations").insert({
    member_id: str(form, "member_id"),
    manager_id: me.id,
    kind,
    topic,
    reason: optStr(form, "reason"),
    resource: optStr(form, "resource"),
    target_date: isDate(target) ? target : null,
  });
  done(form, error, "Added. Your team member will see it under Feedback & training.");
}

export async function setRecommendationStatus(form: FormData) {
  await requireRole("manager");
  const status = str(form, "status");
  if (!["suggested", "in_progress", "completed", "not_needed"].includes(status)) redirect(backTo(form));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recommendations")
    .update({ status, completed_at: status === "completed" ? today() : null })
    .eq("id", str(form, "id"))
    .select("id");
  done(form, error, "Status updated.", !error && !data?.length);
}

export async function deleteRecommendation(form: FormData) {
  await requireRole("manager");
  const supabase = await createClient();
  const { data, error } = await supabase.from("recommendations").delete().eq("id", str(form, "id")).select("id");
  done(form, error, "Removed.", !error && !data?.length);
}

// ---------- Ratings (manager only) ----------
export async function saveRating(form: FormData) {
  const me = await requireRole("manager");
  const year = Number(str(form, "year"));
  const period = str(form, "period") || "year";
  const ratingRaw = str(form, "rating");
  const rating = ratingRaw === "" ? null : Number(ratingRaw);
  if (!Number.isInteger(year) || !["year", "Q1", "Q2", "Q3", "Q4"].includes(period) || (rating !== null && !(rating >= 1 && rating <= 5))) {
    redirect(withFlash(backTo(form), { error: "Choose a valid rating and period." }));
  }
  const supabase = await createClient();
  const { error } = await supabase.from("ratings").upsert(
    { member_id: str(form, "member_id"), manager_id: me.id, year, period, rating, comments: optStr(form, "comments") },
    { onConflict: "member_id,year,period" },
  );
  done(form, error, "Rating saved. Only you can see it.");
}
