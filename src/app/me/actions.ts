"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isDate, optStr, safePath, safeUrl, str, today, withFlash } from "@/lib/format";
import { CATEGORIES } from "@/lib/constants";

function done(form: FormData, error: { message: string } | null, msg: string, noRows = false): never {
  revalidatePath("/me", "layout");
  const back = safePath(str(form, "back"), "/me");
  if (error) redirect(withFlash(back, { error: error.message }));
  if (noRows) redirect(withFlash(back, { error: "That item can't be changed any more. Your manager may have already reviewed it." }));
  redirect(withFlash(back, { msg }));
}

function fields(form: FormData) {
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

export async function addMyActivity(form: FormData) {
  const me = await requireRole("member");
  const f = fields(form);
  if (!f) redirect(withFlash(safePath(str(form, "back"), "/me"), { error: "Fill in the title, date and category." }));
  const supabase = await createClient();
  const { error } = await supabase.from("activities").insert({ ...f, member_id: me.id });
  done(form, error, "Submitted. Your manager will review it.");
}

export async function updateMyActivity(form: FormData) {
  const me = await requireRole("member");
  const f = fields(form);
  if (!f) redirect(withFlash(safePath(str(form, "back"), "/me"), { error: "Fill in the title, date and category." }));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("activities").update(f).eq("id", str(form, "id")).eq("member_id", me.id).eq("status", "submitted").select("id");
  done(form, error, "Activity updated.", !error && !data?.length);
}

export async function deleteMyActivity(form: FormData) {
  const me = await requireRole("member");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("activities").delete().eq("id", str(form, "id")).eq("member_id", me.id).eq("status", "submitted").select("id");
  done(form, error, "Activity deleted.", !error && !data?.length);
}

export async function updateMyTraining(form: FormData) {
  const me = await requireRole("member");
  const status = str(form, "status");
  if (!["suggested", "in_progress", "completed"].includes(status)) redirect("/me/feedback");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recommendations")
    .update({ status, completion_note: optStr(form, "completion_note"), completed_at: status === "completed" ? today() : null })
    .eq("id", str(form, "id"))
    .eq("member_id", me.id)
    .select("id");
  done(form, error, "Progress updated.", !error && !data?.length);
}

export async function commentOnOneOnOne(form: FormData) {
  const me = await requireRole("member");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("one_on_ones")
    .update({ member_comment: optStr(form, "member_comment") })
    .eq("id", str(form, "id"))
    .eq("member_id", me.id)
    .select("id");
  done(form, error, "Comment saved.", !error && !data?.length);
}
