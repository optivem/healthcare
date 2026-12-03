// Unit tests of loading older saved demo data (src/mocks/seed.ts).
import { describe, expect, test } from "vitest";
import { seedClinic } from "@/domain/data";
import { withDefaults } from "@/mocks/seed";

describe("saved demo data", () => {
  test("[REQ-CW-9] saved demo data without images loads with the sample images; other scans keep the drawing", () => {
    const seed = seedClinic();
    const extra = { id: "p1-scan-1", patientId: "p1", date: "2026-12-01", by: "clinician" as const, nodules: [], findings: { en: "No nodules.", sr: "Без чворова." } };
    const old = { ...seed, scans: [...seed.scans.map(({ images: _images, ...s }) => s), extra] };
    const loaded = withDefaults(old);
    for (const s of seed.scans) expect(loaded.scans.find((x) => x.id === s.id)!.images).toEqual(s.images);
    expect(loaded.scans.find((x) => x.id === "p1-scan-1")!.images).toBeUndefined();
  });

  test("[REQ-CW-9] every sample scan image has a source, author and licence", () => {
    for (const s of seedClinic().scans) {
      expect(s.images?.length).toBeGreaterThan(0);
      for (const img of s.images!) {
        expect(img.src).toMatch(/^\/scans\/[a-z0-9-]+\.jpg$/);
        expect(img.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
        expect(img.author).not.toBe("");
        expect(img.licence).toMatch(/^CC /);
      }
    }
  });
});
