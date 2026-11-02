export const TIMER_PRESET_SECONDS = [30, 60, 120, 300, 600] as const;

export function timerCells(totalSeconds: number, remainingSeconds: number) {
  const count = Math.max(1, Math.ceil(totalSeconds / 5));
  const elapsed = Math.max(0, totalSeconds - remainingSeconds);
  return Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    crossed: elapsed >= Math.min((index + 1) * 5, totalSeconds),
  }));
}