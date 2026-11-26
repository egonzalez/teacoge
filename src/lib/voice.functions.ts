import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isParentProfile } from "@/lib/parentAccess";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const STT_GATEWAY = "https://ai.gateway.lovable.dev/v1/audio/transcriptions";
const MODEL = "google/gemini-3.7-flash";
// Cadena de modelos de transcripción: se prueban en orden hasta obtener texto en español.
const STT_MODELS = [
  "openai/gpt-4o-transcribe",
  "google/gemini-3.5-transcribe",
  "openai/gpt-4o-mini-transcribe",
] as const;


const SYSTEM_PROMPT = `Eres un asistente clínico que convierte lenguaje natural en español en registros estructurados de una bitácora bioconductual para personas con TEA.
Devuelve SOLO JSON válido con esta forma:
{
 "summary": "resumen corto en español",
 "abc_events": [{"timestamp":"HH:MM","antecedent":"","triggers":"","behavior":"","intensity":1-5,"consequence":"","regulation":"","inferred_function":"ESCAPE|TANGIBLE|SENSORY|ATTENTION|UNKNOWN","environment":"HOME|SCHOOL|OTHER"}],
 "sphincter_logs": [{"timestamp":"HH:MM","type":"URINE|FECES","location":"TOILET|POTTY|DIAPER|ACCIDENT","initiative":"INDEPENDENT|PROMPTED|ACCIDENT","bristol_scale":1-7}],
 "meal_logs": [{"timestamp":"HH:MM","meal_type":"","food_description":"","amount_eaten_percentage":0-100,"sensory_rejection":""}],
 "sleep_logs": [{"sleep_start":"HH:MM","sleep_end":"HH:MM","awakenings":0,"quality":""}],
 "medication_logs": [{"scheduled_time":"HH:MM","administered_time":"HH:MM","medication_name":"","dose":"","side_effects":""}],
 "period_logs": [{"period_start":"HH:MM","period_end":"HH:MM","flow":"LIGHT|MEDIUM|HEAVY","pain":1-5,"notes":""}]
}
Una misma frase puede generar varios registros a la vez (por ejemplo esfínteres + evento ABC). Omite arrays vacíos si no aplican. No inventes datos que no se dicen.
Si la frase habla de la menstruación, la regla, el periodo o el sangrado, crea un registro en "period_logs": "flow" según la cantidad de sangrado (LIGHT leve, MEDIUM moderado, HEAVY abundante), "pain" del 1 al 5 si menciona dolor, "period_end" solo si dice que ha terminado, y el resto de detalles en "notes".
En cada conducta (abc_events) separa bien y rellena siempre que la frase lo permita:
- "antecedent": qué estaba pasando justo antes (situación, actividad, lugar, personas).
- "triggers": el desencadenante concreto (ruido, cambio de rutina, negativa, luz, transición...).
- "behavior": lo que hizo la persona.
- "consequence": qué pasó después y qué hicieron los adultos.
- "regulation": qué ayudó a calmarse o recuperar la calma (presión profunda, retirada a un espacio tranquilo, música, tiempo, respiración...).
Si algún dato no se dice, deja ese campo vacío en lugar de inventarlo.`;

function timeToIso(value: unknown): string {
  if (typeof value !== "string") return new Date().toISOString();
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return new Date().toISOString();
  const d = new Date();
  d.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return d.toISOString();
}

const clamp = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null;

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

async function callGateway(body: unknown) {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("Falta la clave de IA. Activa Lovable AI en el proyecto.");

  const res = await fetch(GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (res.status === 429) throw new Error("Demasiadas peticiones de IA. Prueba en un minuto.");
  if (res.status === 402) throw new Error("Sin créditos de IA disponibles.");
  if (!res.ok) throw new Error(`Error de IA (${res.status})`);

  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return json.choices?.[0]?.message?.content ?? "";
}

async function sttRequest(key: string, model: string, bytes: Uint8Array, ext: string, mime: string) {
  const form = new FormData();
  form.append("model", model);
  // Siempre en español: evita que el modelo traduzca o detecte otro idioma.
  form.append("language", "es");
  // Gemini no admite "prompt"; solo se envía a los modelos de OpenAI.
  if (model.startsWith("openai/")) {
    form.append(
      "prompt",
      "Transcribe literalmente en español de España. El audio siempre está en español y habla de conductas, comidas, sueño, esfínteres, menstruación o medicación.",
    );
  }
  form.append("file", new Blob([bytes as unknown as BlobPart], { type: mime }), `voz.${ext}`);

  return fetch(STT_GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
}

// Detecta transcripciones que no están en español (alucinaciones del modelo).
function isNotSpanish(text: string) {
  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0e00-\u0e7f]/.test(text)) {
    return true;
  }
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (!letters) return true;
  const latin = letters.replace(/[^\p{Script=Latin}]/gu, "");
  if (latin.length / letters.length < 0.9) return true;

  // Marcadores tipográficos de otros idiomas latinos (alemán, francés, etc.).
  if (/[äöüßøåæœçêîôûëïÿãõšžłđ]/i.test(text)) return true;

  // Al menos una palabra frecuente del español en textos de cierta longitud.
  const words = text.toLowerCase().match(/[\p{Script=Latin}']+/gu) ?? [];
  if (words.length >= 6) {
    const common =
      /^(el|la|los|las|un|una|de|del|y|o|que|en|con|por|para|se|su|sus|le|lo|al|no|si|sí|es|está|estaba|ha|han|hizo|hace|fue|muy|más|pero|cuando|porque|como|hoy|ayer|luego|después|antes|nada|todo|toda|bien|mal)$/;
    if (!words.some((w) => common.test(w))) return true;
  }
  return false;
}

export const transcribeAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ audioBase64: z.string().min(10), mimeType: z.string() }).parse(data),
  )
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("Falta la clave de IA. Activa Lovable AI en el proyecto.");

    const bytes = Uint8Array.from(atob(data.audioBase64), (c) => c.charCodeAt(0));
    if (bytes.byteLength < 4096) {
      throw new Error("La grabación fue demasiado corta o no se oyó nada. Inténtalo otra vez.");
    }
    const base = data.mimeType.split(";")[0] ?? "";
    const ext =
      base === "audio/mp4" || base === "video/mp4"
        ? "mp4"
        : base === "audio/mpeg"
          ? "mp3"
          : base === "audio/wav" || base === "audio/x-wav"
            ? "wav"
            : base === "audio/ogg"
              ? "ogg"
              : "webm";
    const mime = base || "audio/wav";

    let lastError = "";
    for (const model of STT_MODELS) {
      const res = await sttRequest(key, model, bytes, ext, mime);

      if (res.status === 429) throw new Error("Demasiadas peticiones de IA. Prueba en un minuto.");
      if (res.status === 402) throw new Error("Sin créditos de IA disponibles.");
      if (!res.ok) {
        lastError = `${res.status} ${(await res.text().catch(() => "")).slice(0, 160)}`;
        continue;
      }

      const json = (await res.json()) as { text?: string };
      const transcription = (json.text ?? "").trim();
      if (!transcription) continue;
      // Solo se acepta si el resultado está realmente en español.
      if (isNotSpanish(transcription)) continue;
      return { transcription };
    }

    if (lastError) {
      throw new Error(`No se pudo transcribir el audio (${lastError}).`);
    }
    throw new Error(
      "No se entendió la grabación en español. Habla más cerca del micrófono y vuelve a intentarlo.",
    );
  });

const normalize = (v: string) =>

  v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

export const processVoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        patientId: z.string().uuid(),
        transcription: z.string().min(3),
        patients: z
          .array(z.object({ id: z.string().uuid(), name: z.string() }))
          .optional()
          .default([]),
        coords: z
          .object({ latitude: z.number(), longitude: z.number() })
          .nullish(),
        schoolMode: z.boolean().optional().default(false),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: profile, error: profileError } = await context.supabase.from("profiles").select("role, relation").eq("id", context.userId).maybeSingle();
    if (profileError) throw new Error(profileError.message);
    const behaviorOnly = data.schoolMode || profile?.role === "THERAPIST";
    const names = data.patients.map((p) => p.name).filter(Boolean);
    const roster = names.length
      ? `\nPersonas registrables: ${names.join(", ")}. Si la frase menciona a una de ellas, añade el campo "person" con ese nombre exacto.`
      : "";

    const raw = await callGateway({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT + roster },
        { role: "user", content: data.transcription },
      ],
    });

    const cleaned = raw.replace(/```json|```/g, "").trim();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(cleaned) as Record<string, unknown>;
    } catch {
      throw new Error("La IA no devolvió un registro válido. Prueba a reformular.");
    }

    const arr = (key: string) =>
      (behaviorOnly && key !== "abc_events") || (key === "medication_logs" && !isParentProfile(profile?.role, profile?.relation)) ? [] : (Array.isArray(parsed[key]) ? (parsed[key] as Record<string, unknown>[]) : []).slice(0, 5);

    const supabase = context.supabase;
    const spoken = text(parsed["person"]);
    const haystack = normalize(`${spoken ?? ""} ${data.transcription}`);
    const matched =
      data.patients.find((p) => p.name && normalize(p.name) === normalize(spoken ?? "")) ??
      data.patients.find((p) => p.name && haystack.includes(normalize(p.name)));

    const patient_id = matched?.id ?? data.patientId;
    const patientName = matched?.name ?? null;
    const raw_audio_transcription = data.transcription;
    const created: string[] = [];
    const geo = data.coords
      ? { latitude: data.coords.latitude, longitude: data.coords.longitude }
      : {};

    const abc = arr("abc_events").map((e) => ({
      patient_id,
      ...geo,
      raw_audio_transcription,
      timestamp: timeToIso(e["timestamp"]),
      antecedent: text(e["antecedent"]),
      triggers: text(e["triggers"]),
      regulation: text(e["regulation"]),
      behavior: text(e["behavior"]) ?? "Conducta registrada",
      intensity: clamp(e["intensity"], 1, 5),
      consequence: text(e["consequence"]),
      inferred_function: (["ESCAPE", "TANGIBLE", "SENSORY", "ATTENTION"].includes(
        String(e["inferred_function"]),
      )
        ? String(e["inferred_function"])
        : "UNKNOWN") as "ESCAPE" | "TANGIBLE" | "SENSORY" | "ATTENTION" | "UNKNOWN",
      environment: (["HOME", "SCHOOL", "OTHER"].includes(String(e["environment"]))
        ? String(e["environment"])
        : "HOME") as "HOME" | "SCHOOL" | "OTHER",
    }));
    if (abc.length) {
      const { error } = await supabase.from("abc_events").insert(abc);
      if (error) throw new Error(error.message);
      created.push(`${abc.length} conducta(s)`);
    }

    const sph = (data.schoolMode ? [] : arr("sphincter_logs"))
      .filter((e) => ["URINE", "FECES"].includes(String(e["type"])))
      .map((e) => ({
        patient_id,
        ...geo,
        raw_audio_transcription,
        timestamp: timeToIso(e["timestamp"]),
        type: String(e["type"]) as "URINE" | "FECES",
        location: (["TOILET", "POTTY", "DIAPER", "ACCIDENT"].includes(String(e["location"]))
          ? String(e["location"])
          : "TOILET") as "TOILET" | "POTTY" | "DIAPER" | "ACCIDENT",
        initiative: (["INDEPENDENT", "PROMPTED", "ACCIDENT"].includes(String(e["initiative"]))
          ? String(e["initiative"])
          : "PROMPTED") as "INDEPENDENT" | "PROMPTED" | "ACCIDENT",
        bristol_scale: clamp(e["bristol_scale"], 1, 7),
      }));
    if (sph.length) {
      const { error } = await supabase.from("sphincter_logs").insert(sph);
      if (error) throw new Error(error.message);
      created.push(`${sph.length} esfínteres`);
    }

    const meals = (data.schoolMode ? [] : arr("meal_logs")).map((e) => ({
      patient_id,
      ...geo,
      raw_audio_transcription,
      timestamp: timeToIso(e["timestamp"]),
      meal_type: text(e["meal_type"]),
      food_description: text(e["food_description"]),
      amount_eaten_percentage: clamp(e["amount_eaten_percentage"], 0, 100),
      sensory_rejection: text(e["sensory_rejection"]),
    }));
    if (meals.length) {
      const { error } = await supabase.from("meal_logs").insert(meals);
      if (error) throw new Error(error.message);
      created.push(`${meals.length} comida(s)`);
    }

    const sleep = arr("sleep_logs").map((e) => ({
      patient_id,
      ...geo,
      raw_audio_transcription,
      sleep_start: timeToIso(e["sleep_start"]),
      sleep_end: e["sleep_end"] ? timeToIso(e["sleep_end"]) : null,
      awakenings: clamp(e["awakenings"], 0, 30) ?? 0,
      quality: clamp(e["quality"], 1, 5),

    }));
    if (sleep.length) {
      const { error } = await supabase.from("sleep_logs").insert(sleep);
      if (error) throw new Error(error.message);
      created.push(`${sleep.length} sueño`);
    }

    const meds = (data.schoolMode ? [] : arr("medication_logs")).map((e) => ({
      patient_id,
      ...geo,
      raw_audio_transcription,
      scheduled_time: e["scheduled_time"] ? timeToIso(e["scheduled_time"]) : null,
      administered_time: timeToIso(e["administered_time"] ?? e["scheduled_time"]),
      medication_name: text(e["medication_name"]) ?? "Medicación",
      dose: text(e["dose"]),
      side_effects: text(e["side_effects"]),
    }));
    if (meds.length) {
      const { error } = await supabase.from("medication_logs").insert(meds);
      if (error) throw new Error(error.message);
      created.push(`${meds.length} medicación`);
    }

    const period = arr("period_logs").map((e) => ({
      patient_id,
      ...geo,
      period_start: timeToIso(e["period_start"]),
      period_end: e["period_end"] ? timeToIso(e["period_end"]) : null,
      flow: (["LIGHT", "MEDIUM", "HEAVY"].includes(String(e["flow"]))
        ? String(e["flow"])
        : null) as string | null,
      pain: clamp(e["pain"], 1, 5),
      notes: text(e["notes"]) ?? raw_audio_transcription,
    }));
    if (period.length) {
      const { data: last } = await supabase
        .from("period_logs")
        .select("phase")
        .eq("patient_id", patient_id)
        .order("period_start", { ascending: false })
        .limit(1)
        .maybeSingle();
      const inCycle = last?.phase === "START" || last?.phase === "MIDDLE";
      const withPhase = period.map((p) => ({
        ...p,
        phase: inCycle ? (p.period_end ? "END" : "MIDDLE") : "START",
        period_end: null,
      }));
      const { error } = await supabase.from("period_logs").insert(withPhase);
      if (error) throw new Error(error.message);
      created.push(`${period.length} menstruación`);
    }



    return {
      summary: text(parsed["summary"]) ?? "Registro guardado",
      created,
      patientId: patient_id,
      patientName,
      transcription: data.transcription,
    };
  });
