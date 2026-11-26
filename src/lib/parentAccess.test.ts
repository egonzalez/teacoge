import { describe, expect, it } from "vitest";
import { canEditPatientProfile, isParentProfile } from "./parentAccess";

describe("parent-only patient and medication access", () => {
  it("only Padre and Madre can see medication", () => {
    expect(isParentProfile("FAMILY", "FATHER")).toBe(true);
    expect(isParentProfile("FAMILY", "MOTHER")).toBe(true);
    for (const role of ["THERAPIST", "EDUCATOR", "SUPPORT", "PATIENT_TEA", "ADMIN"]) {
      expect(isParentProfile(role, null)).toBe(false);
      expect(isParentProfile(role, "FATHER")).toBe(false);
    }
    expect(isParentProfile("FAMILY", null)).toBe(false);
    expect(isParentProfile(null, null)).toBe(false);
  });
  it("only a parent with write access can edit the child's profile", () => {
    expect(canEditPatientProfile("FAMILY", "FATHER", true)).toBe(true);
    expect(canEditPatientProfile("FAMILY", "MOTHER", true)).toBe(true);
    expect(canEditPatientProfile("FAMILY", "MOTHER", false)).toBe(false);
    for (const role of ["THERAPIST", "EDUCATOR", "SUPPORT", "ADMIN"]) {
      expect(canEditPatientProfile(role, null, true)).toBe(false);
    }
  });
});