import { z } from "zod";

export const ACCESS_PROFILES = [
  { key: "MOTHER", label: "Madre", role: "FAMILY", relation: "MOTHER" },
  { key: "FATHER", label: "Padre", role: "FAMILY", relation: "FATHER" },
  { key: "THERAPIST", label: "Terapeuta", role: "THERAPIST", relation: null },
  { key: "EDUCATOR", label: "Docente", role: "EDUCATOR", relation: null },
  { key: "SUPPORT", label: "Apoyo", role: "SUPPORT", relation: null },
] as const;

export const invitationProfileSchema = z.object({
  role: z.enum(["FAMILY", "THERAPIST", "EDUCATOR", "SUPPORT"]).default("THERAPIST"),
  relation: z.enum(["MOTHER", "FATHER"]).nullable().optional(),
}).refine((p) => !p.relation || p.role === "FAMILY", "El parentesco solo corresponde al perfil familiar");

export function accessProfileLabel(role: string | null, relation?: string | null) {
  const choice = ACCESS_PROFILES.find((p) => p.role === role && (role !== "FAMILY" || p.relation === (relation ?? null)));
  return choice?.label ?? (role === "FAMILY" ? "Familia" : role === "PATIENT_TEA" ? "Persona TEA" : role ?? "Sin perfil");
}