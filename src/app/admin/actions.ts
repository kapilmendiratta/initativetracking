"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { optStr, str, withFlash } from "@/lib/format";
import { NO_EMAIL_DOMAIN, USERNAME_RULE } from "@/lib/constants";

const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_HELP = "Usernames use 3–40 lowercase letters, numbers, dots, dashes or underscores.";

/** Reads username (required, used to sign in) and email (optional; blank gets a hidden placeholder). */
function readLogin(form: FormData): { username: string; email: string } | { error: string } {
  const username = str(form, "username").toLowerCase();
  if (!username) return { error: "Enter a username. People sign in with it." };
  const rawEmail = str(form, "email").toLowerCase();
  if (!USERNAME_RULE.test(username)) return { error: USERNAME_HELP };
  if (rawEmail && !EMAIL_RULE.test(rawEmail)) return { error: "Enter a valid email address, or leave it blank." };
  if (rawEmail.endsWith(`@${NO_EMAIL_DOMAIN}`)) return { error: "Enter a real email address, or leave it blank." };
  return { username, email: rawEmail || `${username}@${NO_EMAIL_DOMAIN}` };
}

function dupMessage(msg: string) {
  if (/profiles_username_key|username/i.test(msg) && /duplicate|unique/i.test(msg)) return "That username is already taken.";
  if (/already|registered|exists/i.test(msg)) return "Someone with that email already has a login.";
  return null;
}

export type AdminResult = { ok: boolean; message: string; email?: string; username?: string; password?: string } | null;

function tempPassword() {
  // 16 characters from a URL-safe alphabet, with a digit and symbol so it passes stricter password rules.
  return randomBytes(12).toString("base64url").slice(0, 14) + "7!";
}

export async function createUser(_prev: AdminResult, form: FormData): Promise<AdminResult> {
  await requireRole("admin");
  const role = str(form, "role");
  const fullName = str(form, "full_name");
  const jobTitle = optStr(form, "job_title");
  const managerId = role === "member" ? optStr(form, "manager_id") : null;

  if (role !== "manager" && role !== "member" && role !== "admin") return { ok: false, message: "Choose a role." };
  if (!fullName) return { ok: false, message: "Enter the person's full name." };
  const lg = readLogin(form);
  if ("error" in lg) return { ok: false, message: lg.error };
  const { username, email } = lg;

  const admin = createAdminClient();
  const { data: taken } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (taken) return { ok: false, message: "That username is already taken." };
  const password = tempPassword();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) {
    const msg = dupMessage(error?.message ?? "") ?? `Couldn't create the login: ${error?.message ?? "unknown error"}`;
    return { ok: false, message: msg };
  }

  const { error: pErr } = await admin.from("profiles").insert({
    id: data.user.id,
    email,
    username,
    full_name: fullName,
    job_title: jobTitle,
    role,
    manager_id: managerId,
  });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id); // don't leave a half-made login behind
    return { ok: false, message: dupMessage(pErr.message) ?? `Couldn't save the profile: ${pErr.message}` };
  }

  revalidatePath("/admin");
  return {
    ok: true,
    message: `${fullName} can now sign in. Share these details with them privately; they can change the password under Account.`,
    email: email.endsWith(`@${NO_EMAIL_DOMAIN}`) ? undefined : email,
    username,
    password,
  };
}

export async function resetUserPassword(_prev: AdminResult, form: FormData): Promise<AdminResult> {
  await requireRole("admin");
  const id = str(form, "id");
  const admin = createAdminClient();
  const { data: p } = await admin.from("profiles").select("full_name, email, username").eq("id", id).maybeSingle();
  if (!p) return { ok: false, message: "Person not found." };
  const password = tempPassword();
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { ok: false, message: error.message };
  return {
    ok: true,
    message: `New temporary password for ${p.full_name}:`,
    email: p.email.endsWith(`@${NO_EMAIL_DOMAIN}`) ? undefined : p.email,
    username: p.username,
    password,
  };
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

export async function updateProfile(form: FormData) {
  await requireRole("admin");
  const id = str(form, "id");
  const fullName = str(form, "full_name");
  const jobTitle = optStr(form, "job_title");
  if (!fullName) redirect(withFlash("/admin", { error: "Enter the person's full name." }));
  if (fullName.length > 120 || (jobTitle?.length ?? 0) > 120) redirect(withFlash("/admin", { error: "Name and job title must be 120 characters or fewer." }));
  const lg = readLogin(form);
  if ("error" in lg) redirect(withFlash("/admin", { error: lg.error }));
  const { username, email } = lg;

  const supabase = await createClient(); // the admin's own session, so the admin-only update rule still applies
  const { data: before } = await supabase.from("profiles").select("email").eq("id", id).maybeSingle();
  if (!before) redirect(withFlash("/admin", { error: "Person not found." }));

  const admin = createAdminClient();
  const emailChanged = before.email !== email;
  if (emailChanged) {
    const { error: aErr } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
    if (aErr) redirect(withFlash("/admin", { error: dupMessage(aErr.message) ?? `Couldn't change the email: ${aErr.message}` }));
  }
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, job_title: jobTitle, username, email })
    .eq("id", id);
  if (error) {
    if (emailChanged) await admin.auth.admin.updateUserById(id, { email: before.email, email_confirm: true }); // keep login and profile in step
    redirect(withFlash("/admin", { error: dupMessage(error.message) ?? error.message }));
  }
  revalidatePath("/", "layout");
  redirect(withFlash("/admin", { msg: `Saved ${fullName}'s details. They sign in as ${username}.` }));
}
