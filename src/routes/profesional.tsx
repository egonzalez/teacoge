import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/AppShell";
import { ENVIRONMENT_LABEL, FUNCTION_LABEL } from "@/lib/logs";

export const Route = createFileRoute("/profesional")({
  head: () => ({
    meta: [
      { title: "Dashboard profesional · AutoABC Log" },
      {
        name: "description",
        content:
          "Análisis conductual para terapeutas y educadores: incidentes por hora y entorno, función conductual estimada y correlaciones bioconductuales.",
      },
      { property: "og:title", content: "Dashboard profesional · AutoABC Log" },
      {
        property: "og:description",
        content: "Picos de incidentes por hora, hogar vs escuela y correlaciones con sueño y digestión.",
      },
    ],
  }),
  component: ProfessionalPage,
});

const BUCKETS = [
  { label: "0-6h", from: 0, to: 6 },
  { label: "6-9h", from: 6, to: 9 },
  { label: "9-12h", from: 9, to: 12 },
  { label: "12-15h", from: 12, to: 15 },
  { label: "15-18h", from: 15, to: 18 },
  { label: "18-21h", from: 18, to: 21 },
  { label: "21-24h", from: 21, to: 24 },
];

const FUNCTIONS = ["ESCAPE", "TANGIBLE", "SENSORY", "ATTENTION"] as const;
const FN_BAR: Record<string, string> = {
  ESCAPE: "bg-berry",
  TANGIBLE: "bg-butter",
  SENSORY: "bg-sky",
  ATTENTION: "bg-mint",
};

const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown) => (typeof v === "number" ? v : 0);

function ProfessionalPage() {
  return (
    <AppShell>
      {({ patient, logs, loading }) => {
        const abc = logs?.abc ?? [];
        const sleep = logs?.sleep ?? [];

        const buckets = BUCKETS.map((b) => {
          const inBucket = abc.filter((e) => {
            const h = new Date(s(e["timestamp"])).getHours();
            return h >= b.from && h < b.to;
          });
          return {
            ...b,
            home: inBucket.filter((e) => s(e["environment"]) !== "SCHOOL").length,
            school: inBucket.filter((e) => s(e["environment"]) === "SCHOOL").length,
          };
        });
        const peak = Math.max(1, ...buckets.map((b) => Math.max(b.home, b.school)));

        const total = abc.length || 1;
        const fnPercents = FUNCTIONS.map((f) => ({
          key: f,
          label: FUNCTION_LABEL[f] ?? f,
          pct: Math.round((abc.filter((e) => s(e["inferred_function"]) === f).length / total) * 100),
        }));

        const avgAwakenings = sleep.length
          ? sleep.reduce((acc, r) => acc + n(r["awakenings"]), 0) / sleep.length
          : 0;
        const badNights = sleep.filter((r) => n(r["awakenings"]) > avgAwakenings).length;
        const highIntensity = abc.filter((e) => n(e["intensity"]) >= 4).length;
        const sensory = abc.filter((e) => s(e["inferred_function"]) === "SENSORY").length;

        return (
          <>
            <p className="text-xs font-bold tracking-[0.2em] text-berry uppercase">
              Vista Profesional
            </p>
            <h1 className="mt-1 text-2xl text-balance sm:text-3xl">
              Análisis conductual de {patient.first_name}
            </h1>
            <p className="mt-1 text-[13px] text-ink-soft">
              {abc.length} eventos ABC registrados · {sleep.length} noches
            </p>

            {loading ? (
              <div className="card-note mt-5 h-56 animate-pulse" />
            ) : (
              <div className="mt-5 grid gap-4 lg:grid-cols-5">
                <div className="card-note p-4 lg:col-span-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                    <p className="truncate text-sm font-bold">Incidentes por hora y entorno</p>
                    <div className="flex shrink-0 items-center gap-3 text-[11px] font-bold">
                      <span className="flex items-center gap-1">
                        <span className="size-2.5 rounded-full bg-berry" />
                        {ENVIRONMENT_LABEL["HOME"]}
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="size-2.5 rounded-full bg-sky" />
                        {ENVIRONMENT_LABEL["SCHOOL"]}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex h-40 items-end gap-1.5 sm:gap-3">
                    {buckets.map((b) => (
                      <div key={b.label} className="flex flex-1 flex-col items-center gap-2">
                        <div className="flex h-full w-full items-end gap-1">
                          <div
                            className="flex-1 rounded-t-md bg-berry/70"
                            style={{ height: `${(b.home / peak) * 100}%` }}
                          />
                          <div
                            className="flex-1 rounded-t-md bg-sky/80"
                            style={{ height: `${(b.school / peak) * 100}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-ink-soft">{b.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card-note p-4 lg:col-span-2">
                  <p className="text-sm font-bold">Función conductual estimada</p>
                  <div className="mt-4 space-y-3">
                    {fnPercents.map((f) => (
                      <div key={f.key}>
                        <div className="flex justify-between text-[12px] font-bold">
                          <span>{f.label}</span>
                          <span>{f.pct}%</span>
                        </div>
                        <div className="mt-1 h-3 overflow-hidden rounded-full bg-canvas">
                          <div
                            className={`h-full rounded-full ${FN_BAR[f.key]}`}
                            style={{ width: `${f.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <CorrelationCard
                  title="Descanso y crisis"
                  detail={`${badNights} noches con más despertares de la media (${avgAwakenings.toFixed(1)})`}
                  metric={`${highIntensity} crisis intensas`}
                />
                <CorrelationCard
                  title="Sensorialidad"
                  detail="Eventos con función sensorial sobre el total registrado"
                  metric={`${Math.round((sensory / total) * 100)}%`}
                />
                <CorrelationCard
                  title="Entorno dominante"
                  detail="Dónde se concentran los incidentes registrados"
                  metric={
                    abc.filter((e) => s(e["environment"]) === "SCHOOL").length >
                    abc.filter((e) => s(e["environment"]) !== "SCHOOL").length
                      ? "Escuela"
                      : "Hogar"
                  }
                />
              </div>
            )}
          </>
        );
      }}
    </AppShell>
  );
}

function CorrelationCard({
  title,
  detail,
  metric,
}: {
  title: string;
  detail: string;
  metric: string;
}) {
  return (
    <div className="card-note grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 lg:col-span-5">
      <div className="min-w-0">
        <p className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">{title}</p>
        <p className="text-[15px] font-bold">{detail}</p>
      </div>
      <span className="shrink-0 rounded-full bg-coral/15 px-3 py-1.5 text-sm font-bold text-coral">
        {metric}
      </span>
    </div>
  );
}
