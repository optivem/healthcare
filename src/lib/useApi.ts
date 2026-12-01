import { useCallback, useEffect, useRef, useState } from "react";
import { DEMO_RESET_EVENT } from "./api";

/** Loads data from the API on mount and again after the demo data was reset. `set` replaces the data (e.g. with a mutation's response). */
export function useApi<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const [rev, setRev] = useState(0); // counts loads (initial and after a reset), not mutations
  const seq = useRef(0);

  const reload = useCallback(() => {
    const n = ++seq.current;
    loadRef.current().then(
      (d) => { if (n === seq.current) { setData(d); setError(null); setRev((r) => r + 1); } },
      (e: unknown) => { if (n === seq.current) setError(e instanceof Error ? e : new Error(String(e))); },
    );
  }, []);
  const set = useCallback((d: T) => { seq.current++; setData(d); }, []);

  useEffect(() => {
    reload();
    window.addEventListener(DEMO_RESET_EVENT, reload);
    return () => window.removeEventListener(DEMO_RESET_EVENT, reload);
  }, [reload]);

  return { data, error, rev, set, reload };
}
