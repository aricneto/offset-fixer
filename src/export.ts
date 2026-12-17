import {
  PDFDocument,
  PDFArray,
  PDFName,
  PDFNumber,
  PDFRef,
  PDFDict,
  pushGraphicsState,
  popGraphicsState,
  concatTransformationMatrix,
  rectangle,
  clip,
  endPath,
} from "pdf-lib";
import { matrix, selected, type Offset, type Scope } from "./geometry";

/** Incremental saves can reuse an object number at a higher generation.
 * pdf-lib retains the obsolete objects too, but a new cross-reference table
 * can have only one entry for each number. Honor the active trailer root. */
function discardOldGenerations(doc: PDFDocument) {
  const ctx = doc.context;
  const current = new Map<number, PDFRef>();
  for (const [ref] of ctx.enumerateIndirectObjects()) {
    const prior = current.get(ref.objectNumber);
    if (!prior) {
      current.set(ref.objectNumber, ref);
      continue;
    }
    const replace =
      ref === ctx.trailerInfo.Root ||
      (prior !== ctx.trailerInfo.Root &&
        ref.generationNumber > prior.generationNumber);
    ctx.delete(replace ? prior : ref);
    if (replace) current.set(ref.objectNumber, ref);
  }
}

/** Annotations have separate appearance streams. Avoid an incorrect print if
 * a stamp or field would stay behind when the page artwork moves. */
function checkAnnotations(items?: PDFArray) {
  for (let i = 0; items && i < items.size(); i++) {
    const item = items.lookup(i, PDFDict);
    if (item.get(PDFName.of("Subtype")) === PDFName.of("Link")) continue;
    if ((item.lookupMaybe(PDFName.of("F"), PDFNumber)?.asNumber() ?? 0) & 4)
      throw new Error(
        "This PDF has printable annotations. Save a flattened copy and open it here.",
      );
  }
}

/** Wrap each selected page's original streams without rasterizing text or
 * changing paper boxes. Clone the array because several pages can share it.
 */
export async function correct(bytes: Uint8Array, offset: Offset, scope: Scope) {
  if (!offset.x && !offset.y && !offset.angle) return bytes.slice();
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  discardOldGenerations(doc);
  const ctx = doc.context;
  doc.getPages().forEach((page, index) => {
    if (!selected(scope, index + 1)) return;
    checkAnnotations(page.node.Annots());
    const contents = page.node.get(PDFName.Contents);
    if (!contents) return;
    const crop = page.getCropBox(),
      media = page.getMediaBox();
    const x = Math.max(crop.x, media.x),
      y = Math.max(crop.y, media.y);
    const w = Math.min(crop.x + crop.width, media.x + media.width) - x;
    const h = Math.min(crop.y + crop.height, media.y + media.height) - y;
    const unit =
      page.node.lookupMaybe(PDFName.of("UserUnit"), PDFNumber)?.asNumber() ?? 1;
    const transform = matrix(
      offset,
      x + w / 2,
      y + h / 2,
      page.getRotation().angle,
      unit,
    );
    // Clip in source coordinates to keep hidden bleed outside the proof.
    const start = ctx.register(
      ctx.contentStream([
        pushGraphicsState(),
        concatTransformationMatrix(...transform),
        rectangle(x, y, w, h),
        clip(),
        endPath(),
      ]),
    );
    const end = ctx.register(ctx.contentStream([popGraphicsState()]));
    const original = ctx.lookup(contents);
    const streams =
      original instanceof PDFArray ? original.asArray() : [contents];
    page.node.set(PDFName.Contents, ctx.obj([start, ...streams, end]));
  });
  return doc.save({ updateFieldAppearances: false });
}
