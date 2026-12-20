import { type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { pickYear } from "@/lib/format";
import { buildReport, pickRange } from "@/lib/report";
import { MONTHS } from "@/lib/constants";

function cell(v: string | number | null | undefined) {
  let s = String(v ?? "");
  // Stop spreadsheet apps treating text as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const me = await requireRole("manager");
  const sp = request.nextUrl.searchParams;
  const year = pickYear(sp.get("year") ?? undefined);
  const { from, to } = pickRange(sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  const { highlights, summary } = await buildReport(me.id, year, from, to);

  const lines: string[] = [];
  lines.push([cell(`Leadership report ${MONTHS[from]}–${MONTHS[to]} ${year}`), cell(`Prepared by ${me.full_name}`)].join(","));
  lines.push("");
  lines.push(["Team member", "Date", "Highlight", "Category", "Impact / summary"].map(cell).join(","));
  for (const h of highlights) {
    lines.push([h.who, h.activity_date, h.title, h.category, h.highlight_summary || h.impact].map(cell).join(","));
  }
  lines.push("");
  lines.push(["Team member", "Job title", "Activities", "Highlights", "Training completed", "1:1 meetings"].map(cell).join(","));
  for (const s of summary) {
    lines.push([s.name, s.title, s.activities, s.highlights, s.training, s.oneOnOnes].map(cell).join(","));
  }

  const body = "\uFEFF" + lines.join("\r\n"); // BOM so Excel reads UTF-8
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leadership-report-${year}-${String(from + 1).padStart(2, "0")}-${String(to + 1).padStart(2, "0")}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
