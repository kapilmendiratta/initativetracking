import { APP_NAME, LOGO_ALT, LOGO_SRC } from "@/lib/brand";

/** Logo slot: shows public/<logo> when LOGO_SRC is set in src/lib/brand.ts, otherwise a text wordmark. */
export function BrandMark({ large }: { large?: boolean }) {
  return (
    <span className={`brandmark ${large ? "lg" : ""}`}>
      {LOGO_SRC ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="brand-logo" src={LOGO_SRC} alt={LOGO_ALT} />
      ) : null}
      {LOGO_SRC ? <span className="brand-divider" aria-hidden="true" /> : null}
      <span className="wordmark">{APP_NAME}</span>
    </span>
  );
}
