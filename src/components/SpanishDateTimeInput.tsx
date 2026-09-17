import { useEffect, useState } from "react";

const DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function formatDateTyping(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)]
    .filter(Boolean)
    .join("/");
}

function formatTimeTyping(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return [digits.slice(0, 2), digits.slice(2, 4)].filter(Boolean).join(":");
}

function dateForDisplay(value: string) {
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function dateForStorage(value: string) {
  const match = DATE_RE.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : "";
}

export function SpanishDateInput({
  value,
  onChange,
  className,
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
}) {
  const [display, setDisplay] = useState(() => dateForDisplay(value));

  useEffect(() => setDisplay(dateForDisplay(value)), [value]);

  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={10}
      placeholder="dd/mm/aaaa"
      value={display}
      required={required}
      pattern="(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}"
      title="Introduce la fecha como dd/mm/aaaa"
      onChange={(event) => {
        const next = formatDateTyping(event.target.value);
        setDisplay(next);
        const stored = dateForStorage(next);
        if (stored || next === "") onChange(stored);
      }}
      className={className}
    />
  );
}

export function Time24Input({
  value,
  onChange,
  className,
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
}) {
  const display = value ? formatTimeTyping(value) : "";
  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={5}
      placeholder="HH:mm"
      value={display}
      required={required}
      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
      title="Introduce la hora en formato de 24 horas, por ejemplo 18:30"
      onChange={(event) => {
        onChange(formatTimeTyping(event.target.value));
      }}
      className={className}
    />
  );
}

function dateTimeForDisplay(value: string) {
  if (!value) return "";
  const [date = "", time = ""] = value.split("T");
  return `${dateForDisplay(date)}${time ? ` ${time.slice(0, 5)}` : ""}`;
}

function dateTimeForStorage(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 12);
  if (digits.length !== 12) return "";
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);
  const hour = digits.slice(8, 10);
  const minute = digits.slice(10, 12);
  const date = `${day}/${month}/${year}`;
  const time = `${hour}:${minute}`;
  return DATE_RE.test(date) && TIME_RE.test(time) ? `${year}-${month}-${day}T${time}` : "";
}

function formatDateTimeTyping(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 12);
  const date = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)]
    .filter(Boolean)
    .join("/");
  const timeDigits = digits.slice(8, 12);
  const time = [timeDigits.slice(0, 2), timeDigits.slice(2, 4)].filter(Boolean).join(":");
  return `${date}${timeDigits ? ` ${time}` : ""}`;
}

export function SpanishDateTimeInput({
  value,
  onChange,
  className,
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
}) {
  const [display, setDisplay] = useState(() => dateTimeForDisplay(value));

  useEffect(() => setDisplay(dateTimeForDisplay(value)), [value]);

  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={16}
      placeholder="dd/mm/aaaa HH:mm"
      value={display}
      required={required}
      pattern="(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4} ([01][0-9]|2[0-3]):[0-5][0-9]"
      title="Introduce la fecha y la hora como dd/mm/aaaa HH:mm"
      onChange={(event) => {
        const next = formatDateTimeTyping(event.target.value);
        setDisplay(next);
        const stored = dateTimeForStorage(next);
        if (stored || next === "") onChange(stored);
      }}
      className={className}
    />
  );
}