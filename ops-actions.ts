import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { str, withFlash } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Table = "known_bugs" | "critical_issues";

/** Admins and managers always can; team members only when given update rights. */
export async function canUpdateOps(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("can_update_ops");
  return data === true;
}

/** Adds an entry, or updates it when the form carries an id. Row level security decides who may. */
export async function saveEntry(table: Table, path: string, form: FormData, fields: Record<string, string | null>) {
  await requireRole();
  if (!(await canUpdateOps())) redirect(withFlash(path, { error: "You can view this list but not update it. Ask your manager for update rights." }));
  const supabase = await createClient();
  const id = str(form, "id");
  if (!id) {
    const { error } = await supabase.from(table).insert(fields);
    revalidatePath(path);
    redirect(withFlash(path, error ? { error: error.message } : { msg: "Added to the list." }));
  }
  // Only save over the version the person was looking at, so two people can't undo each other's changes.
  const { data, error } = await supabase
    .from(table).update(fields).eq("id", id).eq("updated_at", str(form, "updated_at")).select("id");
  revalidatePath(path);
  if (error) redirect(withFlash(path, { error: error.message }));
  if (!data?.length) {
    redirect(withFlash(path, { error: "Not saved: someone else changed this entry while you were editing. Check the latest version and try again." }));
  }
  redirect(withFlash(path, { msg: "Changes saved." }));
}

export async function deleteEntry(table: Table, path: string, form: FormData) {
  await requireRole("manager", "admin");
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).delete().eq("id", str(form, "id")).select("id");
  revalidatePath(path);
  if (error) redirect(withFlash(path, { error: error.message }));
  redirect(withFlash(path, data?.length ? { msg: "Deleted." } : { error: "That entry wasn't found." }));
}
