"use server";
import { redirect } from "next/navigation";
import { optStr, str, withFlash } from "@/lib/format";
import { deleteEntry, saveEntry } from "@/lib/ops-actions";

const PATH = "/bugs";

export async function saveBug(form: FormData) {
  const title = str(form, "title");
  const description = str(form, "description");
  const next_action = str(form, "next_action");
  if (!title || !description || !next_action) {
    redirect(withFlash(PATH, { error: "Fill in the bug name, description and next plan of action." }));
  }
  await saveEntry("known_bugs", PATH, form, {
    title,
    description,
    next_action,
    related_incidents: optStr(form, "related_incidents"),
    permanent_fix: optStr(form, "permanent_fix"),
    notes: optStr(form, "notes"),
  });
}

export async function deleteBug(form: FormData) {
  await deleteEntry("known_bugs", PATH, form);
}
