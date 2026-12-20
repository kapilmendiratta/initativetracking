"use server";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { str, withFlash } from "@/lib/format";

export async function changePassword(form: FormData) {
  await requireRole();
  const pw = str(form, "password");
  const pw2 = str(form, "password2");
  if (pw.length < 8) redirect(withFlash("/account", { error: "Use at least 8 characters." }));
  if (pw !== pw2) redirect(withFlash("/account", { error: "The two passwords don't match." }));
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) redirect(withFlash("/account", { error: error.message }));
  redirect(withFlash("/account", { msg: "Password changed." }));
}
