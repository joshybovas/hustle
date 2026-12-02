import { useRef, useState } from "react";
import { normalize, useStore } from "../../lib/store";
import type { State, Theme } from "../../lib/types";
import { IS_WOMEN } from "../../lib/variant";
import { timeLabel } from "../../lib/date";
import { LANGUAGES, isLang, t } from "../../lib/i18n";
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
        setError(t("That file is not a Hustle backup."));
        return;
      }
      setPending(next);
    } catch {
      setError(t("That file could not be read."));
    }
  };

  return (
    <div className="screen settings-screen">
      <div className="brand-row">
        <Logo />
      </div>

      <header className="page-head">
        <div>
          <h1 className="page-title">{t("Settings")}</h1>
          <p className="card-sub">{t("Everything stays on this computer")}</p>
        </div>
      </header>

      <NavRow />

      <section className="card settings-card">
        <h2 className="section-title">{t("Reminders")}</h2>
        <div className="setting-row">
          <div>
            <p className="row-label">{t("Daily reminder")}</p>
            <p className="card-sub">{t("One notification a day, listing what is still open")}</p>
          </div>
          <Toggle
            checked={state.settings.reminderEnabled}
            onChange={(next) =>
              actions.patchSettings(
                next ? { reminderEnabled: true, startAtLogin: true } : { reminderEnabled: false },
              )
            }
            label={t("Daily reminder")}
          />
        </div>
        <div className="setting-row">
          <div>
            <p className="row-label">{t("Reminder time")}</p>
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
            <p className="row-label">{t("Start at login")}</p>
            {state.settings.reminderEnabled && !state.settings.startAtLogin ? (
              <p className="card-sub">
                {t("Reminders only fire while Hustle is running.")}
              </p>
            ) : null}
          </div>
          <Toggle
            checked={state.settings.startAtLogin}
            onChange={(next) => actions.patchSettings({ startAtLogin: next })}
            label={t("Start at login")}
          />
        </div>
      </section>

      <section className="card settings-card">
        <h2 className="section-title">{t("Language")}</h2>
        <div className="setting-row">
          <div>
            <p className="row-label">{t("App language")}</p>
          </div>
          <select
            className="input select-input"
            aria-label={t("App language")}
            value={isLang(state.settings.language) ? state.settings.language : "en"}
            onChange={(e) => actions.patchSettings({ language: e.target.value })}
          >
            {LANGUAGES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {IS_WOMEN ? (
        <section className="card settings-card">
          <h2 className="section-title">{t("Appearance")}</h2>
          <div className="setting-row">
            <div>
              <p className="row-label">{t("Theme")}</p>
            </div>
          </div>
          <div className="theme-swatches" role="radiogroup" aria-label={t("Theme")}>
            {THEMES.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={state.settings.theme === option.id}
                className="theme-swatch"
                data-theme={option.id}
                data-active={state.settings.theme === option.id}
                onClick={() => actions.patchSettings({ theme: option.id })}
              >
                <span className="theme-dot" aria-hidden="true">
                  <i />
                </span>
                {t(option.label)}
              </button>
            ))}
          </div>
          <div className="setting-row">
            <div>
              <p className="row-label">{t("Reduce effects")}</p>
            </div>
            <Toggle
              checked={state.settings.reduceEffects}
              onChange={(next) => actions.patchSettings({ reduceEffects: next })}
              label={t("Reduce effects")}
            />
          </div>
        </section>
      ) : null}

      <section className="card settings-card">
        <h2 className="section-title">{t("Your why")}</h2>
        <textarea
          className="input textarea"
          rows={3}
          maxLength={140}
          value={why}
          placeholder={t("One short sentence")}
          aria-label={t("Your why")}
          onChange={(e) => setWhy(e.target.value)}
          onBlur={() => actions.patchSettings({ why: why.trim() })}
        />
        <p className="card-sub">{t("Appears on the dashboard only when discipline slips")}</p>
      </section>

      <section className="card settings-card">
        <h2 className="section-title">{t("Backup")}</h2>
        <div className="setting-row">
          <div>
            <p className="row-label">{t("Export backup")}</p>
            <p className="card-sub">{t("A JSON file of habits, marks, moods and settings")}</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={exportBackup}>
            {t("Export")}
          </button>
        </div>

        {IS_WOMEN && state.settings.divineEnabled ? (
          <div className="setting-row">
            <div>
              <p className="row-label">{t("Include Divine")}</p>
            </div>
            <Toggle
              checked={includeDivine}
              onChange={setIncludeDivine}
              label={t("Include Divine data in backup")}
            />
          </div>
        ) : null}

        <div className="setting-row">
          <div>
            <p className="row-label">{t("Import backup")}</p>
            <p className="card-sub">{t("Replaces everything after confirmation")}</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            {t("Choose file")}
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
        <h2 className="section-title">{t("Setup")}</h2>
        <div className="setting-row">
          <div>
            <p className="row-label">{t("Replay setup")}</p>
            <p className="card-sub">{t("Keeps your habits and history")}</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => actions.replaySetup()}>
            {t("Replay")}
          </button>
        </div>

        {IS_WOMEN ? (
          <div className="setting-row">
            <div>
              <p className="row-label">{t("Divine")}</p>
              <p className="card-sub">{t("Cycle tracking, separate from habits and scores")}</p>
            </div>
            <Toggle
              checked={state.settings.divineEnabled}
              onChange={(next) => actions.patchSettings({ divineEnabled: next })}
              label={t("Divine")}
            />
          </div>
        ) : null}
      </section>

      <Modal open={timeOpen} onClose={() => setTimeOpen(false)} labelledBy="reminder-title" width={380}>
        <h2 className="modal-title" id="reminder-title">
          {t("Reminder time")}
        </h2>
        <TimeWheel value={draftTime} onChange={setDraftTime} />
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet" onClick={() => setTimeOpen(false)}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              actions.patchSettings({ reminderTime: draftTime });
              setTimeOpen(false);
            }}
          >
            {t("Save")}
          </button>
        </div>
      </Modal>

      <Modal open={!!pending} onClose={() => setPending(null)} labelledBy="import-title">
        <h2 className="modal-title" id="import-title">
          {t("Replace everything?")}
        </h2>
        <p className="modal-text">
          {t("Importing replaces your habits, marks, moods and settings with the backup.")}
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
            {t("Replace")}
          </button>
        </div>
      </Modal>
    </div>
  );
}
