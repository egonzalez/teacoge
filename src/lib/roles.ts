import { GraduationCap, HandHeart, Heart, Shield, ShieldCheck, Stethoscope } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type AppRole = "FAMILY" | "THERAPIST" | "EDUCATOR" | "SUPPORT";

/** Opciones que la persona elige al crear su cuenta. */
export const PROFILE_CHOICES: {
  key: string;
  label: string;
  role: AppRole;
  relation: string | null;
}[] = [
  { key: "MOTHER", label: "Madre", role: "FAMILY", relation: "MOTHER" },
  { key: "FATHER", label: "Padre", role: "FAMILY", relation: "FATHER" },
  { key: "THERAPIST", label: "Terapeuta", role: "THERAPIST", relation: null },
  { key: "EDUCATOR", label: "Docente", role: "EDUCATOR", relation: null },
  { key: "SUPPORT", label: "Apoyo", role: "SUPPORT", relation: null },
];

const ICONS: Record<string, { label: string; Icon: LucideIcon }> = {
  MOTHER: { label: "Madre", Icon: Heart },
  FATHER: { label: "Padre", Icon: Shield },
  THERAPIST: { label: "Terapeuta", Icon: Stethoscope },
  EDUCATOR: { label: "Docente", Icon: GraduationCap },
  SUPPORT: { label: "Apoyo", Icon: HandHeart },
  ADMIN: { label: "Administrador", Icon: ShieldCheck },
  FAMILY: { label: "Familia", Icon: ShieldCheck },
};

/** Etiqueta e icono con los que se representa a la persona conectada. */
export function roleIdentity(role?: string | null, relation?: string | null) {
  if (relation && ICONS[relation]) return ICONS[relation]!;
  if (role && ICONS[role]) return ICONS[role]!;
  return ICONS["FAMILY"]!;
}
