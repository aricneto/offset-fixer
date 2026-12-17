/** Stage PDF.js fonts and codecs under the same relative URL in dev and Pages. */
import { cpSync } from "node:fs";
for (const dir of ["cmaps", "standard_fonts", "iccs", "wasm"]) {
  cpSync("node_modules/pdfjs-dist/" + dir, "public/pdfjs/" + dir, {
    recursive: true,
  });
}
