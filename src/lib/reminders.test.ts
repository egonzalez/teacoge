import { describe, expect, it, vi, afterEach } from "vitest";
import { dueReminders, nextOccurrence, type Reminder } from "./reminders";

const reminder: Reminder = { id: "dated", patient_id: "person", title: "Cita", kind: "OTHER", time_of_day: "09:30", weekdays: [], note: null, enabled: true, scheduled_date: "2026-11-04" };
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
describe("recordatorios con fecha", () => {
  it("avisa en la fecha y hora indicadas sin repetirse al día siguiente", () => {
    expect(nextOccurrence(reminder, new Date(2026, 10, 3, 10))?.getTime()).toBe(new Date(2026, 10, 4, 9, 30).getTime());
    expect(nextOccurrence(reminder, new Date(2026, 10, 4, 9, 31))).toBeNull();
  });
  it("no programa avisos desactivados", () => {
    expect(nextOccurrence({ ...reminder, enabled: false }, new Date(2026, 10, 3))).toBeNull();
  });
  it("emite el texto solo cuando llega la fecha y hora", () => {
    vi.useFakeTimers();
    const notify = vi.fn(function () {});
    Object.assign(notify, { permission: "granted" });
    vi.stubGlobal("window", {});
    Object.defineProperty(window, "Notification", { value: notify });
    vi.stubGlobal("Notification", notify);
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) });
    vi.setSystemTime(new Date(2026, 10, 3, 9, 30));
    dueReminders([reminder], () => "Persona");
    expect(notify).not.toHaveBeenCalled();
    vi.setSystemTime(new Date(2026, 10, 4, 9, 30));
    dueReminders([reminder], () => "Persona");
    expect(notify).toHaveBeenCalledWith("Otro · Persona", expect.objectContaining({ body: "Cita" }));
    dueReminders([reminder], () => "Persona");
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
describe("periodicidad", () => {
  it("diario desde la fecha de inicio", () => {
    const r = { ...reminder, repeat: "DAILY" };
    expect(nextOccurrence(r, new Date(2026, 10, 1))?.getTime()).toBe(new Date(2026, 10, 4, 9, 30).getTime());
    expect(nextOccurrence(r, new Date(2026, 10, 4, 10))?.getTime()).toBe(new Date(2026, 10, 5, 9, 30).getTime());
  });
  it("mensual el mismo día del mes", () => {
    const r = { ...reminder, repeat: "MONTHLY" };
    expect(nextOccurrence(r, new Date(2026, 10, 4, 10))?.getTime()).toBe(new Date(2026, 11, 4, 9, 30).getTime());
  });
  it("semanal solo los días elegidos", () => {
    const r = { ...reminder, repeat: "WEEKLY", weekdays: [1] };
    expect(nextOccurrence(r, new Date(2026, 10, 4, 10))?.getDay()).toBe(1);
  });
});
