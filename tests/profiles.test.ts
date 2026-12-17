/** Test persistence separately from the PDF rendering and dialog lifecycle. */
import { afterEach, expect, it, vi } from "vitest";
import { editProfiles, readProfiles, type Profile } from "../src/profiles";

const sample: Profile = {
  name: "Office",
  paper: "Letter",
  scope: "Odd",
  flip: "Short edge",
  offset: { x: 1.25, y: -0.7, angle: 0.05 },
};
afterEach(() => vi.unstubAllGlobals());
it("round trips distinct profiles and removes only the requested one", () => {
  let data = "";
  vi.stubGlobal("localStorage", {
    getItem: () => data,
    setItem: (_: string, value: string) => {
      data = value;
    },
  });
  editProfiles({ add: sample });
  expect(() => editProfiles({ add: { ...sample, name: " office " } })).toThrow(
    "already saved",
  );
  editProfiles({ add: { ...sample, name: "Draft" } });
  expect(readProfiles()).toHaveLength(2);
  editProfiles({ remove: "Draft" });
  expect(readProfiles()).toEqual([sample]);
});
it("keeps valid entries when a stored correction is corrupt", () => {
  vi.stubGlobal("localStorage", {
    getItem: () =>
      JSON.stringify([
        null,
        { ...sample, scope: "Other" },
        sample,
        { ...sample, offset: { x: 999 } },
      ]),
  });
  expect(readProfiles()).toEqual([sample]);
});
it("reports unavailable storage without claiming to save", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw Error();
    },
    setItem: () => {
      throw Error();
    },
  });
  expect(readProfiles()).toEqual([]);
  expect(() => editProfiles({ add: sample })).toThrow("Cannot save");
});
