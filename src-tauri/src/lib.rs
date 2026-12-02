//! Hustle desktop shell.
//!
//! The web UI owns every product rule; this side only does the things a web
//! page cannot: the JSON file in the app data folder, the tray icon, native
//! notifications, the reminder timer, start-at-login and window state.

use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;

use chrono::{Local, Timelike};
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
use serde::{Deserialize, Serialize};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, WindowEvent};
use tauri_plugin_notification::NotificationExt;

/* ------------------------------------------------------------------ state */

#[derive(Default)]
struct ReminderState {
    /// Local time in HH:MM, empty when there is nothing to send.
    time: String,
    /// Names of the habits still open today.
    body: String,
    /// Last day a notification was sent, so a time only fires once a day.
    fired_on: String,
}

struct Reminder(Mutex<ReminderState>);

/// Everything is stored in logical pixels, so moving between a Retina Mac
/// and a scaled Windows display cannot inflate the window.
#[derive(Clone, Serialize, Deserialize)]
struct WindowState {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    maximized: bool,
}

/// The last size and place of the un-maximised window, kept while it runs so
/// quitting from a maximised window still remembers a sane restore size.
struct WindowMemory(Mutex<Option<WindowState>>);

const MIN_WIDTH: f64 = 960.0;
const MIN_HEIGHT: f64 = 620.0;
const DEFAULT_WIDTH: f64 = 1160.0;
const DEFAULT_HEIGHT: f64 = 730.0;
/// Breathing room between the window and the edge of the screen.
const EDGE: f64 = 48.0;

/* ---------------------------------------------------------------- storage */

fn data_file(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(dir.join(name))
}

/// The day a reminder last went out. Kept on disk so restarting Hustle inside
/// the ninety-minute catch-up window does not send the same nudge twice.
#[derive(Serialize, Deserialize, Default)]
struct FiredOn {
    fired_on: String,
}

fn read_fired_on(app: &AppHandle) -> String {
    let Ok(path) = data_file(app, "reminder.json") else {
        return String::new();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return String::new();
    };
    serde_json::from_str::<FiredOn>(&raw)
        .map(|fired| fired.fired_on)
        .unwrap_or_default()
}

fn write_fired_on(app: &AppHandle, day: &str) {
    let Ok(path) = data_file(app, "reminder.json") else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(text) = serde_json::to_string(&FiredOn {
        fired_on: day.to_string(),
    }) {
        let _ = fs::write(path, text);
    }
}

#[tauri::command]
fn load_state(app: AppHandle) -> Option<String> {
    let path = data_file(&app, "hustle.json").ok()?;
    fs::read_to_string(path).ok()
}

/// Writes to a temporary file first, then swaps it in. A crash mid-write
/// leaves the previous file intact.
#[tauri::command]
fn save_state(app: AppHandle, json: String) -> Result<(), String> {
    let path = data_file(&app, "hustle.json")?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    // Windows refuses to rename over an existing file.
    let _ = fs::remove_file(&path);
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn set_reminder(app: AppHandle, state: tauri::State<'_, Reminder>, time: String, body: String) {
    let Ok(mut guard) = state.0.lock() else {
        return;
    };
    if guard.time != time {
        guard.fired_on.clear();
        // A new time is a new chance to fire today, so the day kept on disk
        // has to forget the old one too.
        write_fired_on(&app, "");
    }
    guard.time = time;
    guard.body = body;
}

/* --------------------------------------------------------------- window */

fn read_window_state(app: &AppHandle) -> Option<WindowState> {
    let path = data_file(app, "window.json").ok()?;
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

fn write_window_state(app: &AppHandle, state: &WindowState) {
    let Ok(path) = data_file(app, "window.json") else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(text) = serde_json::to_string(state) {
        let _ = fs::write(path, text);
    }
}

/// Where the window is right now, in logical pixels.
fn geometry(win: &tauri::WebviewWindow) -> Option<WindowState> {
    let scale = win.scale_factor().ok()?;
    let position = win.outer_position().ok()?;
    let size = win.outer_size().ok()?;
    Some(WindowState {
        x: position.x as f64 / scale,
        y: position.y as f64 / scale,
        width: size.width as f64 / scale,
        height: size.height as f64 / scale,
        maximized: win.is_maximized().unwrap_or(false),
    })
}

fn remember_window(app: &AppHandle) {
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    // While maximised the reported size is the whole screen, so the memory
    // keeps the last ordinary size instead.
    if win.is_maximized().unwrap_or(false) {
        return;
    }
    let Some(state) = geometry(&win) else {
        return;
    };
    if let Some(memory) = app.try_state::<WindowMemory>() {
        if let Ok(mut slot) = memory.0.lock() {
            *slot = Some(state);
        }
    }
}

fn save_window_state(app: &AppHandle) {
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    let maximized = win.is_maximized().unwrap_or(false);
    let remembered = app
        .try_state::<WindowMemory>()
        .and_then(|memory| memory.0.lock().ok().and_then(|slot| slot.clone()));

    let state = if maximized {
        remembered.map(|mut state| {
            state.maximized = true;
            state
        })
    } else {
        geometry(&win)
    };

    if let Some(state) = state {
        write_window_state(app, &state);
    }
}

/// Work areas of every screen, in logical pixels: x, y, width, height.
fn work_areas(app: &AppHandle) -> Vec<(f64, f64, f64, f64)> {
    let mut areas = Vec::new();
    if let Ok(monitors) = app.available_monitors() {
        for monitor in monitors {
            let scale = monitor.scale_factor();
            let area = monitor.work_area();
            areas.push((
                area.position.x as f64 / scale,
                area.position.y as f64 / scale,
                area.size.width as f64 / scale,
                area.size.height as f64 / scale,
            ));
        }
    }
    areas
}

/// True when enough of the saved window still lands on a screen.
fn still_on_screen(areas: &[(f64, f64, f64, f64)], state: &WindowState) -> bool {
    let area = state.width * state.height;
    if area <= 0.0 {
        return false;
    }
    areas.iter().any(|(ax, ay, aw, ah)| {
        let overlap_w = (state.x + state.width).min(ax + aw) - state.x.max(*ax);
        let overlap_h = (state.y + state.height).min(ay + ah) - state.y.max(*ay);
        overlap_w > 0.0 && overlap_h > 0.0 && (overlap_w * overlap_h) / area >= 0.4
    })
}

fn restore_window(app: &AppHandle) {
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    let areas = work_areas(app);

    let placed = read_window_state(app)
        .filter(|state| still_on_screen(&areas, state))
        .map(|state| {
            // Never larger than the screen it is meant for, and never smaller
            // than the layout can handle.
            let (ax, ay, aw, ah) = areas
                .iter()
                .copied()
                .find(|(ax, ay, aw, ah)| {
                    let cx = state.x + state.width / 2.0;
                    let cy = state.y + state.height / 2.0;
                    cx >= *ax && cx <= ax + aw && cy >= *ay && cy <= ay + ah
                })
                .or_else(|| areas.first().copied())
                .unwrap_or((0.0, 0.0, 1280.0, 800.0));
            let width = state.width.min(aw).max(MIN_WIDTH.min(aw));
            let height = state.height.min(ah).max(MIN_HEIGHT.min(ah));
            let x = state.x.clamp(ax - width + 120.0, ax + aw - 120.0);
            let y = state.y.clamp(ay - height + 80.0, ay + ah - 80.0);
            (width, height, x, y, state.maximized)
        });

    match placed {
        Some((width, height, x, y, maximized)) => {
            let _ = win.set_size(LogicalSize::new(width, height));
            let _ = win.set_position(LogicalPosition::new(x, y));
            if maximized {
                let _ = win.maximize();
            }
        }
        None => {
            // First launch, or the saved spot is on a screen that is gone:
            // open at a standard size, centred, and never bigger than the
            // display it is on.
            let (ax, ay, aw, ah) = areas
                .first()
                .copied()
                .unwrap_or((0.0, 0.0, 1280.0, 800.0));
            let width = DEFAULT_WIDTH.min(aw - EDGE).max(MIN_WIDTH.min(aw - 8.0));
            let height = DEFAULT_HEIGHT.min(ah - EDGE).max(MIN_HEIGHT.min(ah - 8.0));
            let _ = win.set_min_size(Some(LogicalSize::new(
                MIN_WIDTH.min(aw - 8.0),
                MIN_HEIGHT.min(ah - 8.0),
            )));
            let _ = win.set_size(LogicalSize::new(width, height));
            let _ = win.set_position(LogicalPosition::new(
                ax + (aw - width) / 2.0,
                ay + (ah - height) / 2.0,
            ));
        }
    }

    if let Some(state) = geometry(&win) {
        if let Some(memory) = app.try_state::<WindowMemory>() {
            if let Ok(mut slot) = memory.0.lock() {
                *slot = Some(WindowState {
                    maximized: false,
                    ..state
                });
            }
        }
    }
    let _ = win.show();
}

fn show_main(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

/* ------------------------------------------------------------------ tray */

fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open Hustle", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &quit])?;

    let mut builder = TrayIconBuilder::with_id("hustle");
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder
        .menu(&menu)
        .show_menu_on_left_click(false)
        .tooltip("Hustle")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "quit" => {
                save_window_state(app);
                app.exit(0);
            }
            "open" => show_main(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        })
        .build(app)?;

    Ok(())
}

/* ------------------------------------------------------------ reminder */

fn spawn_reminder(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(20));

        let (time, body) = {
            let state = app.state::<Reminder>();
            let guard = match state.0.lock() {
                Ok(guard) => guard,
                Err(_) => continue,
            };
            // Clone before the guard and `state` drop at the end of the block.
            let snapshot = (guard.time.clone(), guard.body.clone());
            snapshot
        };
        if time.is_empty() || body.is_empty() {
            continue;
        }

        let now = Local::now();
        let now_minutes = now.hour() as i64 * 60 + now.minute() as i64;
        // Fire for up to 90 minutes after the chosen time, so a sleeping or
        // closed app still gets today's reminder once it wakes up.
        let Some((hour_text, minute_text)) = time.split_once(':') else {
            continue;
        };
        let (Ok(want_h), Ok(want_m)) = (
            hour_text.parse::<i64>(),
            minute_text.parse::<i64>(),
        ) else {
            continue;
        };
        let want_minutes = want_h * 60 + want_m;
        if now_minutes < want_minutes || now_minutes - want_minutes > 90 {
            continue;
        }

        let today = now.format("%Y-%m-%d").to_string();
        {
            let state = app.state::<Reminder>();
            let Ok(mut guard) = state.0.lock() else {
                continue;
            };
            if guard.fired_on == today {
                continue;
            }
            guard.fired_on = today.clone();
        }
        write_fired_on(&app, &today);

        if let Err(err) = app
            .notification()
            .builder()
            .title("Hustle")
            .body(format!("Still open: {body}"))
            .show()
        {
            // Only reachable when the OS refuses the toast (for example an
            // unpackaged build without a registered app id).
            eprintln!("reminder notification failed: {err}");
        }
    });
}

/* ------------------------------------------------------------ autostart */

#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let id = app.config().identifier.clone();

    #[cfg(target_os = "windows")]
    {
        let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
        // CREATE_NO_WINDOW: `reg` is a console program and would otherwise
        // flash a command prompt every time the setting is written.
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        if enabled {
            let quoted = format!("\"{}\"", exe.display());
            let status = std::process::Command::new("reg")
                .args([
                    "add", key, "/v", &id, "/t", "REG_SZ", "/d", &quoted, "/f",
                ])
                .creation_flags(CREATE_NO_WINDOW)
                .status()
                .map_err(|e| e.to_string())?;
            if !status.success() {
                return Err("Could not add the login item".into());
            }
        } else {
            let _ = std::process::Command::new("reg")
                .args(["delete", key, "/v", &id, "/f"])
                .creation_flags(CREATE_NO_WINDOW)
                .status();
        }
    }

    #[cfg(target_os = "macos")]
    {
        let home = std::env::var("HOME").map_err(|e| e.to_string())?;
        let dir = PathBuf::from(home).join("Library").join("LaunchAgents");
        let file = dir.join(format!("{id}.plist"));
        if enabled {
            fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            let plist = format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
                 <!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n\
                 <plist version=\"1.0\">\n<dict>\n  <key>Label</key>\n  <string>{id}</string>\n\
                 <key>ProgramArguments</key>\n  <array><string>{}</string></array>\n\
                 <key>RunAtLoad</key><true/>\n</dict>\n</plist>\n",
                exe.display()
            );
            fs::write(&file, plist).map_err(|e| e.to_string())?;
        } else {
            let _ = fs::remove_file(&file);
        }
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = (app, exe, enabled);
    }

    Ok(())
}

/* ------------------------------------------------------------------ run */

pub fn run() {
    tauri::Builder::default()
        // Must be registered first: a second launch focuses the running app
        // instead of opening another copy.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main(app);
        }))
        .plugin(tauri_plugin_notification::init())
        .manage(Reminder(Mutex::new(ReminderState::default())))
        .manage(WindowMemory(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![
            load_state,
            save_state,
            set_reminder,
            set_autostart
        ])
        .setup(|app| {
            // A reminder sent before a restart still counts for that day.
            if let Ok(mut guard) = app.state::<Reminder>().0.lock() {
                guard.fired_on = read_fired_on(app.handle());
            }
            restore_window(app.handle());
            build_tray(app)?;
            spawn_reminder(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                save_window_state(window.app_handle());
                let _ = window.hide();
            }
            // Track an ordinary size and place as the user drags, so quitting
            // while maximised still leaves a sane window behind.
            WindowEvent::Resized(_) | WindowEvent::Moved(_) => {
                remember_window(window.app_handle());
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("failed to run Hustle");
}
