/** The profile identity is read from the authenticated user's protected profile. */
export function isParentProfile(role?: string | null, relation?: string | null): boolean {
  return role === "FAMILY" && (relation === "MOTHER" || relation === "FATHER");
}

export function canEditPatientProfile(role: string | null, relation: string | null, canWrite: boolean): boolean {
  return canWrite && isParentProfile(role, relation);
}