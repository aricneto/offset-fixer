import type { PDFDocumentProxy } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export interface Source {
  name: string;
  sample: boolean;
  bytes: Uint8Array;
  pdf: PDFDocumentProxy;
  dispose: () => void;
}

/** PDF.js transfers its buffer to the worker. Retain the source for repeated
 * exports so adjustments never accumulate and reset is lossless. */
export async function read(
  bytes: Uint8Array,
  name: string,
  sample = false,
): Promise<Source> {
  // Keep the document renderer out of the initial choice screen.
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc = worker;
  const assets = new URL("./pdfjs/", document.baseURI).href;
  const task = getDocument({
    data: bytes.slice(),
    cMapUrl: assets + "cmaps/",
    standardFontDataUrl: assets + "standard_fonts/",
    iccUrl: assets + "iccs/",
    wasmUrl: assets + "wasm/",
  });
  const dispose = () => {
    void task.destroy();
  };
  try {
    const pdf = await task.promise;
    if (!pdf.numPages) throw Error();
    return { name, sample, bytes, pdf, dispose };
  } catch (error) {
    dispose();
    if (error instanceof Error && error.name === "PasswordException")
      throw Error("This PDF is locked. Open an unlocked copy.");
    throw Error("Could not read this file. Try another PDF.");
  }
}

/** Keep the object URL alive while the browser starts the download. */
export function download(bytes: Uint8Array<ArrayBuffer>, name: string) {
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/pdf" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
