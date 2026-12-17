# Offset Fixer

A browser workspace for compensating for printer drift. Choose **Open PDF**, drop a file anywhere, or start with **Calibrate printer**. Files stay in memory on your device. Closing the document clears the adjustments. Dropping a replacement keeps them.

## Adjust a document

- Choose all, even or odd pages. Page 1 is the first page of the file, regardless of printed labels.
- Drag the page or enter measurements. Positive values move right, down or clockwise. Rotation happens around the displayed crop center before translation. Use the fields for values beyond the sliders, up to ±100 mm and ±180°. Double-click a slider to zero that axis.
- **Light table** mirrors the paired page for the chosen flip edge. It pairs 1 with 2, 3 with 4, and so on. Different paper sizes cannot be compared. **Show original** temporarily hides the correction in the preview.
- **Export adjusted PDF** creates a copy with the same paper boxes. The original remains untouched. Anything moved off the sheet is clipped. Print at actual size.

## Calibrate a duplex printer

1. Select the same paper and flip edge you will use for the job. Print the two-page test PDF on one sheet at 100%, with scaling, borderless enlargement and binding offsets off. Check the 100 mm rule.
2. Hold the front toward you against a light. If the dot is outside the center square or a gauge has no clear match, the fine readings may be out of range. Use manual adjustments in that case.
3. On each edge, enter the signed label whose two lines most closely center the black bar. The resolution is 0.25 mm. Opposite readings estimate the average shift and, optionally, slant. Do not reverse the signs yourself.
4. **Apply calibration** targets even pages for a duplex document. A one-page file is treated as a separate back. Drop the job into the workspace to reuse the correction. Select **Test current offsets** for a verification print. Look for the zero marks on the corrected sheet.

Use consistent tray, paper orientation and printer settings. This compensates repeatable rigid misalignment. Feed variation, stretching and paper distortion can remain.

## Reuse a calibration

When **Calibration ready** appears, choose **Open your PDF** or drop the file anywhere. Switch between all, even and odd pages as needed. **Save calibration** stores a named snapshot of the current offsets, rotation, page selection, paper and flip edge. You can also save manual adjustments.

Use **Saved calibrations** in the header to apply a snapshot to an open PDF or start with a test sheet. The bookmark icon opens the same list on small screens. Deleting a saved calibration leaves current adjustments intact.

Settings live in this browser's local storage for this site. They do not transfer between localhost and GitHub Pages. Clearing site data removes them. PDF files and their filenames are never saved with a calibration.

## Local development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Run `npx playwright install chromium` once or point `CHROMIUM_PATH` at a compatible Chromium executable. Run `npm run check` for geometry and export tests, type checking, a production build and browser tests served under `/offset-fixer/`. The prebuild and predev scripts stage PDF.js codecs, fonts, and CMaps for same-origin loading.

## GitHub Pages

[Offset Fixer on GitHub Pages](https://aricneto.github.io/offset-fixer/) publishes automatically after a push to `main` passes the build and tests. To redeploy manually, use **Actions → Publish Offset Fixer → Run workflow**.

For a new repository, select **Settings → Pages → GitHub Actions**. The static site is the contents of `dist/`. Keep its file structure intact, including the worker and `pdfjs/`. Serve it over HTTP or HTTPS.

## Print limitations

Use unlocked print-ready PDFs. Flatten printable annotations and form fields before editing. The export transforms page content streams, preserving vector graphics and text. Interactive link regions and bookmarks are outside those streams and retain their original coordinates. Rewriting a digitally signed document invalidates its signature, so work with an unsigned print copy. Maximum file size depends on available browser memory.
