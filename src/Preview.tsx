import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  FileText,
  Scan,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Ruler,
  Layers2,
  SplitSquareHorizontal,
  Move,
} from "lucide-react";
import type { PDFPageProxy } from "pdfjs-dist";
import { type Source } from "./document";
import { pt, round, selected, zero, type Offset, type Scope } from "./geometry";
import type { Flip } from "./calibration";
import { clamp } from "./Controls";

/** Observe the available proof area, independent of the scrollable zoom layer. */
function useSpace() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const obs = new ResizeObserver(([entry]) =>
      resize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    obs.observe(ref.current!);
    return () => obs.disconnect();
  }, []);
  return { ref, ...size };
}

/** Keep the previous resolution until the new bitmap has finished rendering.
 * Position and angle are CSS-only and never start a PDF render. */
function Bitmap({
  page,
  width,
  height,
}: {
  page: PDFPageProxy;
  width: number;
  height: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      Math.max(2, devicePixelRatio),
      Math.sqrt(14e6 / (width * height)),
      8192 / Math.max(width, height),
    );
    const viewport = page.getViewport({
      scale: (width * scale) / page.getViewport({ scale: 1 }).width,
    });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const task = page.render({ canvas, viewport, intent: "print" });
    let live = true;
    task.promise
      .then(() => {
        if (live) {
          setError(false);
          ref.current?.replaceChildren(canvas);
        }
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
      task.cancel();
    };
  }, [page, width, height]);
  return (
    <>
      {error && <p role="alert">Unable to preview this page.</p>}
      <div ref={ref} className="bitmap" />
    </>
  );
}

/** Place ticks in physical space. Thin the labels on narrow proofs. */
function Scale({
  mm,
  px,
  vertical = false,
}: {
  mm: number;
  px: number;
  vertical?: boolean;
}) {
  const stride = Math.max(1, Math.ceil((4 * mm) / px));
  const major = 10 * stride;
  return (
    <div className={vertical ? "scale side" : "scale top"} aria-hidden="true">
      {Array.from({ length: Math.floor(mm / stride) + 1 }, (_, i) => {
        const n = i * stride;
        return (
          <i
            key={i}
            style={{ [vertical ? "top" : "left"]: (n / mm) * 100 + "%" }}
            className={n % major === 0 ? "major" : i % 5 === 0 ? "mid" : ""}
          >
            {n % major === 0 && <span>{n}</span>}
          </i>
        );
      })}
    </div>
  );
}

interface Props {
  source: Source;
  number: number;
  go: (page: number) => void;
  scope: Scope;
  flip: Flip;
  setFlip: (flip: Flip) => void;
  offset: Offset;
  update: (o: Offset) => void;
}
/** The paper clips the moving artwork. Rulers and registration guides stay
 * anchored to the physical sheet and are never part of the exported PDF. */
export function Preview({
  source,
  number,
  go,
  scope,
  flip,
  setFlip,
  offset,
  update,
}: Props) {
  const active = selected(scope, number);
  const { ref, width, height } = useSpace();
  const [guides, setGuides] = useState(true);
  const [originalOffset, compare] = useState<Offset>();
  const original = originalOffset === offset && active;
  const [overlay, showOverlay] = useState(false);
  const [reverse, setReverse] = useState<PDFPageProxy>();
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState<PDFPageProxy>();
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number; start: Offset } | null>(null);
  const count = source.pdf.numPages;
  const pair = number % 2 ? number + 1 : number - 1;
  const duplex = overlay && pair <= count;
  // Only fetch the paired page on demand. Never stretch a mismatched sheet
  // to fit: it would give a false impression of registration.
  useEffect(() => {
    let live = true;
    setReverse(undefined);
    if (duplex)
      source.pdf
        .getPage(pair)
        .then((p) => {
          if (live) setReverse(p);
        })
        .catch(() => {
          if (live) showOverlay(false);
        });
    return () => {
      live = false;
    };
  }, [source, duplex, pair]);
  useEffect(() => {
    let live = true;
    setPage(undefined);
    setFailed(false);
    compare(undefined);
    source.pdf
      .getPage(number)
      .then((p) => {
        if (live) setPage(p);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [source, number]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [zoom, width, height, page, ref]);
  const view = page?.getViewport({ scale: 1 });
  const other = reverse?.getViewport({ scale: 1 });
  const matches =
    view &&
    other &&
    Math.abs(view.width - other.width) < 0.1 &&
    Math.abs(view.height - other.height) < 0.1;
  const mmW = (view?.width ?? 1) / pt,
    mmH = (view?.height ?? 1) / pt;
  const ratio =
    Math.max(0.01, Math.min((width - 86) / mmW, (height - 72) / mmH)) * zoom;
  const w = ratio * mmW,
    h = ratio * mmH;
  const visible = active && !original ? offset : zero;
  const behind = selected(scope, pair) && !original ? offset : zero;
  const reflectX = (flip === "Long edge") === mmH >= mmW;
  function transform(value: Offset) {
    return (
      "translate(" +
      value.x * ratio +
      "px," +
      value.y * ratio +
      "px) rotate(" +
      value.angle +
      "deg)"
    );
  }
  const canMove = active && !original;
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId))
      return;
    const { start, x, y } = drag.current;
    update({
      ...start,
      x: clamp(start.x + (e.clientX - x) / ratio, 100),
      y: clamp(start.y + (e.clientY - y) / ratio, 100),
    });
  }
  return (
    <main>
      <div className="toolbar">
        <div className="filename">
          <FileText />
          <strong title={source.name}>{source.name}</strong>
          {source.sample && <span>Sample</span>}
        </div>
        <button
          aria-label="Light table"
          title="Show the mirrored reverse side"
          aria-pressed={duplex}
          disabled={pair > count}
          onClick={() => showOverlay(!duplex)}
        >
          <Layers2 />
          <span>Light table</span>
        </button>
        <button
          aria-pressed={original}
          disabled={!active}
          title="Show the original page"
          aria-label="Original"
          onClick={() => compare(original ? undefined : offset)}
        >
          <SplitSquareHorizontal />
          <span>Original</span>
        </button>
        <button
          aria-pressed={guides}
          aria-label="Guides"
          title="Toggle alignment guides"
          onClick={() => setGuides(!guides)}
        >
          <Ruler />
          <span>Guides</span>
        </button>
      </div>
      <div className="viewport" ref={ref}>
        {failed ? (
          <p role="alert">Could not read page {number}. Try another page.</p>
        ) : page && width > 0 ? (
          <div className="board" style={{ width: w + 86, height: h + 72 }}>
            <div className="paper" style={{ width: w, height: h }}>
              <div
                className="clip"
                data-editable={canMove}
                aria-label={"Page " + number + " preview"}
                role="img"
                onPointerDown={(e) => {
                  if (!canMove || e.button !== 0 || !e.isPrimary) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY, start: offset };
                }}
                onPointerMove={move}
                onLostPointerCapture={() => (drag.current = null)}
              >
                <div className="art" style={{ transform: transform(visible) }}>
                  <Bitmap key={number} page={page} width={w} height={h} />
                </div>
                {duplex && matches && reverse && (
                  <div
                    className="reverse"
                    style={{
                      transform: reflectX ? "scaleX(-1)" : "scaleY(-1)",
                    }}
                  >
                    <div
                      className="art"
                      style={{ transform: transform(behind) }}
                    >
                      <Bitmap key={pair} page={reverse} width={w} height={h} />
                    </div>
                  </div>
                )}
              </div>
              {guides && (
                <>
                  <Scale mm={mmW} px={w} />
                  <Scale mm={mmH} px={h} vertical />
                  <div className="reticle">
                    <b />
                    <b />
                    <b />
                    <b />
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}
      </div>
      <div className="info">
        <span>{page && round(mmW) + " × " + round(mmH) + " mm"}</span>
        <span>
          {duplex && reverse && !matches ? (
            "Different page sizes"
          ) : duplex ? (
            <select
              aria-label="Light table flip"
              value={flip}
              onChange={(e) => setFlip(e.target.value as Flip)}
            >
              <option>Long edge</option>
              <option>Short edge</option>
            </select>
          ) : !active ? (
            "Page excluded"
          ) : original ? (
            "Original view"
          ) : (
            <>
              <Move /> Drag to move
            </>
          )}
        </span>
      </div>
      <div className="dock">
        <button
          aria-label="Previous page"
          disabled={number === 1}
          onClick={() => go(number - 1)}
        >
          <ChevronLeft />
        </button>
        <div className="pages">
          <input
            key={number}
            aria-label="Page number"
            defaultValue={number}
            inputMode="numeric"
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const n = Number(e.target.value);
              if (Number.isInteger(n) && n >= 1 && n <= count) go(n);
              else e.target.value = String(number);
            }}
          />{" "}
          / {count}
        </div>
        <button
          aria-label="Next page"
          disabled={number === count}
          onClick={() => go(number + 1)}
        >
          <ChevronRight />
        </button>
        <i />
        <button
          aria-label="Zoom out"
          disabled={zoom <= 0.5}
          onClick={() =>
            setZoom(zoom / Math.SQRT2 < 0.51 ? 0.5 : zoom / Math.SQRT2)
          }
        >
          <Minus />
        </button>
        <button
          className="percent"
          onClick={() => setZoom(1)}
          title="Reset zoom"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          aria-label="Zoom in"
          disabled={zoom >= 7.99}
          onClick={() => setZoom(Math.min(8, zoom * Math.SQRT2))}
        >
          <Plus />
        </button>
        <i />
        <button
          aria-label="Fit page"
          title="Fit page"
          onClick={() => setZoom(1)}
        >
          <Scan />
        </button>
      </div>
    </main>
  );
}
