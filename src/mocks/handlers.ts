import { http, HttpResponse } from "msw";
import { clinicSeed, isObj, SLICES } from "./seed";
import { resetDb, slice } from "./storage";
import type { ClinicDb } from "@/domain/types";

// GET /api/clinic returns { data } (the saved database, or the sample data); PUT /api/clinic replaces it.
export const handlers = [
  http.get("/api/clinic", () => HttpResponse.json({ data: slice.get("clinic") ?? clinicSeed() })),
  http.put("/api/clinic", async ({ request }) => {
    const body: unknown = await request.json();
    if (!isObj(body) || !SLICES.clinic.valid(body)) return HttpResponse.json({ error: "Not a clinic database" }, { status: 400 });
    slice.update("clinic", () => body as unknown as ClinicDb);
    return HttpResponse.json({ data: body });
  }),

  http.post("/api/demo/reset", () => { resetDb(); return HttpResponse.json({ ok: true }); }),

  // Anything else under /api is a mistake in the client: answer 404 instead of letting MSW warn about an unhandled request.
  http.all("/api/*", ({ request }) => HttpResponse.json({ error: `No mock for ${request.method} ${new URL(request.url).pathname}` }, { status: 404 })),
];
