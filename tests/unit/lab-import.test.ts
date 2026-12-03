// Unit tests of the lab file import (src/screens/lab-import/logic.ts): row validation and unit conversion.
import { describe, expect, test } from "vitest";
import { seedClinic } from "@/domain/data";
import { FT4_NGDL_TO_PMOL, isValid, previewFile } from "@/screens/lab-import/logic";

const db = seedClinic();
const HEADER = "patient_id,date,tsh,tsh_unit,ft4,ft4_unit";
const row = (line: string) => {
  const preview = previewFile(db, "test.csv", `${HEADER}\n${line}\n`);
  expect(preview.fileError).toBeUndefined();
  return preview.rows[0];
};

describe("lab-import row validation", () => {
  test("[REQ-LAB-1] a valid row has no errors", () => {
    const r = row("p1,2026-12-01,5.6,mIU/L,15.2,pmol/L");
    expect(r.errors).toEqual([]);
    expect(isValid(r)).toBe(true);
    expect(r.tsh).toMatchObject({ value: 5.6, converted: false });
    expect(r.ft4).toMatchObject({ value: 15.2, converted: false });
  });

  test("[REQ-LAB-1] free T4 in ng/dL is converted to pmol/L", () => {
    const r = row("p1,2026-12-01,5.6,mIU/L,1.1,ng/dL");
    expect(isValid(r)).toBe(true);
    expect(r.ft4).toMatchObject({ raw: "1.1", unit: "ng/dL", value: Math.round(1.1 * FT4_NGDL_TO_PMOL * 10) / 10, converted: true });
    expect(r.ft4.value).toBe(14.2);
  });

  test("[REQ-LAB-1] an unknown patient is an error", () => {
    expect(row("p9,2026-11-30,2.0,mIU/L,15.0,pmol/L").errors).toEqual([{ code: "unknownPatient", field: "patient" }]);
  });

  test("[REQ-LAB-1] a missing value is an error", () => {
    expect(row("p6,2026-11-30,,mIU/L,14.1,pmol/L").errors).toEqual([{ code: "missingValue", field: "tsh" }]);
    expect(row(",2026-11-30,2.0,mIU/L,14.1,pmol/L").errors).toEqual([{ code: "missingValue", field: "patient" }]);
  });

  test("[REQ-LAB-1] an unknown unit is an error", () => {
    expect(row("p5,2026-11-29,0.8,mg/L,16.0,pmol/L").errors).toEqual([{ code: "unknownUnit", field: "tsh" }]);
  });

  test("[REQ-LAB-1] an impossible value or date is an error", () => {
    expect(row("p5,2026-11-30,-1.2,mIU/L,16.0,pmol/L").errors).toEqual([{ code: "impossibleValue", field: "tsh" }]);
    expect(row("p5,2026-11-30,2.0,mIU/L,500,pmol/L").errors).toEqual([{ code: "impossibleValue", field: "ft4" }]);
    expect(row("p5,2026-02-30,2.0,mIU/L,16.0,pmol/L").errors).toEqual([{ code: "impossibleValue", field: "date" }]);
    expect(row("p5,2099-01-01,2.0,mIU/L,16.0,pmol/L").errors).toEqual([{ code: "impossibleValue", field: "date" }]);
  });

  test("[REQ-LAB-1] a duplicate result is an error", () => {
    expect(row("p7,2026-08-24,2.1,mIU/L,15.8,pmol/L").errors).toEqual([{ code: "duplicate", field: "date" }]);
    const preview = previewFile(db, "test.csv", `${HEADER}\np3,2026-11-30,3.4,mIU/L,15.2,pmol/L\np3,2026-11-30,3.4,mIU/L,15.2,pmol/L\n`);
    expect(preview.rows.map((r) => r.errors.map((e) => e.code))).toEqual([[], ["duplicate"]]);
  });
});
