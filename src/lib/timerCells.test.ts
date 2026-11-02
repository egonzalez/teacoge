import { describe, expect, it } from "vitest";
import { timerCells } from "./timerCells";

describe("temporizador de casillas", () => {
  it("crea una casilla por minuto establecido", () => {
    expect(timerCells(300, 300)).toHaveLength(5);
    expect(timerCells(300, 300).filter((cell) => cell.crossed)).toHaveLength(0);
  });
  it("tacha casillas cuando transcurre cada minuto", () => {
    expect(timerCells(300, 241).filter((cell) => cell.crossed)).toHaveLength(0);
    expect(timerCells(300, 240).filter((cell) => cell.crossed)).toHaveLength(1);
    expect(timerCells(300, 180).filter((cell) => cell.crossed)).toHaveLength(2);
  });
  it("al acabar tacha todas y al reiniciar ninguna", () => {
    expect(timerCells(300, 0).every((cell) => cell.crossed)).toBe(true);
    expect(timerCells(300, 300).some((cell) => cell.crossed)).toBe(false);
  });
});