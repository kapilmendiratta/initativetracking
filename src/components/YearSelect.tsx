"use client";
import { useRouter } from "next/navigation";

/** Review year menu that switches as soon as a year is picked. Each option carries the page to open. */
export function YearSelect({ year, options }: { year: number; options: { year: number; href: string }[] }) {
  const router = useRouter();
  return (
    <div className="row-c no-print">
      <label className="small" htmlFor="year-select" style={{ fontWeight: 700 }}>Review year</label>
      <select
        id="year-select"
        className="fld"
        style={{ width: 100 }}
        value={String(year)}
        onChange={(e) => {
          const next = options.find((o) => String(o.year) === e.target.value);
          if (next) router.push(next.href);
        }}
      >
        {options.map((o) => <option key={o.year} value={String(o.year)}>{o.year}</option>)}
      </select>
    </div>
  );
}
