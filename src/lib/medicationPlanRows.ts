// Modelo de la tabla de la pauta de medicación: una fila por hora y una fila
// extra «Sin hora» para las tomas guardadas sin hora, para que sigan siendo
// editables (la edición se abre pulsando la dosis de la celda).

export type PlanTimeRow = {
  medication_name: string;
  dose: string | null;
  schedule_time: string | null;
};

export const NO_TIME_LABEL = "Sin hora";

const SLOT_ORDER = ["Mañana", "Mediodía", "Tarde", "Media tarde", "Noche"];

/** Ordena franjas (Mañana, Mediodía…) y horas concretas en orden del día. */
export function compareSlots(a: string, b: string) {
  const rank = (t: string) => {
    const i = SLOT_ORDER.indexOf(t);
    if (i >= 0) return [8, 13, 16, 18, 21][i]! * 60;
    const m = /^(\d{1,2}):(\d{2})/.exec(t);
    return m ? Number(m[1]) * 60 + Number(m[2]) : 9999;
  };
  return rank(a) - rank(b) || a.localeCompare(b);
}

export type PlanTableEntry<T extends PlanTimeRow> = {
  /** La hora de la fila, o null en la fila de las tomas sin hora. */
  time: string | null;
  key: string;
  label: string;
  /** Una celda por medicamento, en el mismo orden que `medicines`. */
  cells: (T | null)[];
};

export function buildPlanTable<T extends PlanTimeRow>(rows: T[]) {
  const medicines = [...new Set(rows.map((row) => row.medication_name))];
  const times = [
    ...new Set(rows.map((row) => row.schedule_time).filter((time): time is string => Boolean(time))),
  ].sort(compareSlots);

  const entries: PlanTableEntry<T>[] = times.map((time) => ({
    time,
    key: time,
    label: time,
    cells: medicines.map(
      (medicine) => rows.find((row) => row.medication_name === medicine && row.schedule_time === time) ?? null,
    ),
  }));

  // Las tomas sin hora no tienen celda en ninguna fila horaria: se agrupan en
  // una fila propia para poder seguirlas editando o retirando de la pauta.
  if (rows.some((row) => !row.schedule_time)) {
    entries.push({
      time: null,
      key: "__sin_hora__",
      label: NO_TIME_LABEL,
      cells: medicines.map(
        (medicine) => rows.find((row) => row.medication_name === medicine && !row.schedule_time) ?? null,
      ),
    });
  }

  return { medicines, entries };
}
