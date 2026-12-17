import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Out = z.object({ title: z.string(), steps: z.array(z.object({ text: z.string(), search: z.string() })) });

/** Convierte una descripción dictada en una secuencia o historia social con pasos cortos. */
export const draftSupportFromVoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind: z.enum(["SEQUENCE", "STORY"]), transcription: z.string().trim().min(3).max(2000) }).parse(d))
  .handler(async ({ data }) => {
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    const what = data.kind === "SEQUENCE"
      ? "una secuencia de pasos (rutina) para una persona con TEA: entre 2 y 10 pasos, cada uno una acción breve en infinitivo"
      : "una historia social para una persona con TEA: entre 3 y 10 frases cortas en primera persona, literales y tranquilizadoras";
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: `Convierte lo que dicta la familia en ${what}. Escribe en español de España, lenguaje sencillo. Para cada paso da "search": una o dos palabras clave en español para buscar un pictograma en el catálogo (un sustantivo o un verbo en infinitivo). "title": título breve.`,
        input: data.transcription,
        text: {
          format: {
            type: "json_schema",
            name: "apoyo_visual",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["title", "steps"],
              properties: {
                title: { type: "string" },
                steps: { type: "array", items: { type: "object", additionalProperties: false, required: ["text", "search"], properties: { text: { type: "string" }, search: { type: "string" } } } },
              },
            },
          },
        },
      });
      let raw = "";
      for (const item of res.output ?? []) {
        if (item.type !== "message") continue;
        for (const c of item.content) if (c.type === "output_text") raw += c.text;
      }
      const parsed = Out.parse(JSON.parse(raw));
      return { ok: true as const, title: parsed.title.slice(0, 80), steps: parsed.steps.slice(0, 12) };
    } catch (e) {
      if (e instanceof GatewayError) console.error("draftSupportFromVoice", e.code, e.httpStatus);
      else console.error("draftSupportFromVoice", e);
      return { ok: false as const, error: "No se pudo crear con la voz. Inténtalo de nuevo." };
    }
  });
