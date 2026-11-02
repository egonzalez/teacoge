import { describe, expect, it } from "vitest";
import { timerCells, TIMER_PRESET_SECONDS } from "./timerCells";

describe("temporizador de casillas", () => {
  it("incluye 30 segundos en los tiempos rápidos", () => {
    expect(TIMER_PRESET_SECONDS).toContain(30);
    expect(timerCells(30, 30)).toHaveLength(6);
  });
  it("elimina el tiempo rápido de 15 minutos", () => {
    expect(TIMER_PRESET_SECONDS).not.toContain(900);
  });
  it("elimina el tiempo rápido de 30 minutos", () => {
    expect(TIMER_PRESET_SECONDS).not.toContain(1800);
  });
  it("crea una casilla por cada 5 segundos establecidos", () => {
    expect(timerCells(60, 60)).toHaveLength(12);
    expect(timerCells(300, 300)).toHaveLength(60);
    expect(timerCells(300, 300).filter((cell) => cell.crossed)).toHaveLength(0);
  });
  it("tacha casillas cuando transcurre cada intervalo de 5 segundos", () => {
    expect(timerCells(300, 296).filter((cell) => cell.crossed)).toHaveLength(0);
    expect(timerCells(300, 295).filter((cell) => cell.crossed)).toHaveLength(1);
    expect(timerCells(300, 290).filter((cell) => cell.crossed)).toHaveLength(2);
  });
  it("al acabar tacha todas y al reiniciar ninguna", () => {
    expect(timerCells(300, 0).every((cell) => cell.crossed)).toBe(true);
    expect(timerCells(300, 300).some((cell) => cell.crossed)).toBe(false);
  });
});