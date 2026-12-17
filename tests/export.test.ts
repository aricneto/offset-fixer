/** Read back real PDF drawing instructions with an independent renderer. */
import { it, expect } from "vitest";
import { PDFDocument, PDFName, PDFRef, degrees } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { correct } from "../src/export";
import { pt, zero } from "../src/geometry";

it("writes a single xref entry after an incremental catalog replacement", async () => {
  const doc = await PDFDocument.create();
  doc.addPage().drawText("Proof");
  const root = doc.context.trailerInfo.Root as PDFRef;
  const pages = doc.catalog.get(PDFName.of("Pages"));
  const original = Buffer.from(await doc.save({ useObjectStreams: false }));
  const previous = original.toString("latin1").match(/startxref\s+(\d+)/)![1];
  const replacement =
    root.objectNumber +
    " 1 obj\n<< /Type /Catalog /Pages " +
    pages +
    " /PageMode /UseOutlines >>\nendobj\n";
  const trailer =
    "xref\n" +
    root.objectNumber +
    " 1\n" +
    String(original.length).padStart(10, "0") +
    " 00001 n \ntrailer\n<< /Size " +
    (doc.context.largestObjectNumber + 1) +
    " /Root " +
    root.objectNumber +
    " 1 R /Prev " +
    previous +
    " >>\nstartxref\n" +
    (original.length + replacement.length) +
    "\n%%EOF";
  const file = Buffer.concat([original, Buffer.from(replacement + trailer)]);
  const result = await correct(file, { ...zero, x: 1 }, "All");
  const saved = await PDFDocument.load(result);
  expect(saved.catalog.get(PDFName.of("PageMode"))?.toString()).toBe(
    "/UseOutlines",
  );
  expect(saved.context.lookup(root)).toBeUndefined();
  expect(saved.getPageCount()).toBe(1);
});

async function fixture() {
  const doc = await PDFDocument.create();
  for (const rotation of [0, 90, 180, 270]) {
    const page = doc.addPage([400, 500]);
    page.setCropBox(40, 50, 300, 350);
    page.setRotation(degrees(rotation));
    page.node.set(PDFName.of("UserUnit"), doc.context.obj(2));
    page.drawText("Proof", { x: 140, y: 120, size: 10 });
  }
  return doc.save();
}

/** Return the baseline origin in visible top-left coordinates. */
async function positions(data: Uint8Array) {
  const task = getDocument({ data: data.slice(), useSystemFonts: true });
  const pdf = await task.promise;
  const result = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const view = page.getViewport({ scale: 1 });
    const [item] = (await page.getTextContent()).items;
    if (!("str" in item)) throw Error("Missing text");
    expect(item.str).toBe("Proof");
    const [x, y] = view.convertToViewportPoint(
      item.transform[4],
      item.transform[5],
    );
    result.push({ x, y, width: view.width, height: view.height });
  }
  await task.destroy();
  return result;
}
for (const scope of ["All", "Odd", "Even"] as const) {
  it(
    "rotates around the visible center then translates " + scope + " pages",
    async () => {
      const bytes = await fixture(),
        before = await positions(bytes);
      const after = await positions(
        await correct(bytes, { x: 3, y: -4, angle: 1.2 }, scope),
      );
      expect(after).toHaveLength(4);
      before.forEach(({ x, y, width, height }, i) => {
        if (
          (scope === "Even" && i % 2 === 0) ||
          (scope === "Odd" && i % 2 === 1)
        ) {
          expect(after[i]).toEqual(before[i]);
          return;
        }
        const r = (1.2 * Math.PI) / 180,
          c = Math.cos(r),
          s = Math.sin(r);
        expect(after[i].width).toBe(width);
        expect(after[i].height).toBe(height);
        expect(after[i].x).toBeCloseTo(
          width / 2 + (x - width / 2) * c - (y - height / 2) * s + 3 * pt,
          4,
        );
        expect(after[i].y).toBeCloseTo(
          height / 2 + (x - width / 2) * s + (y - height / 2) * c - 4 * pt,
          4,
        );
      });
    },
  );
}
it("leaves an unadjusted file byte-for-byte intact", async () => {
  const bytes = await fixture();
  expect(await correct(bytes, zero, "All")).toEqual(bytes);
});
