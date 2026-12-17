/** Corrections use the displayed page axes, in mm and clockwise degrees. */
export type Offset = { x: number; y: number; angle: number };
export type Scope = "All" | "Even" | "Odd";
export const zero: Offset = { x: 0, y: 0, angle: 0 };
export const pt = 72 / 25.4;
export const round = (n: number) => Math.round(n * 100) / 100;

/** Page numbers include the cover and start at one, just like a print dialog. */
export function selected(scope: Scope, page: number) {
  return scope === "All" || page % 2 === (scope === "Odd" ? 1 : 0);
}

/** Convert the visible correction into a PDF transform about the crop center.
 * Undo the viewer's quarter-turn before translating in bottom-left PDF space.
 */
export function matrix(
  { x, y, angle }: Offset,
  cx: number,
  cy: number,
  rotation: number,
  unit: number,
) {
  const quarter = (rotation * Math.PI) / 180;
  const dx = ((x * Math.cos(quarter) + y * Math.sin(quarter)) * pt) / unit;
  const dy = ((x * Math.sin(quarter) - y * Math.cos(quarter)) * pt) / unit;
  const a = Math.cos((angle * Math.PI) / 180),
    b = -Math.sin((angle * Math.PI) / 180);
  return [
    a,
    b,
    -b,
    a,
    dx + cx * (1 - a) + cy * b,
    dy + cy * (1 - a) - cx * b,
  ] as const;
}
