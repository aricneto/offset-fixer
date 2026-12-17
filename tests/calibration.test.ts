/** Simulate physical feed errors in front-view coordinates. */
import { expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { papers, solve, inset } from "../src/calibration";
import { sheet } from "../src/sheet";
import { pt } from "../src/geometry";

for (const paper of ["A4", "Letter", "A3"] as const) {
  const [w, h] = papers[paper];
  it("prints a duplex pair at " + paper + " size", async () => {
    const doc = await PDFDocument.load(await sheet(paper, "Long edge"));
    expect(doc.getPageCount()).toBe(2);
    for (const page of doc.getPages()) {
      expect(page.getWidth()).toBeCloseTo(w * pt);
      expect(page.getHeight()).toBeCloseTo(h * pt);
    }
  });
  for (const flip of ["Long edge", "Short edge"] as const) {
    it("cancels translation and slant on " + paper + " with " + flip, () => {
      const a = -0.008,
        c = Math.cos(a),
        s = Math.sin(a);
      const x = 1.3,
        y = -0.9;
      const result = solve(
        {
          top: x + (h / 2 - inset) * s,
          bottom: x - (h / 2 - inset) * s,
          left: y - (w / 2 - inset) * s,
          right: y + (w / 2 - inset) * s,
        },
        paper,
        flip,
        true,
      );
      const sign = flip === "Long edge" ? -1 : 1;
      expect(result.angle).toBeCloseTo((a * 180) / Math.PI, 2);
      expect(x + sign * (c * result.x + s * result.y)).toBeCloseTo(0, 1);
      expect(y + sign * (s * result.x - c * result.y)).toBeCloseTo(0, 1);
    });
  }
}
it("can average the readings without correcting tilt", () => {
  expect(
    solve({ top: 2, bottom: 1, left: -2, right: 0 }, "A4", "Long edge", false),
  ).toEqual({ x: 1.5, y: 1, angle: 0 });
});
