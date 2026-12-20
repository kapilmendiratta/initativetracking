import Link from "next/link";
import { MONTHS } from "@/lib/constants";

/** Twelve clickable bars, one per month. hrefFor(i) gives each month's link. */
export function MonthBars({ counts, selected, hrefFor }: { counts: number[]; selected: number; hrefFor: (m: number) => string }) {
  const max = Math.max(1, ...counts);
  return (
    <div className="bars">
      {MONTHS.map((m, i) => (
        <Link
          key={m}
          href={hrefFor(i)}
          aria-label={`${m}: ${counts[i]} activities`}
          aria-current={selected === i ? "page" : undefined}
          scroll={false}
        >
          <span className="n">{counts[i] || ""}</span>
          <span className={`bar ${counts[i] ? "has" : ""}`} style={{ height: Math.max(4, Math.round((counts[i] / max) * 80)) }} />
          <span className="m">{m}</span>
        </Link>
      ))}
    </div>
  );
}
