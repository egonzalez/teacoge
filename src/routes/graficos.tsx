import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/AppShell";
import type { TimelineEntry } from "@/lib/logs";

export const Route = createFileRoute("/graficos")({
  head: () => ({
    meta: [
      { title: "Gráficos de crisis · ContiGO" },
      {
        name: "description",
        content:
          "Evolución de las crisis por día: suma de la intensidad registrada cada jornada para la persona acompañada.",
      },
      { property: "og:title", content: "Gráficos de crisis · ContiGO" },
      {
        property: "og:description",
        content: "Gráfico de líneas con la suma diaria de intensidad de las crisis.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChartsPage,
});

function crisisSeries(entries: TimelineEntry[]) {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "ABC") continue;
    const day = e.at.slice(0, 10);
    const raw = e.row["intensity"];
    const intensity = typeof raw === "number" ? raw : 0;
    byDay.set(day, (byDay.get(day) ?? 0) + intensity);
  }
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-30)
    .map(([day, total]) => ({
      day,
      label: new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
      }),
      total,
    }));
}

function ChartsPage() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <AppShell>
      {({ patient, logs, loading }) => {
        const data = crisisSeries(logs?.entries ?? []);
        return (
          <>
            <h1 className="text-2xl sm:text-3xl">Gráficos</h1>
            <p className="mt-1 text-[15px] text-ink-soft">{patient.first_name}</p>

            {loading && <div className="card-note mt-4 h-56 animate-pulse" />}

            {!loading && data.length === 0 && (
              <p className="card-note mt-4 p-5 text-[15px] text-ink-soft">
                Todavía no hay crisis registradas para mostrar el gráfico.
              </p>
            )}

            {!loading && data.length > 0 && (
              <div className="card-note mt-4 p-3.5">
                <p className="text-[17px] font-extrabold">Crisis por día</p>
                <p className="text-[13px] text-ink-soft">
                  Suma de la intensidad de las crisis de cada día.
                </p>
                <div className="mt-3 h-64 w-full">
                  {ready && (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                        <CartesianGrid strokeDasharray="4 4" stroke="currentColor" opacity={0.15} />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip
                          formatter={(value: number) => [`${value}`, "Intensidad total"]}
                          labelFormatter={(label: string) => `Día ${label}`}
                        />
                        <Line
                          type="monotone"
                          dataKey="total"
                          stroke="var(--color-berry, #b3306b)"
                          strokeWidth={3}
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            )}
          </>
        );
      }}
    </AppShell>
  );
}
