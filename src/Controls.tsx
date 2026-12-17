import { useState, type KeyboardEvent } from "react";
import {
  MoveHorizontal,
  MoveVertical,
  RotateCw,
  Minus,
  Plus,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Eye,
  CircleCheck,
  FolderOpen,
  Bookmark,
  ChevronRight,
} from "lucide-react";
import { round, type Offset, type Scope } from "./geometry";

const controls = {
  x: {
    icon: MoveHorizontal,
    title: "Horizontal",
    negative: "Left",
    positive: "Right",
    span: 10,
    limit: 100,
    step: 0.1,
    unit: "mm",
  },
  y: {
    icon: MoveVertical,
    title: "Vertical",
    negative: "Up",
    positive: "Down",
    span: 10,
    limit: 100,
    step: 0.1,
    unit: "mm",
  },
  angle: {
    icon: RotateCw,
    title: "Rotation",
    negative: "Counterclockwise",
    positive: "Clockwise",
    span: 3,
    limit: 180,
    step: 0.01,
    unit: "°",
  },
};
export const clamp = (value: number, limit: number) =>
  round(Math.min(limit, Math.max(-limit, value)));

/** Keep unfinished decimals and minus signs editable. Valid changes preview
 * immediately, and blur restores the last usable measurement. */
function Adjust({
  axis,
  value,
  change,
}: {
  axis: keyof Offset;
  value: number;
  change: (n: number) => void;
}) {
  const {
    icon: Icon,
    title,
    negative,
    positive,
    span,
    limit,
    step,
    unit,
  } = controls[axis];
  const [draft, setDraft] = useState<string>();
  function nudge(direction: number) {
    setDraft(undefined);
    change(clamp(value + direction * step, limit));
  }
  function key(event: KeyboardEvent) {
    if (event.key === "Enter")
      event.currentTarget instanceof HTMLInputElement &&
        event.currentTarget.blur();
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      nudge(event.key === "ArrowUp" ? 1 : -1);
    }
  }
  const extent = Math.max(span, Math.ceil(Math.abs(value)));
  const progress = (value / extent) * 50;
  return (
    <div className="adjust">
      <div className="row">
        <label htmlFor={axis}>
          <Icon />
          {title}
        </label>
        <div className="stepper">
          <button
            aria-label={"Decrease " + title}
            onClick={() => nudge(-1)}
            disabled={value <= -limit}
          >
            <Minus />
          </button>
          <input
            id={axis}
            inputMode="decimal"
            value={draft ?? value.toFixed(2)}
            onFocus={(e) => e.target.select()}
            onBlur={() => setDraft(undefined)}
            onKeyDown={key}
            onChange={(e) => {
              const raw = e.target.value,
                parsed = Number(raw.replace(",", "."));
              setDraft(raw);
              if (Number.isFinite(parsed)) change(clamp(parsed, limit));
            }}
          />
          <span>{unit}</span>
          <button
            aria-label={"Increase " + title}
            onClick={() => nudge(1)}
            disabled={value >= limit}
          >
            <Plus />
          </button>
        </div>
      </div>
      <div className="range">
        <div className="track">
          <i
            style={{
              left: Math.min(50, 50 + progress) + "%",
              width: Math.abs(progress) + "%",
            }}
          />
        </div>
        <input
          type="range"
          aria-label={title + " slider"}
          min={-extent}
          max={extent}
          step={step}
          value={value}
          onChange={(e) => change(Number(e.target.value))}
          onDoubleClick={() => change(0)}
        />
      </div>
      <div className="ends">
        <span>{negative}</span>
        <span>{positive}</span>
      </div>
    </div>
  );
}

interface Props {
  saveCalibration: () => void;
  calibrated: boolean;
  sample: boolean;
  open: () => void;
  original: boolean;
  compare?: (on: boolean) => void;
  scope: Scope;
  choose: (scope: Scope) => void;
  offset: Offset;
  set: (offset: Offset) => void;
  reset: () => void;
  calibrate: () => void;
  pages: number;
}
/** Page targeting and signed measurements share one correction state. */
export function Controls({
  saveCalibration,
  calibrated,
  sample,
  open,
  original,
  compare,
  scope,
  choose,
  offset,
  set,
  reset,
  calibrate,
  pages,
}: Props) {
  const saveButton = (
    <button className="saveCalibration" onClick={saveCalibration}>
      <Bookmark />
      Save calibration
    </button>
  );
  return (
    <aside>
      <div className="row">
        <h2>Adjustments</h2>
        <button className="reset" onClick={reset}>
          <RotateCcw /> Reset all
        </button>
      </div>
      <div className="target">
        {calibrated && (
          <section className="ready">
            <strong role="status">
              <CircleCheck />
              {sample ? "Calibration ready" : "Calibration applied"}
            </strong>
            <p>
              {sample
                ? "Open or drop your PDF, then choose all, even or odd pages."
                : "Open another PDF to reuse these settings."}
            </p>
            {sample && (
              <button onClick={open} className="primary">
                <FolderOpen />
                Open your PDF
              </button>
            )}
            {saveButton}
          </section>
        )}
        <h3>Apply to</h3>
        <div className="segments" role="group" aria-label="Apply to">
          {(["All", "Even", "Odd"] as const).map((s) => (
            <button
              key={s}
              disabled={s === "Even" && pages < 2}
              aria-pressed={scope === s}
              onClick={() => choose(s)}
            >
              {s === "All" ? "All pages" : s}
            </button>
          ))}
        </div>
      </div>
      {(Object.keys(controls) as Array<keyof Offset>).map((axis) => (
        <Adjust
          key={axis}
          axis={axis}
          value={offset[axis]}
          change={(n) => set({ ...offset, [axis]: n })}
        />
      ))}
      {compare && Boolean(offset.x || offset.y || offset.angle) && (
        <button
          className="compare"
          aria-pressed={original}
          onClick={() => compare(!original)}
        >
          <Eye />
          {original ? "Show adjusted" : "Show original"}
        </button>
      )}
      {!calibrated &&
        Boolean(offset.x || offset.y || offset.angle) &&
        saveButton}
      <div className="calibrate">
        <button onClick={calibrate}>
          <ScanLine />
          <span>
            Calibrate printer<small>Calculate shift and slant</small>
          </span>
          <ChevronRight />
        </button>
      </div>
      <p className="privacy">
        <ShieldCheck /> Files stay on your device
      </p>
    </aside>
  );
}
