import { useEffect, useRef, useState } from "react";
import {
  FolderOpen,
  Download,
  Printer,
  Sun,
  Moon,
  UploadCloud,
  X,
  FileUp,
  Bookmark,
} from "lucide-react";
import { Controls } from "./Controls";
import { Start } from "./Start";
import { Preview } from "./Preview";
import { CalibrationDialog, type Proof, type Setup } from "./CalibrationDialog";
import { read, download, type Source } from "./document";
import { ProfileDialog } from "./ProfileDialog";
import { readProfiles } from "./profiles";
import { zero, selected, type Scope, type Offset } from "./geometry";

const defaults: Setup = { paper: "A4", flip: "Long edge" };
const sampleName = "Duplex calibration.pdf";

/** Own the live file and calibration independently: dropping a print job
 * after measuring the printer should preserve the measured correction. */
export function App() {
  const [source, setSource] = useState<Source>();
  const [scope, setScope] = useState<Scope>("All");
  const [flip, setFlip] = useState(defaults.flip);
  const [paper, setPaper] = useState(defaults.paper);
  const [profiles, setProfiles] = useState(readProfiles);
  const [profileMode, showProfiles] = useState<"save" | "list">();
  const [offset, setOffset] = useState(zero);
  const [number, go] = useState(1);
  const [busy, pending] = useState(false);
  const [drag, showDrag] = useState(false);
  const [light, toggle] = useState(false);
  const [notice, notify] = useState("");
  const [original, compare] = useState(false);
  const [calibrated, setCalibrated] = useState(false);
  const [success, report] = useState("");
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => report(""), 3000);
    return () => clearTimeout(timer);
  }, [success]);
  useEffect(() => {
    const refresh = () => setProfiles(readProfiles());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const lastScope = useRef(scope);
  lastScope.current = scope;
  const active = selected(scope, number);
  const calibrate = () => dialog.current?.showModal();
  const open = () => file.current?.click();
  function home() {
    setCalibrated(false);
    report("");
    setPaper(defaults.paper);
    ++request.current;
    setSource(undefined);
    pending(false);
    setScope("All");
    setOffset(zero);
    setFlip(defaults.flip);
    notify("");
    compare(false);
  }

  /** An older read can finish after a second drop. Only the latest one wins. */
  async function load(input: File | Setup, chosen?: Scope) {
    report("");
    const id = ++request.current;
    pending(true);
    notify("");
    try {
      const isFile = input instanceof File;
      const bytes = isFile
        ? new Uint8Array(await input.arrayBuffer())
        : await (await import("./sheet")).sheet(input.paper, input.flip);
      if (id !== request.current) return;
      const next = await read(bytes, isFile ? input.name : sampleName, !isFile);
      if (id !== request.current) {
        next.dispose();
        return;
      }
      setSource(next);
      compare(false);
      const target = chosen ?? lastScope.current;
      const noBack = target === "Even" && next.pdf.numPages === 1;
      setScope(noBack ? "All" : target);
      go(!noBack && target === "Even" ? 2 : 1);
      if (noBack) notify("Only one page. Offsets now apply to that page.");
    } catch (e) {
      if (id === request.current)
        notify(e instanceof Error ? e.message : "Could not open this PDF.");
    } finally {
      if (id === request.current) pending(false);
    }
  }
  useEffect(() => () => source?.dispose(), [source]);
  useEffect(() => {
    function over(e: DragEvent) {
      if (e.dataTransfer?.types.includes("Files")) {
        e.preventDefault();
        showDrag(true);
      }
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) showDrag(false);
    }
    function drop(e: DragEvent) {
      e.preventDefault();
      showDrag(false);
      const files = e.dataTransfer?.files;
      if (files?.length !== 1) {
        notify("Drop one PDF at a time.");
        return;
      }
      dialog.current?.close();
      showProfiles(undefined);
      void load(files[0]);
    }
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  function choose(s: Scope) {
    compare(false);
    setScope(s);
    if (!selected(s, number)) go(number === 1 ? 2 : number - 1);
  }
  function adjust(value: Offset) {
    compare(false);
    setOffset(value);
    if (!active) choose(scope);
  }
  /** A measured back correction starts on even pages. Saved settings carry
   * the user's explicit scope, including a later manual change to Odd or All. */
  function apply(value: Offset, setup: Setup, target: Scope = "Even") {
    dialog.current?.close();
    showProfiles(undefined);
    notify("");
    setPaper(setup.paper);
    setCalibrated(true);
    setOffset(value);
    setFlip(setup.flip);
    if (source?.sample || !source) void load(setup, target);
    else if (target === "Even" && source.pdf.numPages === 1) {
      choose("All");
      notify("Only one page. Offsets now apply to that page.");
    } else choose(target);
  }
  async function save() {
    if (!source || busy) return;
    report("");
    pending(true);
    notify("");
    try {
      const { correct } = await import("./export");
      const bytes = await correct(source.bytes, offset, scope);
      download(
        new Uint8Array(bytes),
        source.name.replace(/\.pdf$/i, "") + "-adjusted.pdf",
      );
      report("Exported adjusted PDF");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Unable to export this PDF.");
    } finally {
      pending(false);
    }
  }

  /** Reserve a browser tab during the click, before asynchronous PDF generation.
   * A blocked popup falls back to the same downloadable proof. */
  async function print({ paper, flip, adjusted, save }: Proof) {
    const tab = save ? null : window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const [{ sheet }, { correct }] = await Promise.all([
        import("./sheet"),
        import("./export"),
      ]);
      const plain = await sheet(paper, flip);
      const bytes = new Uint8Array(
        adjusted ? await correct(plain, offset, scope) : plain,
      );
      if (!tab) {
        download(
          bytes,
          "Calibration-" + paper + (adjusted ? "-adjusted" : "") + ".pdf",
        );
        return;
      }
      const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/pdf" }),
      );
      tab.location.replace(url);
      setTimeout(() => URL.revokeObjectURL(url), 300000);
    } catch {
      tab?.close();
      dialog.current?.close();
      notify("Could not prepare the test sheet. Reload and try again.");
    }
  }
  return (
    <div className={"app" + (light ? " light" : "")}>
      <header>
        <h1>
          <img src="./mark.svg" alt="" />
          Offset Fixer
        </h1>
        {source && (
          <>
            <i />
            <button
              className="outline open"
              aria-label="Open PDF"
              onClick={open}
            >
              <FolderOpen />
              <span>Open PDF</span>
            </button>
            <span className="dropHint">or drop anywhere</span>
          </>
        )}
        <input
          type="file"
          accept="application/pdf,.pdf"
          hidden
          ref={file}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = "";
          }}
        />
        <div className="spacer" />
        {profiles.length > 0 && (
          <button
            className="savedList"
            title="Saved calibrations"
            aria-label="Saved calibrations"
            onClick={() => showProfiles("list")}
          >
            <Bookmark />
            <span>Saved calibrations</span>
          </button>
        )}
        {/* Keep the in-memory print job open when visiting the repository. */}
        <a
          className="repository"
          href="https://github.com/aricneto/offset-fixer"
          aria-label="Offset Fixer on GitHub"
          title="View on GitHub"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
          </svg>
        </a>
        <button
          className="theme"
          aria-label={light ? "Dark theme" : "Light theme"}
          title="Switch theme"
          onClick={() => toggle(!light)}
        >
          {light ? <Moon /> : <Sun />}
        </button>
        {source && (
          <>
            <button
              className="outline test"
              aria-label="Test print"
              onClick={calibrate}
            >
              <Printer />
              <span>Test print</span>
            </button>
            <button
              className="primary"
              aria-label="Export adjusted PDF"
              disabled={busy || !source}
              onClick={save}
            >
              <Download />
              <span>Export adjusted PDF</span>
            </button>
          </>
        )}
      </header>
      {source ? (
        <>
          <Preview
            original={original}
            close={home}
            key={source.pdf.loadingTask.docId}
            source={source}
            number={number}
            go={(n) => {
              compare(false);
              go(n);
            }}
            offset={offset}
            scope={scope}
            flip={flip}
            setFlip={setFlip}
            update={adjust}
          />
          <Controls
            saveCalibration={() => showProfiles("save")}
            calibrated={calibrated}
            sample={source.sample}
            open={open}
            original={original}
            compare={active ? compare : undefined}
            scope={scope}
            pages={source.pdf.numPages}
            choose={choose}
            offset={offset}
            set={adjust}
            reset={() => {
              setCalibrated(false);
              compare(false);
              setOffset(zero);
              setScope("All");
            }}
            calibrate={calibrate}
          />
        </>
      ) : (
        <Start
          open={open}
          busy={busy}
          calibrate={() => {
            void load(defaults);
            calibrate();
          }}
        />
      )}
      <CalibrationDialog
        key={paper + flip}
        initial={{ paper, flip }}
        dialog={dialog}
        apply={apply}
        print={print}
      />
      {profileMode && (
        <ProfileDialog
          profiles={profiles}
          current={
            profileMode === "save" ? { offset, paper, flip, scope } : undefined
          }
          close={() => showProfiles(undefined)}
          update={(next) => {
            setProfiles(next);
            notify("");
            if (profileMode === "save") report("Calibration saved");
          }}
          restore={(item) => apply(item.offset, item, item.scope)}
        />
      )}
      {success && !notice && (
        <div className="notice success" role="status">
          {success === "Calibration saved" ? <Bookmark /> : <Download />}
          {success}
        </div>
      )}
      {drag && (
        <div className="drop">
          <UploadCloud /> Drop PDF to open
        </div>
      )}
      {notice && (
        <div className="notice" role="alert">
          <FileUp />
          {notice}
          <button aria-label="Dismiss" onClick={() => notify("")}>
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
