import { papers, type Flip, type Paper } from "./calibration";
import type { Offset, Scope } from "./geometry";

/** A reusable printer correction contains only settings. File bytes, file
 * names and the measurements that produced it stay out of storage. */
export interface Profile {
  name: string;
  offset: Offset;
  scope: Scope;
  paper: Paper;
  flip: Flip;
}

const storageKey = "offset-fixer.calibrations.v1";

/** Reject stale or malformed values before passing them to the transform. */
function valid(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false;
  const { name, offset, scope, paper, flip } = value as Profile;
  return (
    typeof name === "string" &&
    name.trim().length > 0 &&
    name.length <= 60 &&
    ["All", "Even", "Odd"].includes(scope) &&
    typeof paper === "string" &&
    Object.hasOwn(papers, paper) &&
    (flip === "Long edge" || flip === "Short edge") &&
    !!offset &&
    Number.isFinite(offset.x) &&
    Math.abs(offset.x) <= 100 &&
    Number.isFinite(offset.y) &&
    Math.abs(offset.y) <= 100 &&
    Number.isFinite(offset.angle) &&
    Math.abs(offset.angle) <= 180
  );
}

/** A blocked browser store must never prevent opening and adjusting PDFs. */
export function readProfiles(): Profile[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(value) ? value.filter(valid) : [];
  } catch {
    return [];
  }
}

/** Re-read on every edit so a second tab's recent saves are preserved.
 * Require a unique name to avoid overwriting a calibration by accident. */
export function editProfiles(
  action: { add: Profile } | { remove: string },
): Profile[] {
  const stored = readProfiles();
  let next: Profile[];
  if ("add" in action) {
    const item = { ...action.add, name: action.add.name.trim() };
    if (!valid(item)) throw Error("Enter a name of up to 60 characters.");
    if (stored.some((p) => p.name.toLowerCase() === item.name.toLowerCase()))
      throw Error("That name is already saved. Choose another name.");
    next = [item, ...stored];
  } else next = stored.filter((p) => p.name !== action.remove);
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    throw Error(
      "Cannot save changes. Check local storage permissions and free space.",
    );
  }
  return next;
}
