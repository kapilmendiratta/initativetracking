import { redirect } from "next/navigation";
import { homeFor, requireRole } from "@/lib/auth";

export default async function Home() {
  const me = await requireRole();
  redirect(homeFor(me.role));
}
