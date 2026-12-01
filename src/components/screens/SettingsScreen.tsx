import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { normalize, useStore } from "../../lib/store";
import type { State, Theme } from "../../lib/types";
import { IS_WOMEN } from "../../lib/variant";
import { timeLabel } from "../../lib/date";
import { TimeWheel } from "../TimePicker";
import { Modal } from "../Overlay";
import { Toggle } from "../ui";
import { Logo } from "../Logo";
import { NavRow } from "../NavRow";

const THEMES: { id: Theme; label: string }[] = [
  { id: "blush", label: "Blush" },
  { id: "lavender", label: "Lavender" },
  { id: "sage", label: "Sage" },
  { id: "darkRose", label: "Dark rose" },
];

export function SettingsScreen() {
  const { state, today, actions } = useStore();
  const [timeOpen, setTimeOpen] = useState(false);
  const [draftTime, setDraftTime] = useState(state.settings.reminderTime);
  const [why, setWhy] = useState(state.settings.why);
  const [includeDivine, setIncludeDivine] = useState(false);
  const [pending, setPending] = useState<State | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const exportBackup = () => {
    const payload: State = {
      ...state,
      cycles: IS_WOMEN && includeDivine ? state.cycles : [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hustle-backup-${today}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const readImport = async (file: File) => {
    setError("");
    try {
      const text = await file.text();
      const next = normalize(JSON.parse(text));
      if (!next) {
        setError("That file is not a Hustle backup.");
        return;
      }
      setPending(next);
    } catch {
      setError("That file could not be read.");
    }
  };

  return (
    <div className="screen settings-screen">
      <div className="brand-row">
        <Logo />
      </div>

      <header className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="card-sub">Everything stays on this computer</p>
        </div>
      </header>

      <NavRow />

      <section className="card settings-card">
        <h2 className="section-title">Reminders</h2>
        <div className="setting-row">
          <div>
            <p className="row-label">Reminder time</p>
            <p className="card-sub">One notification a day, listing what is still open</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setDraftTime(state.settings.reminderTime);
              setTimeOpen(true);
            }}
          >
            {timeLabel(state.settings.reminderTime)}
          </button>
        </div>
        <div className="setting-row">
          <div>
            <p className="row-label">Start at login</p>
            <p className="card-sub">Off by default</p>
          </div>
          <Toggle
            checked={state.settings.startAtLogin}
            onChange={(next) => actions.patchSettings({ startAtLogin: next })}
            label="Start at login"
          />
        </div>
      </section>

      {IS_WOMEN ? (
        <section className="card settings-card">
          <h2 className="section-title">Appearance</h2>
          <div className="setting-row">
            <div>
              <p className="row-label">Theme</p>
              <p className="card-sub">Accent and background tint</p>
            </div>
          </div>
          <div className="theme-swatches" role="radiogroup" aria-label="Theme">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={state.settings.theme === t.id}
                className="theme-swatch"
                data-theme={t.id}
                data-active={state.settings.theme === t.id}
                onClick={() => actions.patchSettings({ theme: t.id })}
              >
                <span className="theme-dot" aria-hidden="true">
                  <i />
                </span>
                {t.label}
              </button>
            ))}
          </div>
          <div className="setting-row">
            <div>
              <p className="row-label">Reduce effects</p>
              <p className="card-sub">Flat surfaces instead of blur</p>
            </div>
            <Toggle
              checked={state.settings.reduceEffects}
              onChange={(next) => actions.patchSettings({ reduceEffects: next })}
              label="Reduce effects"
            />
          </div>
        </section>
      ) : null}

      <section className="card settings-card">
        <h2 className="section-title">Your why</h2>
        <textarea
          className="input textarea"
          rows={3}
          maxLength={140}
          value={why}
          placeholder="One short sentence"
          aria-label="Your why"
          onChange={(e) => setWhy(e.target.value)}
          onBlur={() => actions.patchSettings({ why: why.trim() })}
        />
        <p className="card-sub">Appears on the dashboard only when discipline slips</p>
      </section>

      <section className="card settings-card">
        <h2 className="section-title">Backup</h2>
        <div className="setting-row">
          <div>
            <p className="row-label">Export backup</p>
            <p className="card-sub">A JSON file of habits, marks, moods and settings</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={exportBackup}>
            <Download size={15} strokeWidth={1.5} aria-hidden="true" />
            Export
          </button>
        </div>

        {IS_WOMEN && state.settings.divineEnabled ? (
          <div className="setting-row">
            <div>
              <p className="row-label">Include Divine</p>
              <p className="card-sub">Divine data is left out unless you include it</p>
            </div>
            <Toggle
              checked={includeDivine}
              onChange={setIncludeDivine}
              label="Include Divine data in backup"
            />
          </div>
        ) : null}

        <div className="setting-row">
          <div>
            <p className="row-label">Import backup</p>
            <p className="card-sub">Replaces everything after confirmation</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={15} strokeWidth={1.5} aria-hidden="true" />
            Choose file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readImport(file);
              e.target.value = "";
            }}
          />
        </div>
        {error ? <p className="field-hint error">{error}</p> : null}
      </section>

      <section className="card settings-card">
        <h2 className="section-title">Setup</h2>
        <div className="setting-row">
          <div>
            <p className="row-label">Replay setup</p>
            <p className="card-sub">Keeps your habits and history</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => actions.replaySetup()}>
            Replay
          </button>
        </div>

        {IS_WOMEN ? (
          <div className="setting-row">
            <div>
              <p className="row-label">Divine</p>
              <p className="card-sub">Cycle tracking, separate from habits and scores</p>
            </div>
            <Toggle
              checked={state.settings.divineEnabled}
              onChange={(next) => actions.patchSettings({ divineEnabled: next })}
              label="Divine"
            />
          </div>
        ) : null}
      </section>

      <Modal open={timeOpen} onClose={() => setTimeOpen(false)} labelledBy="reminder-title" width={380}>
        <h2 className="modal-title" id="reminder-title">
          Reminder time
        </h2>
        <TimeWheel value={draftTime} onChange={setDraftTime} />
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet" onClick={() => setTimeOpen(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              actions.patchSettings({ reminderTime: draftTime });
              setTimeOpen(false);
            }}
          >
            Save
          </button>
        </div>
      </Modal>

      <Modal open={!!pending} onClose={() => setPending(null)} labelledBy="import-title">
        <h2 className="modal-title" id="import-title">
          Replace everything?
        </h2>
        <p className="modal-text">
          Importing replaces your habits, marks, moods and settings with the backup.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet" onClick={() => setPending(null)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (pending) {
                actions.replaceAll({
                  ...pending,
                  cycles: pending.cycles.length ? pending.cycles : state.cycles,
                });
              }
              setPending(null);
            }}
          >
            Replace
          </button>
        </div>
      </Modal>
    </div>
  );
}
