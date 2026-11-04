import { describe, expect, it } from "vitest";
import { patientKinds } from "./logs";
describe("categorías por perfil", () => {
  it("Terapeuta solo ve Conducta", () => {
    expect(patientKinds({ sex: "FEMALE" }, { isTherapist: true })).toEqual(["ABC"]);
  });
  it("respeta Qué se registra y no recupera Descanso ni Comida desmarcados", () => {
    expect(patientKinds({ sex: "FEMALE", enabled_kinds: ["ABC", "ILLNESS"] })).toEqual(["ABC", "ILLNESS"]);
  });
  it("oculta Menstruación para Hombre aunque esté guardada", () => {
    expect(patientKinds({ sex: "MALE", enabled_kinds: ["ABC", "PERIOD"] })).toEqual(["ABC"]);
  });
  it("oculta Menstruación si no se indica Mujer", () => {
    expect(patientKinds({ sex: null, enabled_kinds: ["PERIOD"] })).toEqual([]);
  });
  it("muestra Menstruación para Mujer cuando está elegida", () => {
    expect(patientKinds({ sex: "FEMALE", enabled_kinds: ["PERIOD"] })).toEqual(["PERIOD"]);
  });
  it("respeta una selección vacía", () => {
    expect(patientKinds({ sex: "FEMALE", enabled_kinds: [] })).toEqual([]);
  });
  it("usa las fichas predeterminadas si no existe selección guardada", () => {
    expect(patientKinds({ sex: "MALE", enabled_kinds: null })).toEqual(["ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION", "ILLNESS"]);
  });
  it("conserva Salud para Familia sin recuperar otras fichas desmarcadas", () => {
    expect(patientKinds({ sex: "MALE", enabled_kinds: ["ABC"] }, { isFamily: true })).toEqual(["ABC", "HEALTH"]);
  });
  it("Terapeuta sigue limitado a Conducta incluso con otras fichas y Salud", () => {
    expect(patientKinds({ sex: "FEMALE", enabled_kinds: ["PERIOD", "ILLNESS"] }, { isFamily: true, isTherapist: true })).toEqual(["ABC"]);
  });
});