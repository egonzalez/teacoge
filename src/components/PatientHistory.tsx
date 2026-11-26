import { useEffect, useState } from "react";
import { FileText, LineChart as ChartIcon, List, Sparkles, X } from "lucide-react";
import { toast } from "sonner";

import { findPatterns } from "@/lib/patterns";
import { exportSummaryPdf } from "@/lib/report";
import { exportCombinedExcel } from "@/lib/combinedExcel";
import { CombinedChart, KindChart } from "@/components/KindChart";
import { PeriodEpisodes } from "@/components/PeriodEpisodes";
import { IntensityCalendar } from "@/components/ChartViews";
import { LocationButton } from "@/components/LocationButton";
import { ModalPortal } from "@/components/ModalPortal";
import { SpanishDateInput } from "@/components/SpanishDateTimeInput";
import { useAllLogs } from "@/hooks/useAllLogs";
import { useAppMode } from "@/hooks/useAppMode";
import { KIND_ACCENT, KIND_LABEL, formatDay, formatTime, type LogKind } from "@/lib/logs";
import { SPHINCTER_RECORD_TILE, sphincterChartKey } from "@/lib/sphincterChart";
import { historyCategories } from "@/lib/historyCategories";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useProfileIdentity } from "@/hooks/useRole";
import { isParentProfile } from "@/lib/parentAccess";

const PERIODS: { key: string; label: string; days: number | null }[] = [
  { key: "7", label: "7 días", days: 7 },
  { key: "30", label: "30 días", days: 30 },
  { key: "90", label: "3 meses", days: 90 },
  { key: "all", label: "Todo", days: null },
  { key: "custom", label: "Otro (elegir fechas)", days: null },
];

export function PatientHistoryDialog({
  patientId,
  patientName,
  canWrite = true,
  initialKind,
  schoolMode = false,
  onClose,
}: {
  patientId: string;
  patientName: string;
  canWrite?: boolean;
  initialKind?: LogKind | null;
  schoolMode?: boolean;
  isFamily?: boolean;
  onClose: () => void;
}) {
  const logs = useAllLogs(true);
  const { user } = useAuth();
  const { role, relation } = useProfileIdentity(user?.id);
  const parent = isParentProfile(role, relation);
  const { therapistMode } = useAppMode();
  const behaviorOnly = therapistMode || schoolMode;
  const { kinds: KINDS, combinedKinds } = historyCategories(behaviorOnly, parent);
  const [combined, setCombined] = useState(false);
  const [period, setPeriod] = useState("30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openKind, setOpenKind] = useState<LogKind | null>(initialKind ?? null);
  const [view, setView] = useState<"list" | "chart">("list");
  const [day, setDay] = useState<string | null>(null);
  const [combinedDay, setCombinedDay] = useState<string | null>(null);

  const q = "";
  const [patterns, setPatterns] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const custom = period === "custom";
  const days = PERIODS.find((p) => p.key === period)?.days ?? null;
  const since = days ? Date.now() - days * 86400000 : null;

  const needle = q.trim().toLowerCase();
  const matches = (e: { title: string; subtitle: string; keywords: string }) =>
    !needle ||
    `${e.title} ${e.subtitle} ${e.keywords}`.toLowerCase().includes(needle);

  const rows = (logs.data ?? []).filter((e) => {
    if (e.patientId !== patientId) return false;
    if (e.kind === "MEDICATION" && !parent) return false;
    if (behaviorOnly && e.kind !== "ABC") return false;
    if (!matches(e)) return false;
    if (custom) {
      const d = e.at.slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    }
    if (since && new Date(e.at).getTime() < since) return false;
    return true;
  });

  const kindRows = openKind ? rows.filter((e) => e.kind === openKind) : [];
  const listRows = day ? kindRows.filter((e) => e.at.slice(0, 10) === day) : kindRows;

  const groups = new Map<string, typeof rows>();
  for (const e of listRows) {
    const key = e.at.slice(0, 10);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  const open = (kind: LogKind, mode: "list" | "chart") => {
    setDay(null);
    setCombined(false);
    setPatterns(false);
    if (openKind === kind && view === mode) {
      setOpenKind(null);
      return;
    }
    setOpenKind(kind);
    setView(mode);
  };

  const renderGroups = (g: Map<string, typeof rows>) => (
                      <div className="mt-2 grid max-h-72 gap-3 overflow-y-auto">
                        {[...g.entries()].map(([d, list]) => (
                          <div key={d}>
                            <p className="text-[14px] font-extrabold">
                              {formatDay(`${d}T12:00:00.000Z`)}
                            </p>
                            <div className="mt-1.5 space-y-2">
                              {list.map((e) => (
                                <div
                                  key={e.id}
                                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-xl bg-cream p-2.5"
                                >
                                  <span
                                    className={`grid size-9 place-items-center rounded-xl font-display text-sm font-semibold ${e.kind === "SPHINCTER" ? SPHINCTER_RECORD_TILE[sphincterChartKey(e.row)] : KIND_ACCENT[e.kind].tile}`}
                                  >
                                    {KIND_LABEL[e.kind][0]}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                                    <p className="break-words text-[13px] text-ink-soft">
                                      {formatTime(e.at)} · {e.subtitle}
                                    </p>
                                  </div>
                                  <LocationButton row={e.row} />
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
  );

  const combinedDayRows = combinedDay ? rows.filter((e) => combinedKinds.includes(e.kind) && e.at.slice(0, 10) === combinedDay) : [];
  const combinedGroups = new Map<string, typeof rows>(combinedDay ? [[combinedDay, combinedDayRows]] : []);

  return (
    <>
      <ModalPortal>
        <div className="fixed inset-0 z-[115] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
          <div className="card-note modal-panel w-full max-w-lg p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="break-words text-xl">Historial</h2>
                <p className="text-[13px] text-ink-soft">
                  {patientName} · {rows.length} registro{rows.length === 1 ? "" : "s"}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Periodo
                </span>
                <select
                  value={period}
                  onChange={(e) => {
                    setPeriod(e.target.value);
                    setDay(null);
                  }}
                  className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                >
                  {PERIODS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              {custom && (
                <>
                  <label className="grid gap-1.5">
                    <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                      Desde
                    </span>
                    <SpanishDateInput
                      value={from}
                      onChange={(v) => {
                        setFrom(v);
                        setDay(null);
                      }}
                      className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                      Hasta
                    </span>
                    <SpanishDateInput
                      value={to}
                      onChange={(v) => {
                        setTo(v);
                        setDay(null);
                      }}
                      className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                    />
                  </label>
                </>
              )}
            </div>

            {logs.isLoading && <div className="mt-3 h-24 animate-pulse rounded-2xl bg-canvas" />}

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {KINDS.map((kind) => {
                const count = rows.filter((e) => e.kind === kind).length;
                const active = openKind === kind;
                return (
                  <div
                    key={kind}
                    className={`flex items-center gap-2 rounded-2xl p-2 ${
                      active ? "bg-coral/10 ring-2 ring-coral" : "bg-canvas"
                    }`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-xl font-display text-sm font-semibold ${KIND_ACCENT[kind].tile}`}
                    >
                      {KIND_LABEL[kind][0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[14px] font-extrabold leading-tight">
                        {KIND_LABEL[kind]}
                      </p>
                      <p className="text-[12px] text-ink-soft">{count} reg.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => open(kind, "list")}
                      aria-label={`Ver registros de ${KIND_LABEL[kind]}`}
                      className={`grid size-8 shrink-0 place-items-center rounded-xl ${
                        active && view === "list" ? "bg-coral text-coral-ink" : "bg-cream"
                      }`}
                    >
                      <List className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => open(kind, "chart")}
                      aria-label={`Ver gráfico de ${KIND_LABEL[kind]}`}
                      className={`grid size-8 shrink-0 place-items-center rounded-xl ${
                        active && view === "chart" ? "bg-coral text-coral-ink" : "bg-cream"
                      }`}
                    >
                      <ChartIcon className="size-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {combinedKinds.length > 1 && (
              <button
                type="button"
                onClick={() => { setCombined((c) => !c); setOpenKind(null); setPatterns(false); }}
                className={`mt-2 flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-[14px] font-bold ${combined ? "bg-coral text-coral-ink" : "bg-cream"}`}
              >
                <ChartIcon className="size-4" />
                {combined ? "Ocultar gráfico conjunto" : `Ver ${combinedKinds.map((k) => KIND_LABEL[k]).join(", ")} en un mismo gráfico`}
              </button>
            )}

            {combined && (
              <div className="mt-3 rounded-2xl bg-canvas p-3">
                <p className="text-[15px] font-extrabold">Gráfico conjunto</p>
                <CombinedChart kinds={combinedKinds} entries={rows.filter((e) => combinedKinds.includes(e.kind))} onSelectDay={setCombinedDay} />
                {combinedDay && (
                  <div className="mt-3 rounded-2xl bg-cream/60 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-extrabold">Registros del día</p>
                      <button type="button" onClick={() => setCombinedDay(null)} className="text-[13px] font-bold text-coral underline">Cerrar</button>
                    </div>
                    {combinedDayRows.length === 0 ? <p className="mt-2 text-[13px] text-ink-soft">No hay registros este día.</p> : renderGroups(combinedGroups)}
                  </div>
                )}
                <IntensityCalendar entries={rows} />
              </div>
            )}

            {openKind && (
              <div className="mt-3 rounded-2xl bg-canvas p-3">
                <p className="text-[15px] font-extrabold">
                  {KIND_LABEL[openKind]} · {view === "chart" ? "gráfico" : "registros"}
                </p>

                {view === "chart" && (
                  <KindChart
                    kind={openKind}
                    entries={kindRows}
                    onSelectDay={(d) => {
                      setDay(d);
                      setView("list");
                    }}
                  />
                )}
                {view === "chart" && openKind === "ABC" && <IntensityCalendar entries={kindRows} />}

                {view === "list" && (
                  <>
                    {day && (
                      <button
                        type="button"
                        onClick={() => setDay(null)}
                        className="mt-1 text-[13px] font-bold text-coral underline"
                      >
                        Ver todos los días
                      </button>
                    )}
                    {listRows.length === 0 ? (
                      <p className="mt-2 text-[13px] text-ink-soft">
                        No hay registros en este periodo.
                      </p>
                    ) : (
                      renderGroups(groups)
                    )}
                  </>
                )}
              </div>
            )}

            {!openKind && !combined && !logs.isLoading && (
              <p className="mt-3 rounded-2xl bg-canvas p-4 text-[14px] text-ink-soft">
                Elige una tarjeta para ver sus registros o su gráfico.
              </p>
            )}

            {combined && <Button
              type="button"
              variant="secondary"
              onClick={() => setPatterns((v) => !v)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-canvas py-3 text-[15px] font-bold"
            >
              <Sparkles className="size-4" />
              {patterns ? "Ocultar patrones" : "Ver patrones automáticos"}
            </Button>}

            {combined && patterns && (
              <ul className="mt-2 grid gap-2 rounded-2xl bg-canvas p-3">
                {findPatterns(rows).map((line) => (
                  <li key={line} className="text-[14px] leading-snug">
                    · {line}
                  </li>
                ))}
              </ul>
            )}

            {!behaviorOnly && <PeriodEpisodes entries={(logs.data ?? []).filter((e) => e.patientId === patientId)} />}

            {canWrite && (
              <div className="mt-3 grid gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const label = custom
                      ? `${from ? new Date(`${from}T12:00:00`).toLocaleDateString("es-ES") : "inicio"} — ${to ? new Date(`${to}T12:00:00`).toLocaleDateString("es-ES") : "hoy"}`
                      : (PERIODS.find((p) => p.key === period)?.label ?? "");
                    try {
                      await exportSummaryPdf(patientName, label, rows);
                      toast.success("Informe resumen descargado");
                    } catch (err) {
                      toast.error(
                        err instanceof Error ? err.message : "No se pudo crear el informe",
                      );
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-canvas py-3.5 text-[15px] font-bold"
                >
                  <FileText className="size-4" />
                  Informe resumen (PDF)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const label = custom
                      ? `${from ? new Date(`${from}T12:00:00`).toLocaleDateString("es-ES") : "inicio"} — ${to ? new Date(`${to}T12:00:00`).toLocaleDateString("es-ES") : "hoy"}`
                      : (PERIODS.find((p) => p.key === period)?.label ?? "");
                    try {
                      await exportCombinedExcel(patientName, label, rows);
                      toast.success("Excel del historial descargado");
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "No se pudo crear el Excel");
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-canvas py-3.5 text-[15px] font-bold"
                >
                  <FileText className="size-4" />
                  Historial conjunto (Excel)
                </button>
              </div>
            )}
          </div>
        </div>
      </ModalPortal>

    </>
  );
}
