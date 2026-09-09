import { useEffect, useState } from "react";

const DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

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
        const next = event.target.value.replace(/[^\d/]/g, "").slice(0, 10);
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
  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={5}
      placeholder="HH:mm"
      value={value}
      required={required}
      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
      title="Introduce la hora en formato de 24 horas, por ejemplo 18:30"
      onChange={(event) => {
        const next = event.target.value.replace(/[^\d:]/g, "").slice(0, 5);
        onChange(next === "" || TIME_RE.test(next) ? next : next);
      }}
      className={className}
    />
  );
}