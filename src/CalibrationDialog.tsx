import { useState } from "react";
import { Printer, Download, X, ArrowRight } from "lucide-react";
import {
  papers,
  solve,
  type Paper,
  type Flip,
  type Readings,
} from "./calibration";
import { type Offset } from "./geometry";

export interface Setup {
  paper: Paper;
  flip: Flip;
}
export interface Proof extends Setup {
  adjusted: boolean;
  save: boolean;
}
interface Props {
  single: boolean;
  dialog: React.RefObject<HTMLDialogElement | null>;
  apply: (offset: Offset, setup: Setup) => void;
  print: (proof: Proof) => void;
}
/** Signed readings are labels on the front, never printer settings.
 * The diagram illustrates the selected bar between its two reference rails. */
export function CalibrationDialog({ dialog, apply, print, single }: Props) {
  const [paper, setPaper] = useState<Paper>("A4");
  const [flip, setFlip] = useState<Flip>("Long edge");
  const [slant, setSlant] = useState(true);
  const [values, change] = useState({
    top: "",
    bottom: "",
    left: "",
    right: "",
  });
  const [adjusted, adjust] = useState(false);
  const [focus, setFocus] = useState<keyof Readings>("top");
  const entries = Object.keys(values) as Array<keyof Readings>;
  const ready = entries.every(
    (k) => values[k] !== "" && Math.abs(Number(values[k])) <= 3,
  );
  const readings = Object.fromEntries(
    entries.map((k) => [k, Number(values[k])]),
  ) as Readings;
  const result = solve(readings, paper, flip, slant);
  const sample = Math.min(
    2.75,
    Math.max(-2.75, values[focus] ? readings[focus] : 0.5),
  );
  function clear() {
    change({ top: "", bottom: "", left: "", right: "" });
  }
  return (
    <dialog ref={dialog} aria-labelledby="calTitle">
      <div className="row">
        <h2 id="calTitle">Printer calibration</h2>
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
      </div>
      <div className="pair">
        <label>
          Paper
          <select
            value={paper}
            onChange={(e) => {
              setPaper(e.target.value as Paper);
              clear();
            }}
          >
            {Object.keys(papers).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          Flip on
          <select
            value={flip}
            onChange={(e) => {
              setFlip(e.target.value as Flip);
              clear();
            }}
          >
            <option>Long edge</option>
            <option>Short edge</option>
          </select>
        </label>
      </div>
      <div className="checks">
        <label>
          <input
            type="checkbox"
            checked={adjusted}
            onChange={(e) => adjust(e.target.checked)}
          />{" "}
          Test current offsets
        </label>
      </div>
      <div className="printrow">
        <button
          className="outline"
          onClick={() => print({ paper, flip, adjusted, save: false })}
        >
          <Printer /> Open test PDF
        </button>
        <button
          className="outline"
          onClick={() => print({ paper, flip, adjusted, save: true })}
        >
          <Download /> Download
        </button>
      </div>
      <p>Print both sides at 100% with {flip.toLowerCase()} flip.</p>
      {adjusted ? (
        <p>
          Check that the bars line up at zero. Turn off “Test current offsets”
          to measure from scratch.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) apply(result, { paper, flip });
          }}
        >
          <h3>Read the front against a light</h3>
          <div className="example">
            <svg
              viewBox="0 0 120 63"
              aria-label="Example of a centered black bar"
              role="img"
            >
              {[-1, 0, 1].map((i) => (
                <g key={i} transform={"translate(" + (60 + i * 38) + ",0)"}>
                  <path
                    stroke="#007264"
                    strokeWidth="1.5"
                    d="M-4 7v32 M4 7v32"
                  />
                  <path
                    stroke="#111b22"
                    strokeWidth="3"
                    d={"M" + -i * 8 + " 13v20"}
                  />
                  <text
                    textAnchor="middle"
                    y="54"
                    fontSize="11"
                    fill={i ? "#415256" : "#00634d"}
                    fontWeight={i ? 400 : 800}
                  >
                    {sample + i * 0.25 > 0 ? "+" : ""}
                    {Math.round((sample + i * 0.25) * 100) / 100}
                  </text>
                </g>
              ))}
            </svg>
            <p>
              Find the most centered bar on each edge. Enter its label,
              including the sign.
            </p>
          </div>
          <div className="readings">
            {entries.map((k) => (
              <label key={k}>
                {k[0].toUpperCase() + k.slice(1)}
                <input
                  type="number"
                  placeholder="mm"
                  required
                  min={-3}
                  max={3}
                  step="any"
                  value={values[k]}
                  onFocus={() => setFocus(k)}
                  onChange={(e) => change({ ...values, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <div className="checks">
            <label>
              <input
                type="checkbox"
                checked={slant}
                onChange={(e) => setSlant(e.target.checked)}
              />{" "}
              Calculate slant
            </label>
            <button type="button" onClick={clear}>
              Clear
            </button>
          </div>
          <output>
            {ready
              ? "X " +
                result.x +
                " mm     Y " +
                result.y +
                " mm     Rotation " +
                result.angle +
                "°"
              : "Enter four readings from −3 to +3 mm."}
          </output>
          <button className="primary" disabled={!ready}>
            {single ? "Apply to this page" : "Apply to even pages"}{" "}
            <ArrowRight />
          </button>
        </form>
      )}
    </dialog>
  );
}
