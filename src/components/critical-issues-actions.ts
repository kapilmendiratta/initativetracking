"use server";
import { redirect } from "next/navigation";
import { optStr, str, withFlash } from "@/lib/format";
import { deleteEntry, saveEntry } from "@/lib/ops-actions";

const PATH = "/critical-issues";

export async function saveIssue(form: FormData) {
  const title = str(form, "title");
  const issue_type = str(form, "issue_type");
  const description = str(form, "description");
  if (!title || !issue_type || !description) {
    redirect(withFlash(PATH, { error: "Fill in the issue name, issue type and detailed description." }));
  }
  await saveEntry("critical_issues", PATH, form, {
    title,
    issue_type,
    description,
    related_incidents: optStr(form, "related_incidents"),
    comments: optStr(form, "comments"),
  });
}

export async function deleteIssue(form: FormData) {
  await deleteEntry("critical_issues", PATH, form);
}
