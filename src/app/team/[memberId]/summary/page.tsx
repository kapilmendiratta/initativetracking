import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PrintButton } from "@/components/PrintButton";
import { YearPicker } from "@/components/YearPicker";
import { YearSummary } from "@/components/YearSummary";
import { requireRole } from "@/lib/auth";
import { loadYear } from "@/lib/data";
import { pickYear } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export default async function MemberSummaryPage({
  params, searchParams,
}: {
  params: Promise<{ memberId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const me = await requireRole("manager");
  const { memberId } = await params;
  const year = pickYear((await searchParams).year);
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", memberId).eq("manager_id", me.id).maybeSingle();
  if (!data) notFound();
  const member = data as Profile;
  const { activities, notes, recs } = await loadYear([member.id], year);

  return (
    <AppShell me={me} active="/team">
      <div className="spread no-print">
        <Link href={`/team/${member.id}?year=${year}&tab=review`} className="btn2">← Back to {member.full_name}</Link>
        <div className="row-c">
          <YearPicker year={year} />
          <PrintButton />
        </div>
      </div>
      <div className="no-print">
        <h1>{member.full_name} · Yearly summary {year}</h1>
        <p className="muted" style={{ marginTop: 6 }}>Use Export PDF and choose &quot;Save as PDF&quot; to keep it for the evaluation record.</p>
      </div>
      <YearSummary member={member} managerName={me.full_name} year={year} activities={activities} notes={notes} recs={recs} />
    </AppShell>
  );
}
