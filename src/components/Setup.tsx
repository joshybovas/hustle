import { useEffect, useState, type KeyboardEvent } from "react";
import { ArrowLeft, Check, Plus, X } from "lucide-react";
import { useStore, type DraftHabit } from "../lib/store";
import { MAX_HABITS, PRESETS } from "../lib/presets";
import { IS_WOMEN } from "../lib/variant";
import { WEEKDAY_LETTERS, WEEKDAY_LONG, WEEK_ORDER } from "../lib/date";
import { notificationState, requestNotifications } from "../lib/native";
import type { Theme } from "../lib/types";
import { TimeWheel } from "./TimePicker";
import { Toggle } from "./ui";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

const GREETINGS = ["Hello", "Hola", "Bonjour", "Ciao", "Hallo", "こんにちは"];

const THEMES: { id: Theme; label: string }[] = [
  { id: "blush", label: "Blush" },
  { id: "lavender", label: "Lavender" },
  { id: "sage", label: "Sage" },
  { id: "darkRose", label: "Dark rose" },
];

type Step = "hello" | "name" | "look" | "habits" | "schedule" | "reminder" | "why" | "ready";

const STEPS: Step[] = IS_WOMEN
  ? ["hello", "name", "look", "habits", "schedule", "reminder", "why", "ready"]
  : ["hello", "name", "habits", "schedule", "reminder", "why", "ready"];

export function Setup() {
  const { state, actions } = useStore();

  const [index, setIndex] = useState(0);
  const step = STEPS[index];

  const [word, setWord] = useState(0);
  const [name, setName] = useState(state.name);
  const [theme, setTheme] = useState<Theme>(state.settings.theme);
  const [draft, setDraft] = useState<DraftHabit[]>(() =>
    state.habits
      .filter((h) => !h.archived)
      .map((h) => ({
        name: h.name,
        icon: h.icon,
        days: h.schedule[h.schedule.length - 1]?.days ?? ALL_DAYS,
      })),
  );
  const [custom, setCustom] = useState("");
  const [reminderTime, setReminderTime] = useState(state.settings.reminderTime);
  const [why, setWhy] = useState(state.settings.why);
  const [startAtLogin, setStartAtLogin] = useState(state.settings.startAtLogin);
  const [permission, setPermission] = useState(() => notificationState());

  useEffect(() => {
    if (step !== "hello") return;
    const id = window.setInterval(() => setWord((w) => (w + 1) % GREETINGS.length), 1700);
    return () => window.clearInterval(id);
  }, [step]);

  const next = () => setIndex((i) => Math.min(STEPS.length - 1, i + 1));
  const back = () => setIndex((i) => Math.max(0, i - 1));

  const addPreset = (presetName: string, icon: string) => {
    setDraft((prev) => {
      if (prev.some((h) => h.name.toLowerCase() === presetName.toLowerCase())) {
        return prev.filter((h) => h.name.toLowerCase() !== presetName.toLowerCase());
      }
      if (prev.length >= MAX_HABITS) return prev;
      return [...prev, { name: presetName, icon, days: ALL_DAYS }];
    });
  };

  const addCustom = () => {
    const value = custom.trim();
    if (!value) return;
    setDraft((prev) => {
      if (prev.length >= MAX_HABITS) return prev;
      if (prev.some((h) => h.name.toLowerCase() === value.toLowerCase())) return prev;
      return [...prev, { name: value, icon: "star", days: ALL_DAYS }];
    });
    setCustom("");
  };

  const toggleDay = (habitName: string, day: number) => {
    setDraft((prev) =>
      prev.map((h) => {
        if (h.name !== habitName) return h;
        const has = h.days.includes(day);
        const days = has ? h.days.filter((d) => d !== day) : [...h.days, day].sort();
        return { ...h, days: days.length ? days : h.days };
      }),
    );
  };

  const finish = () => {
    actions.finishSetup({
      name,
      habits: draft,
      reminderTime,
      why,
      startAtLogin,
      theme,
      replay: state.habits.length > 0,
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter") return;
    const target = e.target as HTMLElement;
    if (["TEXTAREA", "BUTTON", "INPUT"].includes(target.tagName) && target.tagName === "TEXTAREA") return;
    if (target.tagName === "BUTTON") return;
    e.preventDefault();
    if (step === "ready") finish();
    else next();
  };

  return (
    <div className="setup" data-variant={IS_WOMEN ? "women" : "men"} onKeyDown={onKeyDown}>
      <div className="setup-top">
        {index > 0 ? (
          <button type="button" className="btn btn-quiet setup-back" onClick={back}>
            <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
            Back
          </button>
        ) : (
          <span />
        )}
        <span className="setup-count tabular">
          {index + 1} / {STEPS.length}
        </span>
      </div>

      <div className="setup-stage" key={step}>
        {step === "hello" ? (
          <div className="setup-center">
            <h1 className="hello-word" key={word}>
              {GREETINGS[word]}
            </h1>
            <p className="setup-sub">A month of habits, in one grid.</p>
            <button type="button" className="btn btn-primary btn-lg" onClick={next}>
              Get started
            </button>
          </div>
        ) : null}

        {step === "name" ? (
          <div className="setup-center">
            <h1 className="setup-title">What should we call you?</h1>
            <input
              className="input input-lg setup-name"
              value={name}
              maxLength={32}
              placeholder="Your name"
              aria-label="Your name"
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
            <p className="setup-hint">Optional. Without it, greetings drop the name.</p>
          </div>
        ) : null}

        {step === "look" ? (
          <div className="setup-col">
            <h1 className="setup-title">Choose your look</h1>
            <div className="theme-swatches" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={theme === t.id}
                  className="theme-swatch"
                  data-theme={t.id}
                  data-active={theme === t.id}
                  onClick={() => setTheme(t.id)}
                >
                  <span className="theme-dot" aria-hidden="true">
                    <i />
                  </span>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="look-preview" data-theme={theme}>
              <div className="lp-card">
                <span className="lp-title">Today</span>
                <div className="lp-cells">
                  {Array.from({ length: 9 }, (_, i) => (
                    <i key={i} data-done={i % 3 === 0} />
                  ))}
                </div>
              </div>
            </div>
            <p className="setup-hint">You can change this any time in Settings.</p>
          </div>
        ) : null}

        {step === "habits" ? (
          <div className="setup-col">
            <h1 className="setup-title">Which habits matter?</h1>
            <p className="setup-hint">Pick a few, or write your own. Up to twelve.</p>

            <div className="preset-chips">
              {PRESETS.map((p) => {
                const active = draft.some((h) => h.name.toLowerCase() === p.name.toLowerCase());
                return (
                  <button
                    key={p.name}
                    type="button"
                    className="preset-chip"
                    data-active={active}
                    aria-pressed={active}
                    onClick={() => addPreset(p.name, p.icon)}
                  >
                    {active ? <Check size={13} strokeWidth={1.5} aria-hidden="true" /> : <Plus size={13} strokeWidth={1.5} aria-hidden="true" />}
                    {p.name}
                  </button>
                );
              })}
            </div>

            <div className="custom-row">
              <input
                className="input"
                value={custom}
                maxLength={48}
                placeholder="Your own habit"
                aria-label="Your own habit"
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.stopPropagation();
                    addCustom();
                  }
                }}
              />
              <button type="button" className="btn btn-secondary" onClick={addCustom} disabled={!custom.trim()}>
                Add
              </button>
            </div>

            {draft.length ? (
              <ul className="setup-habit-list">
                {draft.map((h) => (
                  <li key={h.name} className="setup-habit">
                    <span>{h.name}</span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove ${h.name}`}
                      onClick={() => setDraft((prev) => prev.filter((x) => x.name !== h.name))}
                    >
                      <X size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="setup-count-inline tabular">{draft.length}/{MAX_HABITS}</p>
          </div>
        ) : null}

        {step === "schedule" ? (
          <div className="setup-col">
            <h1 className="setup-title">When do they happen?</h1>
            <p className="setup-hint">Every day by default. Narrow any habit to certain weekdays.</p>
            {draft.length === 0 ? (
              <p className="empty-sub">No habits yet. You can add them from the dashboard.</p>
            ) : (
              <ul className="schedule-list">
                {draft.map((h) => (
                  <li key={h.name} className="schedule-row">
                    <span className="schedule-name">{h.name}</span>
                    <div className="day-chips" role="group" aria-label={`${h.name} days`}>
                      {WEEK_ORDER.map((d) => (
                        <button
                          key={d}
                          type="button"
                          className="day-chip"
                          data-active={h.days.includes(d)}
                          aria-pressed={h.days.includes(d)}
                          aria-label={WEEKDAY_LONG[d]}
                          onClick={() => toggleDay(h.name, d)}
                        >
                          {WEEKDAY_LETTERS[d]}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {step === "reminder" ? (
          <div className="setup-col">
            <h1 className="setup-title">When should we nudge you?</h1>
            <p className="setup-hint">One notification a day, listing what is still open.</p>
            <TimeWheel value={reminderTime} onChange={setReminderTime} />
            <div className="reminder-perm">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => setPermission(await requestNotifications())}
                disabled={permission === "granted" || permission === "denied"}
              >
                {permission === "granted"
                  ? "Notifications allowed"
                  : permission === "denied"
                    ? "Notifications blocked"
                    : "Allow notifications"}
              </button>
              <p className="setup-hint">
                Reminders only fire while Hustle is running. If notifications are blocked, the
                dashboard lists what is open instead.
              </p>
            </div>
          </div>
        ) : null}

        {step === "why" ? (
          <div className="setup-col">
            <h1 className="setup-title">Why are you starting?</h1>
            <p className="setup-hint">One short sentence. It appears only when discipline slips.</p>
            <textarea
              className="input textarea"
              value={why}
              maxLength={140}
              rows={3}
              autoFocus
              placeholder="Because I want to feel steady."
              aria-label="Your why"
              onChange={(e) => setWhy(e.target.value)}
            />
          </div>
        ) : null}

        {step === "ready" ? (
          <div className="setup-col setup-ready">
            <h1 className="setup-title">You're ready</h1>
            <p className="setup-hint">
              {draft.length
                ? `${draft.length} ${draft.length === 1 ? "habit" : "habits"} ready for today.`
                : "Add habits whenever you want from the dashboard."}
            </p>
            <div className="ready-row">
              <div>
                <p className="row-label">Start at login</p>
                <p className="setup-hint">Off by default. You can change this in Settings.</p>
              </div>
              <Toggle checked={startAtLogin} onChange={setStartAtLogin} label="Start at login" />
            </div>
            <button type="button" className="btn btn-primary btn-lg" onClick={finish}>
              Open dashboard
            </button>
          </div>
        ) : null}
      </div>

      {step !== "hello" && step !== "ready" ? (
        <div className="setup-footer">
          <button type="button" className="btn btn-primary" onClick={next}>
            Continue
          </button>
        </div>
      ) : null}
    </div>
  );
}
