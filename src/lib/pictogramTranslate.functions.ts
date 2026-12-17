import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Out = z.object({ terms: z.array(z.string()) });

/** Traduce al inglés lo buscado en español para encontrarlo también por el nombre original de Mulberry. */
export const translatePictogramTerm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ term: z.string().trim().min(2).max(80) }).parse(d))
  .handler(async ({ data }) => {
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions:
          'El usuario busca un pictograma en un catálogo de símbolos con nombres en inglés. Traduce lo que escribe en español al inglés. Devuelve en "terms" entre 1 y 4 opciones en inglés, la más literal primero: palabras sueltas o expresiones de dos palabras como máximo, en minúsculas, sustantivos en singular y verbos sin "to". Incluye sinónimos habituales (por ejemplo "váter" -> "toilet", "wc", "bathroom"). No añadas explicaciones.',
        input: data.term,
        text: {
          format: {
            type: "json_schema",
            name: "traduccion",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["terms"],
              properties: { terms: { type: "array", items: { type: "string" } } },
            },
          },
        },
      });
      let raw = "";
      for (const item of res.output ?? []) {
        if (item.type !== "message") continue;
        for (const c of item.content) if (c.type === "output_text") raw += c.text;
      }
      const terms = Out.parse(JSON.parse(raw)).terms.map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 4);
      return { ok: true as const, terms };
    } catch (e) {
      if (e instanceof GatewayError) console.error("translatePictogramTerm", e.code, e.httpStatus);
      else console.error("translatePictogramTerm", e);
      return { ok: false as const, terms: [] as string[] };
    }
  });
