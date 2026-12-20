import { CATEGORIES } from "@/lib/constants";
import { today } from "@/lib/format";
import type { Activity } from "@/lib/types";

/** The SOP's activity fields. Used for adding and editing. */
export function ActivityFields({ a }: { a?: Partial<Activity> }) {
  return (
    <>
      <div className="row">
        <label className="lbl" style={{ flex: "3 1 280px" }}>
          Title
          <input className="fld" name="title" required maxLength={200} defaultValue={a?.title} placeholder="e.g. Automated weekly claims report" />
        </label>
        <label className="lbl" style={{ flex: "1 1 150px" }}>
          Date completed
          <input className="fld" type="date" name="activity_date" required defaultValue={a?.activity_date ?? today()} />
        </label>
        <label className="lbl" style={{ flex: "1 1 170px" }}>
          Category
          <select className="fld" name="category" required defaultValue={a?.category ?? CATEGORIES[0]}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
            {a?.category && !CATEGORIES.includes(a.category as (typeof CATEGORIES)[number]) ? (
              <option value={a.category}>{a.category}</option>
            ) : null}
          </select>
        </label>
      </div>
      <label className="lbl">
        Description <span className="hint">What was done and how</span>
        <textarea className="fld" name="description" required maxLength={4000} defaultValue={a?.description} />
      </label>
      <label className="lbl">
        Impact <span className="hint">The result, with a number where possible (hours saved, errors reduced, customers helped)</span>
        <input className="fld" name="impact" required maxLength={500} defaultValue={a?.impact} placeholder="Cut report prep from 4 hours to 30 minutes" />
      </label>
      <div className="row">
        <label className="lbl">
          Related project <span className="hint">Optional</span>
          <input className="fld" name="related_project" maxLength={200} defaultValue={a?.related_project ?? ""} />
        </label>
        <label className="lbl">
          Evidence link <span className="hint">Optional: a document or email link</span>
          <input className="fld" type="url" name="evidence_url" maxLength={1000} defaultValue={a?.evidence_url ?? ""} placeholder="https://" />
        </label>
      </div>
      <p className="tiny muted">Please don&apos;t include confidential customer or patient data.</p>
    </>
  );
}
