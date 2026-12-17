import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { inset, papers, type Paper, type Flip } from "./calibration";
import { pt } from "./geometry";

const ink = rgb(0.075, 0.14, 0.18),
  teal = rgb(0.015, 0.42, 0.4),
  fine = rgb(0.29, 0.53, 0.56),
  black = rgb(0, 0, 0);

/** Generate actual-size vector proofs. All drawing coordinates below are
 * millimetres from the upper left, as seen through the front of the sheet. */
export async function sheet(paper: Paper, flip: Flip) {
  const [w, h] = papers[paper],
    cx = w / 2,
    cy = h / 2;
  const doc = await PDFDocument.create();
  doc.setTitle("Duplex calibration");
  doc.setAuthor("Offset Fixer");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const front = doc.addPage([w * pt, h * pt]),
    back = doc.addPage([w * pt, h * pt]);
  const point = (x: number, y: number) => ({ x: x * pt, y: (h - y) * pt });
  const mirror = (x: number, y: number) =>
    flip === "Long edge" ? point(w - x, y) : point(x, h - y);
  function line(
    x: number,
    y: number,
    X: number,
    Y: number,
    thickness = 0.16,
    color = fine,
  ) {
    front.drawLine({
      start: point(x, y),
      end: point(X, Y),
      thickness: thickness * pt,
      color,
    });
  }
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    strong = false,
    color = ink,
    align: "center" | "left" | "right" = "center",
    page = front,
  ) {
    const font = strong ? bold : regular;
    const width = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x:
        x * pt - (align === "left" ? 0 : align === "right" ? width : width / 2),
      y: (h - y) * pt,
      size,
      font,
      color,
    });
  }
  // Small registration targets also expose feed distortion near the corners.
  for (const x of [15, w - 15])
    for (const y of [15, h - 15]) {
      front.drawCircle({
        ...point(x, y),
        size: 2.5 * pt,
        borderColor: ink,
        borderWidth: 0.27 * pt,
      });
      line(x - 4, y, x + 4, y, 0.25, ink);
      line(x, y - 4, x, y + 4, 0.25, ink);
      back.drawCircle({ ...mirror(x, y), size: 1 * pt, color: black });
    }
  label("Duplex calibration", 25, 17.6, 23, true, ink, "left");
  label(paper + "   /   FRONT", w - 25, 17, 12, true, teal, "right");
  line(13, 23, w - 13, 23, 0.36, ink);
  label("Print at 100%   /   Double-sided   /   " + flip + " flip", cx, 29, 10);
  label("BACK", 35, h - 16, 12, true, ink, "center", back);
  // The rail pair is at pitch*i. Place the corresponding black bar one
  // reading to the negative side so that a positive error centers it.
  function gauge(vertical: boolean, far: boolean) {
    const center = vertical ? cy : cx;
    const axis = far ? (vertical ? w : h) - inset : inset;
    const pitch = (2 * center - (vertical ? 122 : 44)) / 24;
    const side = far ? -1 : 1;
    const xy = (u: number, v: number): [number, number] =>
      vertical ? [v, u] : [u, v];
    for (let i = -12; i <= 12; i++) {
      const value = i / 4,
        u = center + i * pitch;
      for (const delta of [-0.39, 0.39]) {
        line(
          ...xy(u + delta, axis - 5.5),
          ...xy(u + delta, axis + 5.5),
          0.19,
          teal,
        );
      }
      back.drawLine({
        start: mirror(...xy(u - value, axis - 3)),
        end: mirror(...xy(u - value, axis + 3)),
        color: black,
        thickness: 0.32 * pt,
      });
      const n = value > 0 ? "+" + value : String(value);
      if (vertical) label(n, axis - side * 12, u + 1, 8.5, i % 4 === 0);
      else
        label(
          n,
          u,
          axis + side * (Math.abs(i % 2) * 4 + 9) + 1,
          8.5,
          i % 4 === 0,
        );
    }
    if (vertical)
      label(
        far ? "RIGHT  Y" : "LEFT  Y",
        axis - side * 5,
        57.7,
        10,
        true,
        teal,
      );
    else
      label(
        far ? "BOTTOM  X" : "TOP  X",
        cx,
        axis + side * 19 + 1,
        10,
        true,
        teal,
      );
  }
  for (const vertical of [false, true])
    for (const far of [false, true]) gauge(vertical, far);
  label("Hold to light", cx, cy - 60, 19, true);
  label(
    "Read the label where each black bar fits between the lines.",
    cx,
    cy - 53,
    10,
  );
  // Concentric rings and a ruled cross let users detect a coarse shift
  // before trusting the four fine gauges (which repeat past their range).
  for (const radius of [10, 20, 30, 40]) {
    front.drawCircle({
      ...point(cx, cy),
      size: radius * pt,
      borderWidth: (radius === 40 ? 0.35 : 0.14) * pt,
      borderColor: radius === 40 ? teal : fine,
    });
  }
  for (let i = 0; i < 120; i++) {
    const a = (i * Math.PI) / 60,
      x = Math.cos(a),
      y = Math.sin(a);
    const r = i % 5 === 0 ? 36.8 : 38.7;
    line(cx + x * r, cy + y * r, cx + x * 40, cy + y * 40, 0.18, teal);
  }
  for (const s of [-1, 1]) {
    line(cx + 3 * s, cy, cx + 45 * s, cy, 0.23, ink);
    line(cx, cy + 3 * s, cx, cy + 45 * s, 0.23, ink);
  }
  for (let i = -35; i <= 35; i++) {
    if (Math.abs(i) < 4) continue;
    const t = i % 5 === 0 ? 2 : 1;
    line(cx + i, cy - t, cx + i, cy + t, 0.15, ink);
    line(cx - t, cy + i, cx + t, cy + i, 0.15, ink);
    if (i % 10 === 0) label(String(Math.abs(i)), cx + i + 2.4, cy + 5, 7);
  }
  for (let i = -3; i <= 3; i++) {
    line(cx + i, cy - 3, cx + i, cy + 3, 0.12, teal);
    line(cx - 3, cy + i, cx + 3, cy + i, 0.12, teal);
  }
  back.drawCircle({ ...mirror(cx, cy), size: 0.6 * pt, color: black });
  label(
    "Use the gauges only if the dot is inside the center square.",
    cx,
    cy + 54,
    10,
  );
  label("Range   ±3 mm     /     Step   0.25 mm", cx, cy + 62, 10, true, teal);
  const y = h - 21;
  line(cx - 50, y, cx + 50, y, 0.22, ink);
  for (let i = 0; i <= 100; i++) {
    const x = cx + i - 50;
    line(x, y, x, y + (i % 10 === 0 ? 4 : i % 5 === 0 ? 2.6 : 1.4), 0.17, ink);
  }
  label("100 mm", cx, y + 9, 9, true);
  return doc.save();
}
