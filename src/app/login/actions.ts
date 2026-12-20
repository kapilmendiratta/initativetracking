"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { homeFor } from "@/lib/auth";
import { str, withFlash } from "@/lib/format";
import type { Role } from "@/lib/types";

export async function signIn(form: FormData) {
  const username = str(form, "username").toLowerCase();
  const password = str(form, "password");
  if (!username || !password) redirect(withFlash("/login", { error: "Enter your username and password." }));
  const wrong = "That username and password don't match.";

  // The username is looked up on the server only; the browser never sees the email behind it.
  const { data: hit } = await createAdminClient().from("profiles").select("email").eq("username", username).maybeSingle();
  if (!hit) redirect(withFlash("/login", { error: wrong }));
  const email = hit.email;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) redirect(withFlash("/login", { error: wrong }));

  const { data: profile } = await supabase.from("profiles").select("role, active").eq("id", data.user.id).maybeSingle();
  if (!profile) {
    await supabase.auth.signOut();
    redirect(withFlash("/login", { error: "Your login isn't set up yet. Ask your admin to add you." }));
  }
  if (!profile.active) {
    await supabase.auth.signOut();
    redirect(withFlash("/login", { error: "Your account has been deactivated." }));
  }
  redirect(homeFor(profile.role as Role));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function sendReset(form: FormData) {
  const email = str(form, "email").toLowerCase();
  if (email) {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${env.siteUrl()}/auth/callback?next=/account`,
    });
  }
  // Same answer whether or not the address exists.
  redirect(withFlash("/forgot-password", { msg: "If that email has a login, a reset link is on its way. Check your inbox." }));
}
