import { GraduationCap, Heart, Shield, ShieldCheck, Stethoscope } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type AppRole = "FAMILY" | "THERAPIST" | "EDUCATOR";

/** Opciones que la persona elige al crear su cuenta. */
export const PROFILE_CHOICES: {
  key: string;
  label: string;
  role: AppRole;
  relation: string | null;
}[] = [
  { key: "MOTHER", label: "Madre", role: "FAMILY", relation: "MOTHER" },
  { key: "FATHER", label: "Padre", role: "FAMILY", relation: "FATHER" },
  { key: "GUARDIAN", label: "Tutor/a legal", role: "FAMILY", relation: "GUARDIAN" },
  { key: "THERAPIST", label: "Especialista", role: "THERAPIST", relation: null },
  { key: "EDUCATOR", label: "Docente", role: "EDUCATOR", relation: null },
];

const ICONS: Record<string, { label: string; Icon: LucideIcon }> = {
  MOTHER: { label: "Madre", Icon: Heart },
  FATHER: { label: "Padre", Icon: Shield },
  GUARDIAN: { label: "Tutor/a", Icon: ShieldCheck },
  THERAPIST: { label: "Especialista", Icon: Stethoscope },
  EDUCATOR: { label: "Docente", Icon: GraduationCap },
  ADMIN: { label: "Administrador", Icon: ShieldCheck },
  FAMILY: { label: "Familia", Icon: ShieldCheck },
};

/** Etiqueta e icono con los que se representa a la persona conectada. */
export function roleIdentity(role?: string | null, relation?: string | null) {
  if (relation && ICONS[relation]) return ICONS[relation]!;
  if (role && ICONS[role]) return ICONS[role]!;
  return ICONS["FAMILY"]!;
}
