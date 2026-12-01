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
use tauri::{AppHandle, LogicalSize, Manager, PhysicalPosition, WindowEvent};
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

#[derive(Serialize, Deserialize)]
struct WindowState {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

/* ---------------------------------------------------------------- storage */

fn data_file(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(dir.join(name))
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
fn set_reminder(state: tauri::State<'_, Reminder>, time: String, body: String) {
    if let Ok(mut guard) = state.0.lock() {
        if guard.time != time {
            guard.fired_on.clear();
        }
        guard.time = time;
        guard.body = body;
    }
}

/* --------------------------------------------------------------- window */

fn save_window_state(app: &AppHandle) {
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    let (Ok(position), Ok(size)) = (win.outer_position(), win.outer_size()) else {
        return;
    };
    let state = WindowState {
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
    };
    if let Ok(path) = data_file(app, "window.json") {
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(text) = serde_json::to_string(&state) {
            let _ = fs::write(path, text);
        }
    }
}

fn restore_window(app: &AppHandle) {
    let Ok(path) = data_file(app, "window.json") else {
        return;
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return;
    };
    let Ok(state) = serde_json::from_str::<WindowState>(&raw) else {
        return;
    };
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    if state.width >= 960 && state.height >= 640 {
        let _ = win.set_size(LogicalSize::new(state.width as f64, state.height as f64));
    }
    let on_screen = state.x > -4000 && state.y > -4000 && state.x < 12000 && state.y < 12000;
    if on_screen {
        let _ = win.set_position(PhysicalPosition::new(state.x, state.y));
    }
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
            guard.fired_on = today;
        }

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
        .invoke_handler(tauri::generate_handler![
            load_state,
            save_state,
            set_reminder,
            set_autostart
        ])
        .setup(|app| {
            restore_window(app.handle());
            build_tray(app)?;
            spawn_reminder(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                save_window_state(window.app_handle());
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("failed to run Hustle");
}
