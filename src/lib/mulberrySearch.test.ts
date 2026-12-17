import { describe, expect, it } from "vitest";
import { bestSymbol, buildMulberryIndex, mulberryUrl, searchSymbols } from "./mulberrySearch";

const index = buildMulberryIndex([
  [1, "agua", "beber|sed", "a1"],
  [2, "botella de agua", "cantimplora", "a2"],
  [3, "váter", "baño|aseo|wc", "a3"],
  [4, "lavarse las manos", "lavar manos|jabón", "a4"],
  [5, "cepillo de dientes", "cepillarse", "a5"],
  [6, "triste (hombre)", "tristeza|pena", "a6"],
  [7, "aguacate", "fruta", "a7"],
]);

describe("búsqueda de pictogramas en español", () => {
  it("pone primero el nombre exacto e ignora tildes y mayúsculas", () => {
    expect(searchSymbols(index, "AGUA").map((s) => s.id)).toEqual([1, 2, 7]);
    expect(searchSymbols(index, "vater")[0]?.id).toBe(3);
  });

  it("encuentra por sinónimos", () => {
    expect(searchSymbols(index, "baño")[0]?.id).toBe(3);
    expect(searchSymbols(index, "pena")[0]?.id).toBe(6);
  });

  it("entiende varias palabras y plurales", () => {
    expect(searchSymbols(index, "lavarse las manos")[0]?.id).toBe(4);
    expect(searchSymbols(index, "mano")[0]?.id).toBe(4);
  });

  it("no devuelve nada si no hay parecido", () => {
    expect(searchSymbols(index, "xilófono")).toEqual([]);
    expect(searchSymbols(index, "  ")).toEqual([]);
  });

  it("elige un símbolo para una frase y null si nada encaja", () => {
    expect(bestSymbol(index, "Coger el cepillo")).toBe(5);
    expect(bestSymbol(index, "Estoy triste.")).toBe(6);
    expect(bestSymbol(index, "Hoy es miércoles")).toBeNull();
  });

  it("construye la dirección de la imagen", () => {
    expect(mulberryUrl({ id: 3, asset: "a3" })).toBe("/__l5e/assets-v1/a3/3.svg");
  });
});

describe("búsqueda con traducción al inglés", () => {
  const en = buildMulberryIndex([
    [1, "agua", "beber", "a1", "water|drink"],
    [2, "clase de natación", "nadar", "a2", "swimming class|class school"],
    [3, "grúa de piscina", "", "a3", "pool hoist|clinic"],
    [4, "gorro de baño", "", "a4", "swimming cap|clothes swimwear"],
    [5, "triste", "", "a5", "sad|feelings"],
  ]);

  it("añade símbolos que solo coinciden por su nombre en inglés", () => {
    expect(searchSymbols(en, "alberca", 60)).toEqual([]);
    expect(searchSymbols(en, "alberca", 60, ["swimming pool"]).map((s) => s.id).sort()).toEqual([2, 3, 4]);
  });

  it("mantiene primero los resultados en español y no los repite", () => {
    expect(searchSymbols(en, "agua", 60, ["water", "swimming"]).map((s) => s.id)).toEqual([1, 4, 2]);
  });

  it("no añade nada si la traducción no coincide", () => {
    expect(searchSymbols(en, "agua", 60, ["elephant"]).map((s) => s.id)).toEqual([1]);
  });
});

describe("frases de varios pasos", () => {
  it("ofrece símbolos aunque solo coincida una palabra de la frase", () => {
    expect(searchSymbols(index, "coger el cepillo").map((s) => s.id)).toEqual([5]);
    expect(searchSymbols(index, "lavarse las manos")[0]?.id).toBe(4);
  });
});
