import { round, type Offset } from "./geometry";

/** Physical dimensions shared by the gauges and the slant calculation. */
export const papers = {
  A4: [210, 297],
  Letter: [215.9, 279.4],
  A3: [297, 420],
} as const;
export type Paper = keyof typeof papers;
export type Flip = "Long edge" | "Short edge";
export type Readings = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};
export const inset = 38;

/** Opposite gauges cancel translation. Fit one rigid rotation to both
 * differences, weighting the longer baseline more heavily.
 * Front-view error = R p + d. To pre-compensate on the back use the
 * reflected inverse, F R^-1 F for rotation and -F R^-1 d for translation.
 */
export function solve(
  readings: Readings,
  paper: Paper,
  flip: Flip,
  slant: boolean,
): Offset {
  const [width, height] = papers[paper];
  const w = width - 2 * inset,
    h = height - 2 * inset;
  const { top, bottom, left, right } = readings;
  const x = (top + bottom) / 2,
    y = (left + right) / 2;
  const sine = slant
    ? ((top - bottom) * h + (right - left) * w) / (w * w + h * h)
    : 0;
  const cosine = Math.sqrt(1 - sine * sine);
  const sign = flip === "Long edge" ? 1 : -1;
  return {
    x: round(sign * (cosine * x + sine * y)),
    y: round(sign * (sine * x - cosine * y)),
    angle: round((Math.asin(sine) * 180) / Math.PI),
  };
}
