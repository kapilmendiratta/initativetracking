import { MONTHS } from "./constants";

/** Dates are stored as YYYY-MM-DD. Parse without time zones so a date never shifts by a day. */
export function parts(d: string) {
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return { y, m: m - 1, d: day };
}

export function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  const p = parts(d);
  return `${MONTHS[p.m]} ${p.d}, ${p.y}`;
}

export function monthOf(d: string) {
  return parts(d).m;
}

export function today() {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function currentYear() {
  return new Date().getFullYear();
}

/** Reads ?year= from search params, defaulting to the current review year. */
export function pickYear(v: string | string[] | undefined) {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n >= 2000 && n <= 2100 ? n : currentYear();
}

/** Reads ?month= (0–11); -1 means the whole year. */
export function pickMonth(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  if (s === undefined || s === "") return -1;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 && n <= 11 ? n : -1;
}

export function yearRange(year: number) {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

const AVATAR_COLORS = ["#D74100", "#422C88", "#0C55B8", "#4B4D4F", "#007000", "#A32A00", "#00548C"];
export function avatarColor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function optStr(form: FormData, key: string) {
  const v = str(form, key);
  return v === "" ? null : v;
}

export function isDate(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

/** Only allow http(s) links for evidence, so a stored link can't run script. */
export function safeUrl(v: string | null) {
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Builds a same-site path with a flash message, e.g. back("/me", { msg: "Saved" }). */
export function withFlash(path: string, flash: { msg?: string; error?: string }) {
  const [base, query = ""] = path.split("?");
  const q = new URLSearchParams(query);
  q.delete("msg");
  q.delete("error");
  if (flash.msg) q.set("msg", flash.msg);
  if (flash.error) q.set("error", flash.error);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

/** Restricts a "return to" path to this site. */
export function safePath(v: string, fallback: string) {
  return v.startsWith("/") && !v.startsWith("//") ? v : fallback;
}

/** Hides the placeholder address given to people who sign in with a username only. */
export function shownEmail(email: string | null | undefined) {
  if (!email || email.endsWith("@no-email.invalid")) return "No email";
  return email;
}
