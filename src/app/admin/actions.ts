"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { optStr, str, withFlash } from "@/lib/format";

export type AdminResult = { ok: boolean; message: string; email?: string; password?: string } | null;

function tempPassword() {
  // 16 characters from a URL-safe alphabet, with a digit and symbol so it passes stricter password rules.
  return randomBytes(12).toString("base64url").slice(0, 14) + "7!";
}

export async function createUser(_prev: AdminResult, form: FormData): Promise<AdminResult> {
  await requireRole("admin");
  const role = str(form, "role");
  const fullName = str(form, "full_name");
  const email = str(form, "email").toLowerCase();
  const jobTitle = optStr(form, "job_title");
  const managerId = role === "member" ? optStr(form, "manager_id") : null;

  if (role !== "manager" && role !== "member" && role !== "admin") return { ok: false, message: "Choose a role." };
  if (!fullName) return { ok: false, message: "Enter the person's full name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };

  const admin = createAdminClient();
  const password = tempPassword();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) {
    const msg = /already|registered|exists/i.test(error?.message ?? "")
      ? "Someone with that email already has a login."
      : `Couldn't create the login: ${error?.message ?? "unknown error"}`;
    return { ok: false, message: msg };
  }

  const { error: pErr } = await admin.from("profiles").insert({
    id: data.user.id,
    email,
    full_name: fullName,
    job_title: jobTitle,
    role,
    manager_id: managerId,
  });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id); // don't leave a half-made login behind
    return { ok: false, message: `Couldn't save the profile: ${pErr.message}` };
  }

  revalidatePath("/admin");
  return {
    ok: true,
    message: `${fullName} can now sign in. Share this temporary password with them privately; they can change it under Account.`,
    email,
    password,
  };
}

export async function resetUserPassword(_prev: AdminResult, form: FormData): Promise<AdminResult> {
  await requireRole("admin");
  const id = str(form, "id");
  const admin = createAdminClient();
  const { data: p } = await admin.from("profiles").select("full_name, email").eq("id", id).maybeSingle();
  if (!p) return { ok: false, message: "Person not found." };
  const password = tempPassword();
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: `New temporary password for ${p.full_name}:`, email: p.email, password };
}

export async function assignManager(form: FormData) {
  await requireRole("admin");
  const memberId = str(form, "member_id");
  const managerId = optStr(form, "manager_id");
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ manager_id: managerId }).eq("id", memberId).eq("role", "member");
  revalidatePath("/admin");
  redirect(withFlash("/admin", error ? { error: error.message } : { msg: "Team updated. Their past records moved with them." }));
}

export async function setActive(form: FormData) {
  const me = await requireRole("admin");
  const id = str(form, "id");
  const active = str(form, "active") === "true";
  if (id === me.id) redirect(withFlash("/admin", { error: "You can't deactivate your own account." }));

  const admin = createAdminClient();
  const { error: aErr } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (aErr) redirect(withFlash("/admin", { error: aErr.message }));
  const { error } = await admin.from("profiles").update({ active }).eq("id", id);
  revalidatePath("/admin");
  redirect(withFlash("/admin", error ? { error: error.message } : { msg: active ? "Account reactivated." : "Account deactivated. Their records are kept." }));
}
