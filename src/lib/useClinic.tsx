import { useCallback, useRef, useState, type ReactNode } from "react";
import { ApiScreen } from "@/components/ApiScreen";
import type { ClinicDb } from "@/domain/types";
import { api } from "./api";

export interface Clinic {
  db: ClinicDb;
  /** Compute the new database from the current one, show it at once and save the whole document with PUT /api/clinic. */
  update: (change: (db: ClinicDb) => ClinicDb) => void;
}

/** Loads the clinic database (skeleton while loading, message on failure) and gives the children the data and `update`. */
export function ClinicScreen({ children }: { children: (clinic: Clinic) => ReactNode }) {
  return <ApiScreen load={() => api.clinic.get().then((r) => r.data)}>{(data) => <Holder initial={data}>{children}</Holder>}</ApiScreen>;
}

function Holder({ initial, children }: { initial: ClinicDb; children: (clinic: Clinic) => ReactNode }) {
  const [db, setDb] = useState(initial);
  const ref = useRef(initial);
  const update = useCallback((change: (db: ClinicDb) => ClinicDb) => {
    const next = change(ref.current);
    if (next === ref.current) return;
    ref.current = next;
    setDb(next);
    void api.clinic.save(next).catch(() => undefined);
  }, []);
  return <>{children({ db, update })}</>;
}
