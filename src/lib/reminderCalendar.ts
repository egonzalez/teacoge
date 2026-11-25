import { nextOccurrence, reminderRepeat, type Reminder } from "@/lib/reminders";

const DAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function escapeText(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

/** RFC 5545 lines are folded at 75 UTF-8 octets, not 75 characters. */
function foldLine(line: string) {
  const encoder = new TextEncoder();
  let current = "";
  let bytes = 0;
  const parts: string[] = [];
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      parts.push(current);
      current = " ";
      bytes = 1;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n");
}

function localStamp(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

/** Floating local times preserve the wall-clock hour without a timezone service. */
export function buildReminderCalendar(reminders: Reminder[], patientName: string, now = new Date()) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TEAcoge//Recordatorios//ES", "CALSCALE:GREGORIAN"];
  let count = 0;
  for (const reminder of reminders) {
    const at = nextOccurrence(reminder, now);
    if (!at) continue;
    // Reject dates normalized by Date (for example 31 February).
    const repeat = reminderRepeat(reminder);
    if (repeat === "ONCE" && reminder.scheduled_date && localStamp(at).slice(0, 8) !== reminder.scheduled_date.replace(/-/g, "")) continue;
    const minutes = Math.max(1, Math.round(reminder.duration_minutes ?? 1));
    const title = `${reminder.title} · ${patientName}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeText(reminder.id)}@teacoge.local`,
      `DTSTAMP:${now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")}`,
      `DTSTART:${localStamp(at)}`,
      `DURATION:PT${minutes}M`,
      `SUMMARY:${escapeText(title)}`,
      `DESCRIPTION:${escapeText(reminder.note ?? "")}`,
    );
    if (repeat === "DAILY") lines.push("RRULE:FREQ=DAILY");
    if (repeat === "MONTHLY") lines.push("RRULE:FREQ=MONTHLY");
    if (repeat === "YEARLY") lines.push("RRULE:FREQ=YEARLY");
    if (repeat === "WEEKLY") {
      const days = reminder.weekdays.length ? [...new Set(reminder.weekdays)].sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5, 6];
      const codes = days.map((day) => DAY_CODES[day]).filter((day): day is string => Boolean(day));
      lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${codes.join(",")}`);
    }
    lines.push("BEGIN:VALARM", "TRIGGER:PT0S", "ACTION:DISPLAY", `DESCRIPTION:${escapeText(title)}`, "END:VALARM", "END:VEVENT");
    count += 1;
  }
  lines.push("END:VCALENDAR");
  return { count, content: `${lines.map(foldLine).join("\r\n")}\r\n` };
}

export function downloadReminderCalendar(content: string, fileName = "TEAcoge-recordatorios") {
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${fileName.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "recordatorio"}.ics`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}