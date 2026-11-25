import { describe, expect, it } from "vitest";
import { buildReminderCalendar } from "./reminderCalendar";
import type { Reminder } from "./reminders";

const now = new Date(2026, 10, 24, 10, 0);
const base: Reminder = { id: "reminder-1", patient_id: "person-1", title: "Tomar medicación", kind: "MEDICATION", time_of_day: "11:30", weekdays: [], note: null, enabled: true };
const unfold = (text: string) => text.replace(/\r\n /g, "");

describe("calendario local de recordatorios", () => {
  it("exports dated reminders once at their local hour with an alarm at the event time", () => {
    const { content, count } = buildReminderCalendar([{ ...base, scheduled_date: "2026-11-25" }], "Julia", now);
    expect(count).toBe(1);
    expect(content).toContain("DTSTART:20261125T113000");
    expect(content).not.toContain("RRULE:");
    expect(content).toContain("TRIGGER:PT0S\r\nACTION:DISPLAY");
  });
  it("preserves selected recurring weekdays", () => {
    const { content } = buildReminderCalendar([{ ...base, weekdays: [1, 3, 5] }], "Julia", now);
    expect(content).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR");
    expect(content).toContain("DTSTART:20261125T113000");
  });
  it("preserves daily recurrence when no weekdays are selected", () => {
    expect(buildReminderCalendar([base], "Julia", now).content).toContain("BYDAY=SU,MO,TU,WE,TH,FR,SA");
  });
  it("does not export disabled, past dated or invalid reminders", () => {
    expect(buildReminderCalendar([{ ...base, enabled: false }, { ...base, scheduled_date: "2026-11-23" }, { ...base, time_of_day: "25:00" }, { ...base, scheduled_date: "2027-02-31" }], "Julia", now).count).toBe(0);
  });
  it("escapes user data so notes cannot inject calendar properties", () => {
    const { content } = buildReminderCalendar([{ ...base, note: "Una nota\nBEGIN:VEVENT;otra,\\" }], "Julia", now);
    expect(unfold(content)).toContain("DESCRIPTION:Una nota\\nBEGIN:VEVENT\\;otra\\,\\\\");
    expect(content.split("\r\nBEGIN:VEVENT\r\n")).toHaveLength(2);
  });
  it("folds Unicode lines at 75 bytes and keeps stable identifiers for reimports", () => {
    const { content } = buildReminderCalendar([{ ...base, title: "Medicación ".repeat(30) }], "Julia", now);
    for (const line of content.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(unfold(content)).toContain(`SUMMARY:${"Medicación ".repeat(30)} · Julia`);
    expect(content).toContain("UID:reminder-1@teacoge.local");
  });
});
import { buildReminderCalendar as build2 } from "./reminderCalendar";
describe("duración y periodicidad en el calendario", () => {
  it("usa la duración y la regla mensual", () => {
    const { content } = build2([{ id: "m", patient_id: "p", title: "Cita", kind: "OTHER", time_of_day: "09:30", weekdays: [], note: null, enabled: true, scheduled_date: "2026-11-04", duration_minutes: 30, repeat: "MONTHLY" }], "Ana", new Date(2026, 10, 1));
    expect(content).toContain("DURATION:PT30M");
    expect(content).toContain("RRULE:FREQ=MONTHLY");
  });
});
