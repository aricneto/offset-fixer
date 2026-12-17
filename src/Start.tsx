import { FolderOpen, Printer, ShieldCheck } from "lucide-react";
import "./start.css";

/** Registration marks and tick spacing echo the printable proof. */
function Diagram({ calibration = false }: { calibration?: boolean }) {
  return (
    <svg
      className="diagram"
      viewBox="0 0 220 150"
      aria-hidden="true"
      fill="none"
      strokeWidth="1.5"
    >
      <g stroke="currentColor" opacity=".42">
        <path d="M22 23h12m-6-6v12 M186 23h12m-6-6v12 M22 127h12m-6-6v12 M186 127h12m-6-6v12" />
        <path d="M13 75H207M110 5V145" strokeDasharray="2 5" />
      </g>
      {calibration ? (
        <g transform="translate(110 75)">
          {Array.from({ length: 60 }, (_, i) => (
            <path
              key={i}
              transform={"rotate(" + i * 6 + ")"}
              stroke={i % 5 === 0 ? "var(--accent)" : "var(--ruler)"}
              d={i % 5 === 0 ? "M0 -60v9" : "M0 -59v4"}
            />
          ))}
          <circle r="44" stroke="var(--accent)" />
          <circle r="32" stroke="currentColor" opacity=".5" />
          <g stroke="#ec9175" transform="translate(6 -5)">
            <circle r="19" />
            <path d="M-26 0H26M0 -26V26" />
          </g>
          <g stroke="var(--accent)" strokeWidth="2">
            <circle r="19" />
            <path d="M-72 0H72M0 -45V45" />
          </g>
          <circle r="4" fill="var(--accent)" />
        </g>
      ) : (
        <>
          <g transform="rotate(-12 97 76)" stroke="var(--accent)">
            <rect
              x="60"
              y="23"
              width="79"
              height="105"
              rx="5"
              fill="var(--tint)"
            />
            <path d="M68 31h62v88H68z" strokeDasharray="3 4" opacity=".7" />
          </g>
          <g className="frontPage" transform="rotate(9 122 75)">
            <path
              d="M85 26q0-5 5-5h52l22 22v79q0 5-5 5H90q-5 0-5-5z"
              fill="#eaf2f1"
              stroke="#eaf2f1"
            />
            <path d="M142 20v18q0 5 5 5h18" fill="#91b7af" />
            <path
              d="M98 40h26M98 103h52M98 111h36"
              stroke="#72958f"
              strokeWidth="3"
            />
            <path d="M98 53h52v40H98z" stroke="#3a8272" strokeDasharray="3 2" />
            <g
              stroke="#156452"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M124 59v28m-5-23 5-5 5 5m-10 18 5 5 5-5M110 73h28m-23-5-5 5 5 5m18-10 5 5-5 5" />
            </g>
          </g>
        </>
      )}
    </svg>
  );
}

/** Both choices work without an existing document. The entire manual
 * surface opens the file picker and the window accepts file drops. */
export function Start({
  open,
  calibrate,
  busy,
}: {
  open: () => void;
  calibrate: () => void;
  busy: boolean;
}) {
  return (
    <main className="start">
      <div className="choices">
        <button className="manual" aria-label="Open PDF" onClick={open}>
          <Diagram />
          <strong>{busy ? "Opening PDF…" : "Drop a PDF here"}</strong>
          <span>Adjust position and rotation manually.</span>
          <b>
            <FolderOpen />
            Open PDF
          </b>
        </button>
        <button aria-label="Calibrate printer" onClick={calibrate}>
          <Diagram calibration />
          <strong>Calibrate printer</strong>
          <span>Measure shift and slant with a test print.</span>
          <b>
            <Printer />
            Start calibration
          </b>
        </button>
        <p className="privacy">
          <ShieldCheck />
          Files stay on your device
        </p>
      </div>
    </main>
  );
}
