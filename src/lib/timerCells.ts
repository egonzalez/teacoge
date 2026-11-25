export const TIMER_PRESET_SECONDS = [30, 60, 120, 300, 600] as const;

export function timerAngles(totalSeconds: number, remainingSeconds: number) {
  const left = Math.max(0, Math.min(totalSeconds, remainingSeconds));
  return {
    remainingAngle: totalSeconds > 0 ? left / totalSeconds * 360 : 0,
    warningAngle: totalSeconds > 0 ? Math.min(15, left) / totalSeconds * 360 : 0,
  };
}

export function timerCells(totalSeconds: number, remainingSeconds: number) {
  const count = Math.max(1, Math.ceil(totalSeconds / 5));
  const elapsed = Math.max(0, totalSeconds - remainingSeconds);
  return Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    crossed: elapsed >= Math.min((index + 1) * 5, totalSeconds),
    warning: index * 5 >= Math.max(0, totalSeconds - 15),
  }));
}