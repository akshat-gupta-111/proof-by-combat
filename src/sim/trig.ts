const TAU = 2 * Math.PI;
/**
 * Math.cos may differ in the last digit between browsers, which is enough to pull two linked
 * computers apart. Plain arithmetic is exact everywhere, so the sim uses this instead.
 */
export function cos(x: number): number {
  x -= TAU * Math.round(x / TAU);
  const q = x * x; let term = 1, sum = 1;
  for (let i = 2; i <= 30; i += 2) { term *= -q / (i * (i - 1)); sum += term; }
  return sum;
}
export const sin = (x: number): number => cos(x - Math.PI / 2);
export const sq = (x: number): number => x * x;
