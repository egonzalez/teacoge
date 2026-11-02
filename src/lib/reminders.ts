export type Reminder = {
  id: string;
  patient_id: string;
  title: string;
  kind: string;
  time_of_day: string;
  weekdays: number[];
  note: string | null;
  enabled: boolean;
  scheduled_date?: string | null;
};

export const REMINDER_KIND: Record<string, string> = {
  MEDICATION: "Medicación",
  MEAL: "Comida",
  SLEEP: "Descanso",
  BEHAVIOR: "Conducta",
  PERIOD: "Menstruación",
  ROUTINE: "Rutina",
  OTHER: "Otro",
};

/** Tipos que se gestionan desde la pantalla de rutinas diarias. */
export const ROUTINE_KINDS = ["BEHAVIOR", "SLEEP", "PERIOD"] as const;

export const WEEKDAYS = [
  { v: 1, label: "L" },
  { v: 2, label: "M" },
  { v: 3, label: "X" },
  { v: 4, label: "J" },
  { v: 5, label: "V" },
  { v: 6, label: "S" },
  { v: 0, label: "D" },
];

export function weekdaysLabel(days: number[]) {
  if (days.length >= 7) return "Todos los días";
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return "Días de escuela";
  return WEEKDAYS.filter((d) => days.includes(d.v))
    .map((d) => d.label)
    .join(" ");
}

/** Próxima vez que sonará el recordatorio, o null si no está activo. */
export function nextOccurrence(reminder: Reminder, from = new Date()): Date | null {
  if (!reminder.enabled || !reminder.time_of_day) return null;
  const [hs, ms] = reminder.time_of_day.split(":");
  const h = Number(hs);
  const m = Number(ms);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  if (reminder.scheduled_date) {
    const at = new Date(`${reminder.scheduled_date}T${reminder.time_of_day.slice(0, 5)}:00`);
    return Number.isFinite(at.getTime()) && at.getTime() > from.getTime() ? at : null;
  }
  const days = reminder.weekdays.length ? reminder.weekdays : [0, 1, 2, 3, 4, 5, 6];
  for (let i = 0; i < 8; i += 1) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    d.setHours(h, m, 0, 0);
    if (d.getTime() <= from.getTime()) continue;
    if (days.includes(d.getDay())) return d;
  }
  return null;
}

export function formatNext(date: Date | null) {
  if (!date) return "sin próximas";
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  if (sameDay) return `hoy a las ${time}`;
  return `${date.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })} a las ${time}`;
}

/** Permiso del navegador para mostrar avisos. */
export function notificationsState(): "unsupported" | NotificationPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function askNotifications() {
  if (notificationsState() === "unsupported") return "unsupported" as const;
  return await Notification.requestPermission();
}

const KEY = "teacoge:reminders-fired";

function firedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveFired(set: Set<string>) {
  const today = new Date().toISOString().slice(0, 10);
  const kept = [...set].filter((k) => k.startsWith(today));
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* almacenamiento no disponible */
  }
}

/** Avisos que toca mostrar ahora mismo (misma minuto o hasta 10 min de retraso). */
export function dueReminders(reminders: Reminder[], patientName: (id: string) => string) {
  if (notificationsState() !== "granted") return;
  const now = new Date();
  const stamp = now.toISOString().slice(0, 10);
  const fired = firedSet();
  let changed = false;

  for (const r of reminders) {
    if (!r.enabled || !r.time_of_day) continue;
    const days = r.weekdays.length ? r.weekdays : [0, 1, 2, 3, 4, 5, 6];
    if (!r.scheduled_date && !days.includes(now.getDay())) continue;
    const [hs, ms] = r.time_of_day.split(":");
    const h = Number(hs);
    const m = Number(ms);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;
    const at = r.scheduled_date ? new Date(`${r.scheduled_date}T00:00:00`) : new Date(now);
    at.setHours(h, m, 0, 0);
    const diff = now.getTime() - at.getTime();
    if (diff < 0 || diff > 10 * 60000) continue;
    const key = `${stamp}:${r.id}:${r.time_of_day}`;
    if (fired.has(key)) continue;
    fired.add(key);
    changed = true;
    try {
      new Notification(`${REMINDER_KIND[r.kind] ?? "Recordatorio"} · ${patientName(r.patient_id)}`, {
        body: `${r.title}${r.note ? ` — ${r.note}` : ""}`,
        tag: key,
      });
    } catch {
      /* el navegador puede bloquear el aviso */
    }
  }

  if (changed) saveFired(fired);
}
