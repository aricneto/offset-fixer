import { useLayoutEffect, useRef, useState } from "react";
import { Bookmark, Trash2, X } from "lucide-react";
import { editProfiles, type Profile } from "./profiles";
import "./profiles.css";

interface Props {
  current?: Omit<Profile, "name">;
  profiles: Profile[];
  update: (next: Profile[]) => void;
  restore: (item: Profile) => void;
  close: () => void;
}

/** Review the physical correction and page selection before saving or applying it. */
function Summary({ settings }: { settings: Omit<Profile, "name"> }) {
  const { offset, scope, paper, flip } = settings;
  return (
    <div className="summary">
      <span>
        {paper} · {flip} · {scope} pages
      </span>
      <span>
        X {offset.x} mm · Y {offset.y} mm · {offset.angle}°
      </span>
    </div>
  );
}

/** Mount a native modal for either a new name or the saved list. Deleting
 * requires a second action and never changes the current document. */
export function ProfileDialog({
  current,
  profiles,
  update,
  restore,
  close,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [error, report] = useState("");
  const [removing, confirm] = useState<string>();
  useLayoutEffect(() => {
    ref.current?.showModal();
  }, []);
  function change(action: Parameters<typeof editProfiles>[0]) {
    try {
      const next = editProfiles(action);
      update(next);
      report("");
      confirm(undefined);
      if ("add" in action || !next.length) close();
    } catch (e) {
      report(
        e instanceof Error ? e.message : "Unable to change saved calibrations.",
      );
    }
  }
  return (
    <dialog
      ref={ref}
      className="profiles"
      aria-labelledby="profileTitle"
      onCancel={close}
    >
      <div className="row">
        <h2 id="profileTitle">
          {current ? "Save calibration" : "Saved calibrations"}
        </h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {current ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            change({ add: { ...current, name } });
          }}
        >
          <label>
            Calibration name
            <input
              autoFocus
              required
              maxLength={60}
              value={name}
              placeholder="e.g. Office printer"
              onChange={(e) => {
                setName(e.target.value);
                report("");
              }}
            />
          </label>
          <Summary settings={current} />
          <p>Saved in this browser on this device.</p>
          <button className="primary" disabled={!name.trim()}>
            <Bookmark />
            Save
          </button>
        </form>
      ) : (
        profiles.map((item) => (
          <div key={item.name} className="profile">
            <div className="row">
              <strong>{item.name}</strong>
              <button
                className="remove"
                aria-label={"Delete " + item.name}
                onClick={() => confirm(item.name)}
              >
                <Trash2 />
              </button>
            </div>
            <Summary settings={item} />
            {removing === item.name ? (
              <div className="row">
                <button onClick={() => confirm(undefined)}>Cancel</button>
                <button
                  className="outline"
                  onClick={() => change({ remove: item.name })}
                >
                  Confirm delete
                </button>
              </div>
            ) : (
              <button className="outline" onClick={() => restore(item)}>
                Apply calibration
              </button>
            )}
          </div>
        ))
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
