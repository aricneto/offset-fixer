/** Exercise the bundled worker, native file events, print dialog and downloads. */
import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { pt } from "../src/geometry";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function drop(page: Page, bytes: Uint8Array, name = "cards.pdf") {
  await page.evaluate(
    ({ bytes, name }) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(
        new File([new Uint8Array(bytes)], name, { type: "application/pdf" }),
      );
      window.dispatchEvent(new DragEvent("drop", { dataTransfer }));
    },
    { bytes: Array.from(bytes), name },
  );
}
async function job(pages: number) {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pages; i++) pdf.addPage([300, 420]).drawText("Card " + i);
  return pdf.save();
}
async function download(page: Page, action: string) {
  const event = page.waitForEvent("download");
  await button(page, action).click();
  const file = await event;
  return {
    name: file.suggestedFilename(),
    doc: await PDFDocument.load(await readFile(await file.path())),
  };
}
test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(button(page, "Calibrate printer")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("opens the repository separately so a local job stays available", async ({
  page,
}) => {
  const link = page.getByRole("link", { name: "Offset Fixer on GitHub" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute(
    "href",
    "https://github.com/aricneto/offset-fixer",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await drop(page, await job(2));
  await expect(page.locator("canvas")).toBeVisible();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(link).toBeInViewport();
    await expect(button(page, "Export adjusted PDF")).toBeInViewport({
      ratio: 1,
    });
  }
});

test("keeps PDF libraries off the start screen and accepts a mobile file choice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const requests = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((r) => r.name),
  );
  expect(
    requests.some(
      (r) => r.includes("/assets/pdf") || r.includes("/assets/sheet-"),
    ),
  ).toBe(false);
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Open PDF").click();
  await (
    await chooser
  ).setFiles({
    name: "mobile.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await job(2)),
  });
  await expect(page.locator("canvas")).toBeVisible();
  await button(page, "Odd").click();
  await page.getByLabel("Vertical", { exact: true }).fill("-1,25");
  await page.getByLabel("Vertical", { exact: true }).blur();
  await expect(page.getByLabel("Vertical", { exact: true })).toHaveValue(
    "-1.25",
  );
  const { doc } = await download(page, "Export adjusted PDF");
  expect(doc.getPageCount()).toBe(2);
});

/** Closing the file returns to the two choices without leaking settings. */
test("drops straight into manual mode and starts over", async ({ page }) => {
  await drop(page, await job(2));
  await expect(page.getByText("cards.pdf")).toBeVisible();
  await expect(button(page, "Show original")).toHaveCount(0);
  await button(page, "Increase Horizontal").click();
  await button(page, "Close PDF").click();
  await expect(button(page, "Calibrate printer")).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Open PDF").click();
  await (
    await chooser
  ).setFiles({
    name: "second.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await job(1)),
  });
  await expect(page.getByLabel("Horizontal", { exact: true })).toHaveValue(
    "0.00",
  );
  await expect(page.locator("canvas")).toBeVisible();
});

async function sample(page: Page) {
  await button(page, "Calibrate printer").click();
  await button(page, "Close").click();
  await expect(page.locator("canvas").first()).toBeVisible();
}
test("interactive proof responds to dragging, signed input, guides and reset", async ({
  page,
}) => {
  await sample(page);
  const paper = page.getByRole("img", { name: "Page 1 preview" });
  const box = (await paper.boundingBox())!;
  expect(box.width).toBeGreaterThan(250);
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(
    box.x + 30 + box.width / 21,
    box.y + 30 - box.height / 29.7,
  );
  await page.mouse.up();
  const x = page.getByLabel("Horizontal", { exact: true });
  expect(Number(await x.inputValue())).toBeCloseTo(10, 0);
  expect(
    Number(await page.getByLabel("Vertical", { exact: true }).inputValue()),
  ).toBeCloseTo(-10, 0);
  await page.getByLabel("Rotation", { exact: true }).fill("-1.25");
  await expect(page.locator(".art")).toHaveAttribute(
    "style",
    /rotate\(-1.25deg\)/,
  );
  await button(page, "Show original").click();
  await expect(page.locator(".art")).toHaveAttribute("style", /rotate\(0deg\)/);
  await button(page, "Show adjusted").click();
  await button(page, "Guides").click();
  await expect(page.locator(".scale")).toHaveCount(0);
  await button(page, "Zoom in").click();
  await expect(paper).toHaveCSS("width", /px$/);
  expect((await paper.boundingBox())!.width).toBeGreaterThan(box.width);
  await button(page, "Reset all").click();
  await expect(button(page, "Show original")).toHaveCount(0);
  await expect(x).toHaveValue("0.00");
});

test("preserves measured back correction after drop, exports, and recovers from bad input", async ({
  page,
}) => {
  await button(page, "Calibrate printer").click();
  const apply = button(page, "Apply calibration");
  await expect(apply).toBeDisabled();
  for (const [edge, n] of Object.entries({
    Top: "1.5",
    Bottom: "0.5",
    Left: "-0.75",
    Right: "-0.25",
  })) {
    await page.getByLabel(edge, { exact: true }).fill(n);
  }
  await expect(page.locator("output")).toContainText("0.25°");
  await page.getByLabel("Calculate slant").uncheck();
  await expect(page.locator("output")).toContainText("0°");
  await page.getByLabel("Calculate slant").check();
  await apply.click();
  await expect(button(page, "Open your PDF")).toBeVisible();
  await expect(page.getByText("Calibration ready")).toBeVisible();
  await expect(page.getByLabel("Page number")).toHaveValue("2");
  await drop(page, await job(3));
  await expect(page.getByText("cards.pdf")).toBeVisible();
  await expect(button(page, "Even")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Horizontal", { exact: true })).toHaveValue(
    "1.00",
  );
  await expect(page.getByLabel("Vertical", { exact: true })).toHaveValue(
    "0.50",
  );
  await expect(page.getByLabel("Rotation", { exact: true })).toHaveValue(
    "0.25",
  );
  await expect(page.getByText("Calibration applied")).toBeVisible();
  const { name, doc } = await download(page, "Export adjusted PDF");
  await expect(page.getByText("Exported adjusted PDF")).toBeVisible();
  expect(name).toBe("cards-adjusted.pdf");
  expect(doc.getPageCount()).toBe(3);
  expect(doc.getPage(1).getSize()).toEqual({ width: 300, height: 420 });
  await button(page, "Previous page").click();
  await expect(page.getByText("Page excluded")).toBeVisible();
  await drop(page, new Uint8Array([1, 2, 3]));
  await expect(page.getByRole("alert")).toContainText("Could not read");
  await expect(page.getByText("cards.pdf")).toBeVisible();
  await drop(page, await job(1), "single.pdf");
  await expect(button(page, "Even")).toBeDisabled();
  await expect(button(page, "All pages")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("mobile layout and two-sided Letter download", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await sample(page);
  await expect(page.locator("canvas")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await button(page, "Increase Horizontal").click();
  await button(page, "Test print").click();
  await page.getByRole("combobox", { name: "Paper" }).selectOption("Letter");
  await page
    .getByRole("combobox", { name: "Flip on" })
    .selectOption("Short edge");
  await page.getByLabel("Test current offsets").check();
  const downloadButton = button(page, "Download");
  expect((await downloadButton.boundingBox())!.width).toBeGreaterThan(100);
  const { doc, name } = await download(page, "Download");
  expect(name).toBe("Calibration-Letter-adjusted.pdf");
  expect(doc.getPageCount()).toBe(2);
  expect(doc.getPage(1).getHeight()).toBeCloseTo(279.4 * pt);
  await button(page, "Close").click();
  await expect(page.getByLabel("Horizontal", { exact: true })).toHaveValue(
    "0.10",
  );
});

/** Mirroring is a viewing aid. A final unpaired page has no reverse. */
test("light table mirrors the paired sheet and skips the unpaired page", async ({
  page,
}) => {
  await drop(page, await job(3));
  await expect(page.getByText("cards.pdf")).toBeVisible();
  await button(page, "Even").click();
  await button(page, "Light table").click();
  await button(page, "Increase Horizontal").click();
  await expect(page.locator("canvas")).toHaveCount(2);
  const reverse = page.locator(".reverse");
  await expect(reverse).toHaveCSS("transform", "matrix(-1, 0, 0, 1, 0, 0)");
  await expect(reverse.locator(".art")).toHaveAttribute(
    "style",
    /translate\(0px, 0px\)/,
  );
  await page.getByLabel("Light table flip").selectOption("Short edge");
  await expect(reverse).toHaveCSS("transform", "matrix(1, 0, 0, -1, 0, 0)");
  await button(page, "Next page").click();
  await expect(button(page, "Light table")).toBeDisabled();
  await expect(page.locator("canvas")).toHaveCount(1);
});

/** Saved settings work from a fresh tab and with an existing job. */
test("saves a named calibration, applies it after reload and deletes it", async ({
  page,
}) => {
  await button(page, "Calibrate printer").click();
  await page.getByRole("combobox", { name: "Paper" }).selectOption("Letter");
  await page
    .getByRole("combobox", { name: "Flip on" })
    .selectOption("Short edge");
  for (const name of ["Top", "Bottom", "Left", "Right"])
    await page.getByLabel(name, { exact: true }).fill("1");
  await button(page, "Apply calibration").click();
  await expect(page.getByLabel("Page number")).toHaveValue("2");
  await button(page, "Odd").click();
  await button(page, "Save calibration").click();
  await page.getByLabel("Calibration name").fill("Inkjet");
  await button(page, "Save").click();
  await expect(page.getByText("Calibration saved")).toBeVisible();
  await page.reload();
  await button(page, "Saved calibrations").click();
  await expect(page.getByText("Letter · Short edge · Odd pages")).toBeVisible();
  await button(page, "Apply calibration").click();
  await expect(page.getByText("Calibration ready")).toBeVisible();
  await expect(button(page, "Odd")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Horizontal", { exact: true })).toHaveValue(
    "-1.00",
  );
  await expect(page.getByLabel("Vertical", { exact: true })).toHaveValue(
    "1.00",
  );
  const choice = page.waitForEvent("filechooser");
  await button(page, "Open your PDF").click();
  await (
    await choice
  ).setFiles({
    name: "trip.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await job(3)),
  });
  await expect(page.getByText("trip.pdf")).toBeVisible();
  await expect(button(page, "Odd")).toHaveAttribute("aria-pressed", "true");
  await button(page, "All pages").click();
  await expect(button(page, "All pages")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button(page, "Reset all").click();
  await page.setViewportSize({ width: 360, height: 780 });
  await button(page, "Saved calibrations").click();
  await button(page, "Apply calibration").click();
  await expect(page.getByText("trip.pdf")).toBeVisible();
  await expect(button(page, "Odd")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Horizontal", { exact: true })).toHaveValue(
    "-1.00",
  );
  await button(page, "Test print").click();
  await expect(page.getByRole("combobox", { name: "Paper" })).toHaveValue(
    "Letter",
  );
  await expect(page.getByRole("combobox", { name: "Flip on" })).toHaveValue(
    "Short edge",
  );
  await button(page, "Close").click();
  await button(page, "Saved calibrations").click();
  await button(page, "Delete Inkjet").click();
  await button(page, "Confirm delete").click();
  await expect(button(page, "Saved calibrations")).toHaveCount(0);
  await expect(page.getByText("trip.pdf")).toBeVisible();
});
