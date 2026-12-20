import { AppShell } from "@/components/AppShell";
import { PrintButton } from "@/components/PrintButton";
import { YearPicker } from "@/components/YearPicker";
import { YearSummary } from "@/components/YearSummary";
import { requireRole } from "@/lib/auth";
import { loadYear } from "@/lib/data";
import { pickYear } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function MySummaryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole("member");
  const year = pickYear((await searchParams).year);
  const { activities, notes, recs } = await loadYear([me.id], year);
  const supabase = await createClient();
  const { data: mgr } = me.manager_id
    ? await supabase.from("profiles").select("full_name").eq("id", me.manager_id).maybeSingle()
    : { data: null };

  return (
    <AppShell me={me} active="/me/summary">
      <div className="spread no-print">
        <div>
          <h1>Yearly summary · {year}</h1>
          <p className="muted" style={{ marginTop: 6 }}>Use this to write your self-evaluation and bring it to your year-end meeting.</p>
        </div>
        <div className="row-c">
          <YearPicker year={year} />
          <PrintButton />
        </div>
      </div>
      <YearSummary member={me} managerName={mgr?.full_name} year={year} activities={activities} notes={notes} recs={recs} />
    </AppShell>
  );
}
