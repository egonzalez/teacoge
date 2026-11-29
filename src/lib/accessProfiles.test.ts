import { describe, expect, it } from "vitest";
import { ACCESS_PROFILES, invitationProfileSchema } from "./accessProfiles";

describe("perfiles familiares en accesos", () => {
  it("Madre conserva MOTHER con el rol familiar", () => {
    const profile = ACCESS_PROFILES.find((p) => p.key === "MOTHER");
    expect(profile && invitationProfileSchema.parse(profile)).toEqual({ role: "FAMILY", relation: "MOTHER" });
  });
  it("Padre conserva FATHER con el rol familiar", () => {
    const profile = ACCESS_PROFILES.find((p) => p.key === "FATHER");
    expect(profile && invitationProfileSchema.parse(profile)).toEqual({ role: "FAMILY", relation: "FATHER" });
  });
  it("el parentesco no concede un perfil familiar a un terapeuta", () => {
    expect(invitationProfileSchema.safeParse({ role: "THERAPIST", relation: "FATHER" }).success).toBe(false);
  });
});