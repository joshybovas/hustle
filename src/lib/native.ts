import { invoke } from "@tauri-apps/api/core";
import { isPermissionGranted, requestPermission } from "@tauri-apps/plugin-notification";
import { inTauri } from "./storage";
import { pad2 } from "./format";

export type NotificationState = "granted" | "denied" | "default" | "unsupported";

export function notificationState(): NotificationState {
  if (inTauri) return "default";
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission as NotificationState;
}

/** Asks the OS (packaged app) or the browser what the current state is. */
export async function resolveNotificationState(): Promise<NotificationState> {
  if (inTauri) {
    try {
      return (await isPermissionGranted()) ? "granted" : "default";
    } catch {
      return "default";
    }
  }
  return notificationState();
}

export async function requestNotifications(): Promise<NotificationState> {
  if (inTauri) {
    try {
      if (await isPermissionGranted()) return "granted";
      const result = await requestPermission();
      return result === "granted" ? "granted" : "denied";
    } catch {
      return "default";
    }
  }
  if (!("Notification" in window)) return "unsupported";
  try {
    return (await Notification.requestPermission()) as NotificationState;
  } catch {
    return "denied";
  }
}

/** Grants OS permission before a reminder is armed, once per launch. */
export async function ensureNotifications(): Promise<NotificationState> {
  const current = await resolveNotificationState();
  if (current === "granted" || current === "unsupported") return current;
  return requestNotifications();
}

/** Sends the reminder schedule to the Rust timer. */
export async function pushReminder(time: string, body: string): Promise<void> {
  if (inTauri) {
    try {
      await invoke("set_reminder", { time, body });
    } catch (err) {
      console.error("set_reminder failed", err);
    }
    return;
  }
  browserReminder(time, body);
}

export async function pushAutostart(enabled: boolean): Promise<void> {
  if (!inTauri) return;
  try {
    await invoke("set_autostart", { enabled });
  } catch (err) {
    console.error("set_autostart failed", err);
  }
}

/* Browser-only reminder so the running preview behaves like the app. */
let browserTimer: number | null = null;
let lastFired = "";

function browserReminder(time: string, body: string): void {
  if (browserTimer !== null) {
    window.clearInterval(browserTimer);
    browserTimer = null;
  }
  if (!body) return;

  const tick = () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    const now = new Date();
    const key = `${now.toDateString()} ${time}`;
    if (`${pad2(now.getHours())}:${pad2(now.getMinutes())}` !== time) return;
    if (lastFired === key) return;
    lastFired = key;
    try {
      new Notification("Hustle", { body: `Still open: ${body}` });
    } catch {
      /* ignore */
    }
  };

  browserTimer = window.setInterval(tick, 20_000);
  tick();
}
