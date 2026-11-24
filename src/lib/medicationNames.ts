// Nombres de medicamento ya usados en la pauta, listos para un desplegable.
// Sin duplicados (aunque cambien de mayúsculas), sin vacíos y en orden alfabético español.
export function existingMedicationNames(names: (string | null | undefined)[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of names) {
    const name = (raw ?? "").trim();
    if (!name) continue;
    const key = name.toLocaleLowerCase("es");
    if (!seen.has(key)) seen.set(key, name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
}
