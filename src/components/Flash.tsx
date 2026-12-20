type SP = Record<string, string | string[] | undefined>;

export function Flash({ sp }: { sp: SP }) {
  const msg = typeof sp.msg === "string" ? sp.msg : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  if (!msg && !error) return null;
  return (
    <div role={error ? "alert" : "status"} className={`flash ${error ? "err" : "ok"}`}>
      {error ?? msg}
    </div>
  );
}
