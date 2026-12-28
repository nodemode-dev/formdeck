#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod browser_menu;
#[cfg(target_os = "linux")]
mod desktop_entry;
mod engine_start;
mod keep_awake;
mod reveal;
#[cfg(target_os = "linux")]
mod system_wayland;
mod titlebar;
mod ui_scale;
#[cfg(windows)]
mod win_job;

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

use tauri::{Emitter, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_updater::UpdaterExt;

struct Backend(Mutex<Option<CommandChild>>);
struct Pending(Mutex<Vec<String>>);
struct KeyScript(Mutex<String>);
struct Updating(Mutex<Option<(tauri_plugin_updater::Update, Vec<u8>, std::time::Instant)>>);

const UPDATE_CLOSE_WAIT: std::time::Duration = std::time::Duration::from_secs(120);

const FALLBACK_LOGICAL: (f64, f64) = (1323.0, 860.0);
const MIN_LOGICAL: (f64, f64) = (980.0, 640.0);
const SCREEN_FRACTION: f64 = 0.9;
const PRESENTER_LOGICAL: (f64, f64) = (1100.0, 700.0);
const CASCADE_LOGICAL: f64 = 28.0;
static NEXT_WINDOW: AtomicUsize = AtomicUsize::new(1);

#[cfg(target_os = "linux")]
const DESKTOP: desktop_entry::Spec = desktop_entry::Spec {
    id: "ai.nodemode.formdeck",
    name: "FormDeck",
    comment: "Presentations: templates, .pptx and .odp exchange, a presenter view, and agents that draft a deck from your material.",
    categories: "Office;Presentation;",
};

#[cfg(target_os = "linux")]
#[tauri::command]
fn desktop_entry_status(app: tauri::AppHandle, state: tauri::State<'_, desktop_entry::DesktopEntry>) -> desktop_entry::Status {
    desktop_entry::status(&app, &state, &DESKTOP)
}

#[cfg(target_os = "linux")]
#[tauri::command]
fn desktop_entry_set(app: tauri::AppHandle, on: bool) -> Result<desktop_entry::Outcome, String> {
    desktop_entry::set_enabled(&app, &DESKTOP, on)
}

#[cfg(not(target_os = "linux"))]
#[tauri::command]
fn desktop_entry_status() -> serde_json::Value {
    serde_json::json!({ "outcome": "none", "appimage": false, "enabled": false, "path": "" })
}

#[cfg(not(target_os = "linux"))]
#[tauri::command]
fn desktop_entry_set(on: bool) -> serde_json::Value {
    let _ = on;
    serde_json::json!({ "outcome": "none", "appimage": false, "enabled": false, "path": "" })
}

type EngineStep = Result<CommandEvent, Option<engine_start::Wait>>;

#[cfg(unix)]
fn stop_gently(pid: u32) -> bool {
    let signal = |name: &str| {
        std::process::Command::new("kill")
            .args([name, &pid.to_string()])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status()
            .is_ok_and(|status| status.success())
    };
    if !signal("-TERM") {
        return false;
    }
    for _ in 0..130 {
        std::thread::sleep(std::time::Duration::from_millis(50));
        if !signal("-0") {
            return true;
        }
    }
    false
}

fn kill_backend(handle: &tauri::AppHandle) {
    if let Some(child) = handle.state::<Backend>().0.lock().unwrap().take() {
        #[cfg(unix)]
        if stop_gently(child.pid()) {
            return;
        }
        #[cfg(windows)]
        win_job::end();
        let _ = child.kill();
    }
}

fn start_limit(late: &tauri::async_runtime::Sender<EngineStep>, limit: std::time::Duration, wait: Option<engine_start::Wait>) {
    let late = late.clone();
    std::thread::spawn(move || {
        std::thread::sleep(limit);
        let _ = late.blocking_send(Err(wait));
    });
}

fn engine_failed(handle: &tauri::AppHandle, failure: engine_start::Failure, tail: &engine_start::Tail) {
    let text = engine_start::message(&failure, &tail.lines(), engine_start::engine_log().as_deref());
    eprintln!("formdeck: {text}");
    if let Some(splash) = handle.get_webview_window("splash") {
        let _ = splash.hide();
    }
    handle
        .dialog()
        .message(text)
        .title(engine_start::APP)
        .kind(MessageDialogKind::Error)
        .blocking_show();
    close_splash(handle);
    kill_backend(handle);
    std::process::exit(1);
}

fn engine_gone(handle: &tauri::AppHandle, code: Option<i32>) {
    if handle.state::<Backend>().0.lock().unwrap().is_none() {
        return;
    }
    let app = engine_start::APP;
    let mut text = format!("{app}'s engine stopped while {app} was open, so changes can no longer be saved. Close {app} and open it again to go on.");
    if let Some(code) = code {
        text.push_str(&format!("\n\nThe engine's exit code: {code}"));
    }
    if let Some(path) = engine_start::engine_log() {
        text.push_str(&format!("\n\nThe engine's log: {}", path.display()));
    }
    eprintln!("{text}");
    let windows = handle.clone();
    handle
        .dialog()
        .message(text)
        .title(app)
        .kind(MessageDialogKind::Error)
        .buttons(MessageDialogButtons::OkCancelCustom(format!("Close {app}"), "Keep window open".into()))
        .show(move |close| {
            if close {
                for window in windows.webview_windows().into_values() {
                    let _ = window.close();
                }
            }
        });
}

fn close_splash(handle: &tauri::AppHandle) {
    if let Some(splash) = handle.get_webview_window("splash") {
        let _ = splash.close();
    }
}

fn openable(path: &std::path::Path) -> bool {
    path.is_file()
        && path
            .extension()
            .and_then(|ext| ext.to_str())
            .map(|ext| matches!(ext.to_ascii_lowercase().as_str(), "fdec" | "fsld" | "pptx" | "potx" | "ppsx" | "pptm" | "odp" | "otp"))
            .unwrap_or(false)
}

fn deck_window(handle: &tauri::AppHandle) -> Option<tauri::WebviewWindow> {
    handle.get_webview_window("main").or_else(|| {
        let mut decks: Vec<(usize, tauri::WebviewWindow)> = handle
            .webview_windows()
            .into_iter()
            .filter_map(|(label, window)| label.strip_prefix("deck-").and_then(|n| n.parse().ok()).map(|n| (n, window)))
            .collect();
        decks.sort_by_key(|(n, _)| *n);
        match decks.iter().position(|(_, window)| window.is_focused().unwrap_or(false)) {
            Some(at) => Some(decks.swap_remove(at).1),
            None => decks.pop().map(|(_, window)| window),
        }
    })
}

fn hand_over(handle: &tauri::AppHandle, paths: Vec<String>) {
    if paths.is_empty() {
        return;
    }
    match deck_window(handle) {
        Some(window) => {
            let list = serde_json::to_string(&paths).unwrap_or_else(|_| "[]".into());
            let _ = window.eval(&format!(
                "(function f(n){{if(window.__formdeckOpen)window.__formdeckOpen({list});else if(n<60)setTimeout(function(){{f(n+1)}},250)}})(0)"
            ));
            let _ = window.set_focus();
        }
        None => handle.state::<Pending>().0.lock().unwrap().extend(paths),
    }
}

fn check_for_updates(handle: tauri::AppHandle) {
    let configured = handle
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|updater| updater.get("pubkey"))
        .and_then(|key| key.as_str())
        .map_or(false, |key| !key.is_empty());
    if !configured {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let Ok(updater) = handle.updater() else { return };
        let Ok(Some(update)) = updater.check().await else { return };
        let install = handle
            .dialog()
            .message(format!("formdeck {} is available. Install it and restart?", update.version))
            .title("Update available")
            .buttons(MessageDialogButtons::OkCancel)
            .blocking_show();
        if !install {
            return;
        }
        let Ok(bytes) = update.download(|_, _| {}, || {}).await else { return };
        *handle.state::<Updating>().0.lock().unwrap() = Some((update, bytes, std::time::Instant::now()));
        for window in handle.webview_windows().into_values() {
            let _ = window.close();
        }
    });
}

fn install_after_close(handle: &tauri::AppHandle, api: &tauri::ExitRequestApi) {
    let Some((update, bytes, asked)) = handle.state::<Updating>().0.lock().unwrap().take() else {
        return;
    };
    if asked.elapsed() > UPDATE_CLOSE_WAIT {
        return;
    }
    api.prevent_exit();
    let handle = handle.clone();
    std::thread::spawn(move || {
        kill_backend(&handle);
        if update.install(bytes).is_ok() {
            handle.restart();
        }
        handle.exit(1);
    });
}

#[tauri::command]
fn keep_awake(window: tauri::WebviewWindow, on: bool) {
    keep_awake::set(window.app_handle(), window.label(), on);
}

fn loopback_url(raw: &str) -> Result<tauri::Url, String> {
    let url: tauri::Url = raw.parse().map_err(|_| format!("not a URL: {raw}"))?;
    let loopback = matches!(url.host_str(), Some("127.0.0.1") | Some("localhost"));
    if url.scheme() == "http" && loopback {
        Ok(url)
    } else {
        Err(format!("not a loopback URL: {raw}"))
    }
}

#[tauri::command]
fn system_fonts() -> Vec<String> {
    let mut db = fontdb::Database::new();
    db.load_system_fonts();
    let mut names: Vec<String> = db
        .faces()
        .flat_map(|face| face.families.iter().map(|(name, _)| name.trim().to_string()))
        .filter(|name| !name.is_empty() && !name.starts_with('.'))
        .collect();
    names.sort_by_key(|name| name.to_lowercase());
    names.dedup_by(|a, b| a.eq_ignore_ascii_case(b));
    names
}

#[tauri::command]
async fn open_window(app: tauri::AppHandle, window: tauri::WebviewWindow, url: String) -> Result<(), String> {
    let target = loopback_url(&url)?;
    let label = format!("deck-{}", NEXT_WINDOW.fetch_add(1, Ordering::SeqCst));
    let scale = window.scale_factor().unwrap_or(1.0);
    let (width, height) = window
        .inner_size()
        .map(|size| (size.width as f64 / scale, size.height as f64 / scale))
        .unwrap_or(FALLBACK_LOGICAL);
    let mut builder = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(target))
        .title("formdeck")
        .initialization_script(app.state::<KeyScript>().0.lock().unwrap().clone())
        .initialization_script(titlebar::script(&app))
        .initialization_script_for_all_frames(browser_menu::FRAMES)
        .decorations(titlebar::decorated(&app))
        .inner_size(width, height)
        .min_inner_size(MIN_LOGICAL.0, MIN_LOGICAL.1)
        .accept_first_mouse(true)
        .visible(reveal::BUILD_VISIBLE)
        .background_color(reveal::BACKGROUND);
    if let Ok(at) = window.outer_position() {
        builder = builder.position(at.x as f64 / scale + CASCADE_LOGICAL, at.y as f64 / scale + CASCADE_LOGICAL);
    }
    let built = builder.build().map_err(|e| e.to_string())?;
    reveal::conceal_extra(&built);
    Ok(())
}

#[tauri::command]
async fn open_presenter(app: tauri::AppHandle, window: tauri::WebviewWindow, url: String) -> Result<(), String> {
    let target = loopback_url(&url)?;
    let other = other_monitor(&app, &window);
    let label = format!("presenter-{}", window.label());
    if let Some(existing) = app.get_webview_window(&label) {
        existing.navigate(target).map_err(|e| e.to_string())?;
        if let Some(m) = &other {
            existing.set_position(tauri::Position::Physical(*m.position())).map_err(|e| e.to_string())?;
            existing.set_fullscreen(true).map_err(|e| e.to_string())?;
        }
        return existing.set_focus().map_err(|e| e.to_string());
    }
    let builder = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(target))
        .title("formdeck slide show")
        .initialization_script(app.state::<KeyScript>().0.lock().unwrap().clone());
    let builder = match &other {
        Some(m) => {
            let scale = m.scale_factor();
            let at = m.position();
            builder.position(at.x as f64 / scale, at.y as f64 / scale).fullscreen(true)
        }
        None => builder.inner_size(PRESENTER_LOGICAL.0, PRESENTER_LOGICAL.1).center(),
    };
    builder.build().map(|_| ()).map_err(|e| e.to_string())
}

fn other_monitor(app: &tauri::AppHandle, from: &tauri::WebviewWindow) -> Option<tauri::Monitor> {
    let here = from.current_monitor().ok().flatten()?;
    app.available_monitors().ok()?.into_iter().find(|m| m.position() != here.position())
}

#[tauri::command]
fn monitor_count(app: tauri::AppHandle) -> usize {
    app.available_monitors().map(|m| m.len()).unwrap_or(0)
}

#[tauri::command]
async fn swap_presenter(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<(), String> {
    let owner = window.label().strip_prefix("presenter-").map(str::to_string);
    let main = match owner {
        Some(owner) => app.get_webview_window(&owner).ok_or("no window for this slide show")?,
        None => window,
    };
    let show = app.get_webview_window(&format!("presenter-{}", main.label())).ok_or("no slide show window")?;
    let main_at = main.current_monitor().map_err(|e| e.to_string())?.ok_or("no monitor")?;
    let show_at = show.current_monitor().map_err(|e| e.to_string())?.ok_or("no monitor")?;
    if main_at.position() == show_at.position() {
        return Ok(());
    }
    for (window, monitor) in [(&main, &show_at), (&show, &main_at)] {
        window.set_fullscreen(false).map_err(|e| e.to_string())?;
        window.set_position(tauri::Position::Physical(*monitor.position())).map_err(|e| e.to_string())?;
        window.set_fullscreen(true).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
async fn print_window(app: tauri::AppHandle, label: String) -> Result<(), String> {
    let window = app
        .get_webview_window(&label)
        .ok_or_else(|| format!("no window labeled {label}"))?;
    window.print().map_err(|e| e.to_string())
}

fn main() {
    #[cfg(target_os = "linux")]
    system_wayland::use_system_wayland();
    reveal::mark_launch();
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            let paths = argv
                .into_iter()
                .skip(1)
                .map(|arg| {
                    let path = std::path::PathBuf::from(&arg);
                    if path.is_absolute() { path } else { std::path::Path::new(&cwd).join(path) }
                })
                .filter(|path| openable(path))
                .map(|path| path.to_string_lossy().into_owned())
                .collect();
            hand_over(app, paths);
            if let Some(window) = deck_window(app).or_else(|| app.get_webview_window("splash")) {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![system_fonts, open_window, open_presenter, print_window, monitor_count, swap_presenter, reveal::app_ready, desktop_entry_status, desktop_entry_set, ui_scale::ui_scale_get, ui_scale::ui_scale_set, titlebar::titlebar_get, titlebar::titlebar_set, keep_awake])
        .on_page_load(|webview, payload| {
            if let tauri::webview::PageLoadEvent::Started = payload.event() {
                keep_awake::set(webview.app_handle(), webview.label(), false);
            }
            ui_scale::apply(webview);
        })
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                keep_awake::set(window.app_handle(), window.label(), false);
                let _ = window.app_handle().emit("formdeck://window-closed", window.label());
            }
        })
        .manage(keep_awake::Awake::default())
        .manage(Updating(Mutex::new(None)))
        .manage(Backend(Mutex::new(None)))
        .manage(Pending(Mutex::new(Vec::new())))
        .manage(KeyScript(Mutex::new(String::new())))
        .setup(|app| {
            let handle = app.handle().clone();
            #[cfg(target_os = "linux")]
            {
                app.manage(desktop_entry::DesktopEntry::default());
                desktop_entry::sync(&handle, &DESKTOP);
            }
            reveal::round_splash(&handle);
            let started = app
                .shell()
                .sidecar("formdeck-engine")
                .map_err(|_| engine_start::Failure::Missing)
                .and_then(|engine| {
                    engine
                        .env("FORMDECK_PORT", "0")
                        .env("FORMDECK_PORT_PREFER", "8297")
                        .env("FORMDECK_WINDOW_KEY_STDOUT", "1")
                        .env(engine_start::SHELL_ENV, std::process::id().to_string())
                        .spawn()
                        .map_err(|err| engine_start::Failure::NotStarted(err.to_string()))
                });
            let (mut rx, child) = match started {
                Ok(pair) => pair,
                Err(failure) => {
                    std::thread::spawn(move || engine_failed(&handle, failure, &engine_start::Tail::default()));
                    return Ok(());
                }
            };
            #[cfg(windows)]
            win_job::hold_pid(child.pid());
            app.state::<Backend>().0.lock().unwrap().replace(child);
            let from_args: Vec<String> = std::env::args()
                .skip(1)
                .map(std::path::PathBuf::from)
                .filter(|path| openable(path))
                .map(|path| path.to_string_lossy().into_owned())
                .collect();
            app.state::<Pending>().0.lock().unwrap().extend(from_args);

            tauri::async_runtime::spawn(async move {
                let pattern = regex::Regex::new(r"http://127\.0\.0\.1:(\d+)").unwrap();
                let key_pattern = regex::Regex::new(r"formdeck-window-key: ([A-Za-z0-9_-]{32,})").unwrap();
                let (tx, mut events) = tauri::async_runtime::channel::<EngineStep>(64);
                let late = tx.clone();
                tauri::async_runtime::spawn(async move {
                    while let Some(event) = rx.recv().await {
                        if tx.send(Ok(event)).await.is_err() {
                            break;
                        }
                    }
                    let _ = tx.send(Err(None)).await;
                });
                start_limit(&late, engine_start::Wait::Address.limit(), Some(engine_start::Wait::Address));
                let mut port: Option<u16> = None;
                let mut key: Option<String> = None;
                let mut waiting = false;
                let mut stopped = false;
                let mut tail = engine_start::Tail::default();
                let mut failure = engine_start::Failure::Stopped(None);
                while let Some(step) = events.recv().await {
                    let text = match step {
                        Ok(CommandEvent::Stdout(bytes)) => {
                            let text = String::from_utf8_lossy(&bytes).into_owned();
                            if key.is_none() {
                                key = key_pattern.captures(&text).map(|found| found[1].to_string());
                            }
                            text
                        }
                        Ok(CommandEvent::Stderr(bytes)) => String::from_utf8_lossy(&bytes).into_owned(),
                        Ok(CommandEvent::Terminated(ended)) => {
                            failure = engine_start::Failure::Stopped(ended.code);
                            stopped = true;
                            start_limit(&late, engine_start::EXIT_WAIT, None);
                            continue;
                        }
                        Ok(_) => continue,
                        Err(None) => break,
                        Err(Some(_)) if stopped => break,
                        Err(Some(engine_start::Wait::Address)) if port.is_some() => continue,
                        Err(Some(wait)) => {
                            failure = engine_start::Failure::TimedOut(wait);
                            break;
                        }
                    };
                    for line in text.lines() {
                        tail.push(line);
                    }
                    if port.is_none() {
                        port = pattern.captures(&text).and_then(|found| found[1].parse::<u16>().ok());
                    }
                    if port.is_some() && key.is_some() {
                        break;
                    }
                    if port.is_some() && !waiting {
                        waiting = true;
                        start_limit(&late, engine_start::Wait::Key.limit(), Some(engine_start::Wait::Key));
                    }
                }
                drop(late);
                let key_script = match (&key, port) {
                    (Some(value), Some(found)) => format!("if (window.location.origin === {:?}) {{ window.__FORMDECK_WINDOW_KEY = {:?}; }}", format!("http://127.0.0.1:{found}"), value),
                    _ => String::new(),
                };
                *handle.state::<KeyScript>().0.lock().unwrap() = key_script.clone();
                match port.filter(|_| key.is_some()) {
                    Some(found) => {
                        let mut url: tauri::Url = format!("http://127.0.0.1:{found}")
                            .parse()
                            .expect("loopback url");
                        let waiting: Vec<String> = handle.state::<Pending>().0.lock().unwrap().drain(..).collect();
                        if !waiting.is_empty() {
                            let mut query = url.query_pairs_mut();
                            for path in &waiting {
                                query.append_pair("open", path);
                            }
                        }
                        let (width, height) = handle
                            .primary_monitor()
                            .ok()
                            .flatten()
                            .map(|monitor| {
                                let size = monitor.size();
                                let scale = monitor.scale_factor();
                                (
                                    (size.width as f64 / scale) * SCREEN_FRACTION,
                                    (size.height as f64 / scale) * SCREEN_FRACTION,
                                )
                            })
                            .unwrap_or(FALLBACK_LOGICAL);
                        if let Ok(main) = WebviewWindowBuilder::new(&handle, "main", WebviewUrl::External(url))
                            .title("formdeck")
                            .initialization_script(key_script)
                            .initialization_script(titlebar::script(&handle))
                            .initialization_script_for_all_frames(browser_menu::FRAMES)
                            .decorations(titlebar::decorated(&handle))
                            .inner_size(width, height)
                            .min_inner_size(MIN_LOGICAL.0, MIN_LOGICAL.1)
                            .center()
                            .accept_first_mouse(true)
                            .visible(reveal::BUILD_VISIBLE)
                            .background_color(reveal::BACKGROUND)
                            .build()
                        {
                            reveal::conceal(&main);
                            let focus = main.clone();
                            main.on_window_event(move |event| {
                                if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { .. }) = event {
                                    let _ = focus.set_focus();
                                }
                            });
                        } else {
                            engine_failed(&handle, engine_start::Failure::Window, &engine_start::Tail::default());
                            return;
                        }
                        check_for_updates(handle.clone());
                        while let Some(step) = events.recv().await {
                            match step {
                                Ok(CommandEvent::Terminated(ended)) => {
                                    engine_gone(&handle, ended.code);
                                    break;
                                }
                                Err(None) => break,
                                _ => {}
                            }
                        }
                    }
                    None => engine_failed(&handle, failure, &tail),
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("tauri app should build");

    app.run(|handle, event| match event {
        RunEvent::Exit => kill_backend(handle),
        RunEvent::ExitRequested { api, code: None, .. } => install_after_close(handle, &api),
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        RunEvent::Opened { urls } => {
            let paths = urls
                .into_iter()
                .filter_map(|url| url.to_file_path().ok())
                .filter(|path| openable(path))
                .map(|path| path.to_string_lossy().into_owned())
                .collect();
            hand_over(handle, paths);
        }
        _ => {}
    });
}
