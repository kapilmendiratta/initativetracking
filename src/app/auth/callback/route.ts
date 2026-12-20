import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/format";

// Handles links from Supabase emails (password reset). Supports both the
// default "?code=" link and a custom template's "?token_hash=&type=" link.
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safePath(url.searchParams.get("next") ?? "/account", "/account");
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  const to = url.clone();
  to.search = "";
  if (ok) {
    to.pathname = next;
    if (next === "/account") to.searchParams.set("reset", "1");
  } else {
    to.pathname = "/login";
    to.searchParams.set("error", "link-expired");
  }
  return NextResponse.redirect(to);
}
