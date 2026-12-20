import { currentYear } from "@/lib/format";

/** A GET form that switches the review year. Keeps other query values via hidden fields. */
export function YearPicker({ year, keep = {} }: { year: number; keep?: Record<string, string> }) {
  const now = currentYear();
  const years = [now + 1, now, now - 1, now - 2, now - 3].filter((y, i, a) => a.indexOf(y) === i);
  if (!years.includes(year)) years.push(year);
  return (
    <form method="get" className="row-c no-print">
      {Object.entries(keep).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label className="small" htmlFor="year-pick" style={{ fontWeight: 600 }}>Review year</label>
      <select id="year-pick" name="year" defaultValue={String(year)} className="fld" style={{ width: 110 }}>
        {years.sort((a, b) => b - a).map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
      <button type="submit" className="btn2">Show</button>
    </form>
  );
}
