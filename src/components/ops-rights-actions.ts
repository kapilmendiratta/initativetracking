"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { str, withFlash } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/** Gives or removes update rights. Row level security limits managers to their own team. */
export async function setUpdateRights(form: FormData) {
  const me = await requireRole("manager", "admin");
  const path = str(form, "back") === "/bugs" ? "/bugs" : "/critical-issues";
  const member_id = str(form, "member_id");
  const on = str(form, "on") === "true";
  const supabase = await createClient();
  const { error } = on
    ? await supabase.from("ops_editors").insert({ member_id, granted_by: me.id })
    : await supabase.from("ops_editors").delete().eq("member_id", member_id);
  revalidatePath("/bugs");
  revalidatePath("/critical-issues");
  // 23505: someone else gave the same person rights a moment ago.
  if (error && error.code !== "23505") redirect(withFlash(path, { error: error.message }));
  redirect(withFlash(path, { msg: on ? "Update rights given." : "Update rights removed." }));
}
