// Typed client for the demo API. Screens call /api/clinic; in the demo the requests are answered in the browser by
// Mock Service Worker (src/mocks/), later by a real backend behind the same paths.
import type { ClinicDb } from "@/domain/types";
import type { ClinicDto } from "./contracts";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(method: "GET" | "PUT" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(res.status, `${method} ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

export const api = {
  /** The clinic database. `save` replaces it with the new document (the client works out the change) and returns what was stored. */
  clinic: {
    get: () => request<ClinicDto>("GET", "/api/clinic"),
    save: (db: ClinicDb) => request<ClinicDto>("PUT", "/api/clinic", db),
  },
  demo: {
    reset: () => request<{ ok: true }>("POST", "/api/demo/reset"),
  },
};

/** Fired after the demo data was reset; data hooks (useApi) listen and reload. */
export const DEMO_RESET_EVENT = "healthcare-demo:reset";

export async function resetDemoData(): Promise<void> {
  await api.demo.reset();
  window.dispatchEvent(new Event(DEMO_RESET_EVENT));
}
