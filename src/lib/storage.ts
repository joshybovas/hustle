import { invoke } from "@tauri-apps/api/core";

const LOCAL_KEY = "hustle.state.v1";

export const inTauri: boolean =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export async function loadRaw(): Promise<string | null> {
  if (inTauri) {
    try {
      return await invoke<string | null>("load_state");
    } catch (err) {
      console.error("load_state failed", err);
      return null;
    }
  }
  try {
    return localStorage.getItem(LOCAL_KEY);
  } catch {
    return null;
  }
}

export async function saveRaw(json: string): Promise<void> {
  if (inTauri) {
    try {
      await invoke("save_state", { json });
    } catch (err) {
      console.error("save_state failed", err);
    }
    return;
  }
  try {
    localStorage.setItem(LOCAL_KEY, json);
  } catch (err) {
    console.error("localStorage write failed", err);
  }
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(LOCAL_KEY);
  } catch {
    /* ignore */
  }
}
