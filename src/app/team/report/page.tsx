import { AppShell } from "@/components/AppShell";
import { PrintButton } from "@/components/PrintButton";
import { requireRole } from "@/lib/auth";
import { MONTHS, MONTHS_LONG } from "@/lib/constants";
import { currentYear, fmtDate, pickYear } from "@/lib/format";
import { buildReport, pickRange } from "@/lib/report";

export default async function ReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole("manager");
  const sp = await searchParams;
  const year = pickYear(sp.year);
  const { from, to } = pickRange(sp.from, sp.to);
  const { highlights, summary } = await buildReport(me.id, year, from, to);
  const period = from === 0 && to === 11 ? `${year}` : from === to ? `${MONTHS_LONG[from]} ${year}` : `${MONTHS[from]}–${MONTHS[to]} ${year}`;
  const q = new URLSearchParams({ year: String(year), from: String(from), to: String(to) });
  const now = currentYear();
  const years = [now, now - 1, now - 2, now - 3];
  if (!years.includes(year)) years.push(year);

  return (
    <AppShell me={me} active="/team/report">
      <div className="spread">
        <div>
          <h1>Leadership report · {period}</h1>
          <p className="muted" style={{ marginTop: 6 }}>Work you marked as a highlight. Export it and share with senior leadership.</p>
        </div>
        <div className="row-c no-print">
          <a className="btn2" style={{ minHeight: 44 }} href={`/team/report/export?${q}`}>Export to Excel</a>
          <PrintButton />
        </div>
      </div>

      <form method="get" className="card row no-print">
        <label className="lbl" style={{ flex: "0 1 120px" }}>
          Year
          <select className="fld" name="year" defaultValue={String(year)}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label className="lbl" style={{ flex: "0 1 140px" }}>
          From
          <select className="fld" name="from" defaultValue={String(from)}>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
        </label>
        <label className="lbl" style={{ flex: "0 1 140px" }}>
          To
          <select className="fld" name="to" defaultValue={String(to)}>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
        </label>
        <button className="btn" type="submit">Update report</button>
      </form>

      <div className="print-only"><p>Prepared by {me.full_name}</p></div>

      <div className="card flush">
        <h2>Highlights ({highlights.length})</h2>
        <div className="tablewrap">
          <table className="t">
            <thead><tr><th scope="col">Team member</th><th scope="col">Date</th><th scope="col">Highlight</th><th scope="col">Impact</th></tr></thead>
            <tbody>
              {highlights.map((h) => (
                <tr key={h.id}>
                  <td style={{ fontWeight: 600 }}>{h.who}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{fmtDate(h.activity_date)}</td>
                  <td>{h.title}<div className="sub">{h.category}</div></td>
                  <td>{h.highlight_summary || h.impact}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {highlights.length === 0 ? <p className="empty">No highlights in {period} yet. Mark reviewed activities as highlights from a team member&apos;s page.</p> : null}
        </div>
      </div>

      <div className="card flush">
        <h2>Team summary</h2>
        <div className="tablewrap">
          <table className="t">
            <thead><tr><th scope="col">Team member</th><th scope="col">Activities</th><th scope="col">Highlights</th><th scope="col">Training completed</th><th scope="col">1:1 meetings</th></tr></thead>
            <tbody>
              {summary.map((s) => (
                <tr key={s.id}>
                  <td style={{ fontWeight: 600 }}>{s.name}<div className="sub">{s.title}</div></td>
                  <td>{s.activities}</td><td>{s.highlights}</td><td>{s.training}</td><td>{s.oneOnOnes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="small muted">Ratings are never included in this report.</p>
    </AppShell>
  );
}
