import { describe, expect, it } from "vitest";
import { timerCells, timerAngles, TIMER_PRESET_SECONDS } from "./timerCells";

describe("temporizador de casillas", () => {
  it("marca en rojo las tres casillas de los últimos 15 segundos", () => {
    expect(timerCells(60, 60).filter((cell) => cell.warning).map((cell) => cell.number)).toEqual([10, 11, 12]);
    expect(timerCells(300, 15).filter((cell) => cell.warning && !cell.crossed)).toHaveLength(3);
    expect(timerCells(300, 10).filter((cell) => cell.warning && !cell.crossed)).toHaveLength(2);
  });
  it("reserva en el círculo exactamente el segmento final de 15 segundos", () => {
    expect(timerAngles(60, 60)).toEqual({ remainingAngle: 360, warningAngle: 90 });
    expect(timerAngles(60, 20)).toEqual({ remainingAngle: 120, warningAngle: 90 });
    expect(timerAngles(60, 10)).toEqual({ remainingAngle: 60, warningAngle: 60 });
    expect(timerAngles(60, 0)).toEqual({ remainingAngle: 0, warningAngle: 0 });
  });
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