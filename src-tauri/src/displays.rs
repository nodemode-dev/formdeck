//! Which display the slides go to, which one keeps the notes, and mirrored displays pulled apart for the show.
//! The reasons are in frontend/HASHOUT_LOG.md, entry 262.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager, Monitor, WebviewWindow};

const SETTLE_LIMIT: Duration = Duration::from_secs(8);
const SETTLE_STEP: Duration = Duration::from_millis(250);
#[cfg(target_os = "macos")]
const LEAVE_SPACE: Duration = Duration::from_millis(1300);

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Display {
    id: String,
    builtin: bool,
    here: bool,
    left: i32,
    top: i32,
    width: u32,
    height: u32,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Displays {
    displays: Vec<Display>,
    mirrored: bool,
    extendable: bool,
    slides_open: bool,
}

struct Area {
    id: String,
    builtin: bool,
    monitor: Monitor,
}

struct Home {
    full: bool,
    monitor: Option<(i32, i32)>,
    at: tauri::LogicalPosition<f64>,
    size: tauri::LogicalSize<f64>,
}

#[derive(Default)]
pub struct Shows {
    undo: Mutex<Option<(String, native::Undo)>>,
    homes: Mutex<HashMap<String, Home>>,
}

fn spot(monitor: &Monitor) -> (i32, i32) {
    (monitor.position().x, monitor.position().y)
}

fn areas(app: &AppHandle) -> Vec<Area> {
    let mut found: Vec<Area> = Vec::new();
    for monitor in app.available_monitors().unwrap_or_default() {
        if found.iter().any(|area| spot(&area.monitor) == spot(&monitor)) {
            continue;
        }
        let (name, builtin) = native::identify(&monitor);
        let (x, y) = spot(&monitor);
        let id = name
            .filter(|name| !name.is_empty() && found.iter().all(|area| area.id != *name))
            .unwrap_or_else(|| format!("{x},{y}"));
        found.push(Area { id, builtin, monitor });
    }
    found
}

fn slides_label(window: &WebviewWindow) -> String {
    format!("presenter-{}", window.label())
}

fn look(app: &AppHandle, window: &WebviewWindow) -> Displays {
    let areas = areas(app);
    let here = window.current_monitor().ok().flatten().map(|monitor| spot(&monitor));
    let one = areas.len() == 1;
    Displays {
        mirrored: one && native::mirrored(),
        extendable: one && native::extendable(),
        slides_open: app.get_webview_window(&slides_label(window)).is_some(),
        displays: areas
            .into_iter()
            .map(|area| Display {
                here: Some(spot(&area.monitor)) == here,
                left: area.monitor.position().x,
                top: area.monitor.position().y,
                width: area.monitor.size().width,
                height: area.monitor.size().height,
                id: area.id,
                builtin: area.builtin,
            })
            .collect(),
    }
}

#[tauri::command]
pub async fn show_displays(app: AppHandle, window: WebviewWindow) -> Displays {
    look(&app, &window)
}

#[tauri::command]
pub async fn extend_displays(app: AppHandle, window: WebviewWindow) -> Displays {
    if areas(&app).len() == 1 && native::extendable() {
        if let Some(undo) = native::extend() {
            app.state::<Shows>().undo.lock().unwrap().get_or_insert((window.label().to_string(), undo));
            let asked = Instant::now();
            let mut before = Vec::new();
            loop {
                std::thread::sleep(SETTLE_STEP);
                let now: Vec<_> = areas(&app).iter().map(|area| (spot(&area.monitor), *area.monitor.size())).collect();
                if now.len() > 1 && now == before {
                    break;
                }
                if asked.elapsed() > SETTLE_LIMIT {
                    restore(&app, window.label());
                    break;
                }
                before = now;
            }
        }
    }
    look(&app, &window)
}

pub fn restore(app: &AppHandle, label: &str) {
    let undo = {
        let shows = app.state::<Shows>();
        let mut held = shows.undo.lock().unwrap();
        if held.as_ref().is_some_and(|(owner, _)| owner == label) { held.take() } else { None }
    };
    if let Some((_, undo)) = undo {
        native::restore(undo);
    }
}

pub fn restore_all(app: &AppHandle) {
    let undo = app.state::<Shows>().undo.lock().unwrap().take();
    if let Some((_, undo)) = undo {
        native::restore(undo);
    }
}

fn remember(app: &AppHandle, window: &WebviewWindow, mine: bool) {
    let shows = app.state::<Shows>();
    if shows.homes.lock().unwrap().contains_key(window.label()) {
        return;
    }
    let scale = window.scale_factor().unwrap_or(1.0);
    let at = window.outer_position().unwrap_or_default().to_logical(scale);
    let size = window.inner_size().unwrap_or_default().to_logical(scale);
    let monitor = window.current_monitor().ok().flatten().map(|monitor| spot(&monitor));
    let full = window.is_fullscreen().unwrap_or(false) && !mine;
    shows.homes.lock().unwrap().insert(window.label().to_string(), Home { full, monitor, at, size });
}

fn covers(window: &WebviewWindow, monitor: &Monitor) -> bool {
    let at = window.outer_position().map(|at| (at.x, at.y)).ok();
    let scale = window.scale_factor().unwrap_or(1.0);
    at == Some(spot(monitor)) && scale == monitor.scale_factor() && window.outer_size().ok() == Some(*monitor.size())
}

#[cfg(target_os = "macos")]
fn cover(window: &WebviewWindow, monitor: &Monitor) -> tauri::Result<()> {
    if window.is_fullscreen()? {
        window.set_fullscreen(false)?;
        std::thread::sleep(LEAVE_SPACE);
    }
    let scale = monitor.scale_factor();
    for _ in 0..3 {
        if covers(window, monitor) {
            break;
        }
        window.set_simple_fullscreen(false)?;
        std::thread::sleep(SETTLE_STEP);
        window.set_size(monitor.size().to_logical::<f64>(scale))?;
        window.set_position(monitor.position().to_logical::<f64>(scale))?;
        for _ in 0..8 {
            std::thread::sleep(SETTLE_STEP / 4);
            if window.current_monitor()?.is_some_and(|now| spot(&now) == spot(monitor)) {
                break;
            }
        }
        window.set_simple_fullscreen(true)?;
        std::thread::sleep(SETTLE_STEP);
    }
    Ok(())
}

#[cfg(not(target_os = "macos"))]
fn cover(window: &WebviewWindow, monitor: &Monitor) -> tauri::Result<()> {
    if window.is_fullscreen()? {
        if covers(window, monitor) {
            return Ok(());
        }
        window.set_fullscreen(false)?;
    }
    window.set_fullscreen_on_monitor(monitor.position().cast())
}

fn uncover(window: &WebviewWindow, home: Home) -> tauri::Result<()> {
    #[cfg(target_os = "macos")]
    window.set_simple_fullscreen(false)?;
    #[cfg(not(target_os = "macos"))]
    window.set_fullscreen(false)?;
    window.set_size(home.size)?;
    window.set_position(home.at)?;
    if home.full {
        match home.monitor {
            Some((x, y)) if cfg!(not(target_os = "macos")) => window.set_fullscreen_on_monitor(tauri::PhysicalPosition::new(x as f64, y as f64))?,
            _ => window.set_fullscreen(true)?,
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn place_show(app: AppHandle, window: WebviewWindow, url: Option<String>, slides: Option<String>, notes: Option<String>, mine: bool) -> Result<(), String> {
    let target = url.map(|url| crate::loopback_url(&url)).transpose()?;
    let areas = areas(&app);
    let find = |id: &Option<String>| areas.iter().find(|area| Some(&area.id) == id.as_ref()).map(|area| &area.monitor);
    let label = slides_label(&window);
    let words = |e: tauri::Error| e.to_string();
    if let Some(monitor) = find(&notes) {
        remember(&app, &window, mine);
        cover(&window, monitor).map_err(words)?;
    }
    match (app.get_webview_window(&label), find(&slides), target) {
        (Some(show), Some(monitor), target) => {
            if let Some(target) = target {
                show.navigate(target).map_err(words)?;
            }
            show.show().map_err(words)?;
            cover(&show, monitor).map_err(words)?;
        }
        (Some(show), None, _) => show.hide().map_err(words)?,
        (None, Some(monitor), Some(target)) => {
            let show = crate::slides_window(&app, &label, target, monitor).map_err(words)?;
            cover(&show, monitor).map_err(words)?;
        }
        _ => return Err("the slide show window is closed".into()),
    }
    window.set_focus().map_err(words)
}

#[tauri::command]
pub async fn end_show(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    let home = app.state::<Shows>().homes.lock().unwrap().remove(window.label());
    if let Some(show) = app.get_webview_window(&slides_label(&window)) {
        let _ = show.close();
    }
    let left = home.map_or(Ok(()), |home| uncover(&window, home));
    restore(&app, window.label());
    left.map_err(|e| e.to_string())
}

pub fn forget(app: &AppHandle, label: &str) {
    app.state::<Shows>().homes.lock().unwrap().remove(label);
    restore(app, label);
}

#[cfg(target_os = "macos")]
mod native {
    use objc2_core_graphics::{
        CGBeginDisplayConfiguration, CGCancelDisplayConfiguration, CGCompleteDisplayConfiguration, CGConfigureDisplayMirrorOfDisplay, CGConfigureOption, CGDirectDisplayID, CGDisplayBounds,
        CGDisplayConfigRef, CGDisplayIsBuiltin, CGDisplayMirrorsDisplay, CGError, CGGetOnlineDisplayList,
    };

    const NONE: CGDirectDisplayID = 0;

    pub struct Undo(Vec<(CGDirectDisplayID, CGDirectDisplayID)>);

    fn online() -> Vec<CGDirectDisplayID> {
        let mut ids = [NONE; 16];
        let mut count = 0u32;
        let answer = unsafe { CGGetOnlineDisplayList(ids.len() as u32, ids.as_mut_ptr(), &mut count) };
        if answer == CGError::Success { ids[..(count as usize).min(ids.len())].to_vec() } else { Vec::new() }
    }

    fn mirrors() -> Vec<(CGDirectDisplayID, CGDirectDisplayID)> {
        online().into_iter().map(|id| (id, CGDisplayMirrorsDisplay(id))).filter(|(_, master)| *master != NONE).collect()
    }

    pub fn identify(monitor: &tauri::Monitor) -> (Option<String>, bool) {
        let at = monitor.position().to_logical::<f64>(monitor.scale_factor());
        online()
            .into_iter()
            .filter(|id| CGDisplayMirrorsDisplay(*id) == NONE)
            .find(|id| {
                let origin = CGDisplayBounds(*id).origin;
                (origin.x - at.x).abs() < 1.0 && (origin.y - at.y).abs() < 1.0
            })
            .map_or((None, false), |id| (Some(id.to_string()), CGDisplayIsBuiltin(id)))
    }

    pub fn mirrored() -> bool {
        !mirrors().is_empty()
    }

    pub fn extendable() -> bool {
        mirrored()
    }

    fn mirror(pairs: &[(CGDirectDisplayID, CGDirectDisplayID)]) -> bool {
        unsafe {
            let mut config: CGDisplayConfigRef = std::ptr::null_mut();
            if CGBeginDisplayConfiguration(&mut config) != CGError::Success {
                return false;
            }
            for (id, master) in pairs {
                if CGConfigureDisplayMirrorOfDisplay(config, *id, *master) != CGError::Success {
                    CGCancelDisplayConfiguration(config);
                    return false;
                }
            }
            CGCompleteDisplayConfiguration(config, CGConfigureOption::ForAppOnly) == CGError::Success
        }
    }

    pub fn extend() -> Option<Undo> {
        let before = mirrors();
        let apart: Vec<_> = before.iter().map(|(id, _)| (*id, NONE)).collect();
        mirror(&apart).then_some(Undo(before))
    }

    pub fn restore(undo: Undo) {
        let here = online();
        let pairs: Vec<_> = undo.0.into_iter().filter(|(id, master)| here.contains(id) && here.contains(master)).collect();
        if !pairs.is_empty() {
            mirror(&pairs);
        }
    }
}

#[cfg(windows)]
mod native {
    use std::ptr::{null, null_mut};

    use windows_sys::Win32::Devices::Display::{
        DisplayConfigGetDeviceInfo, GetDisplayConfigBufferSizes, QueryDisplayConfig, SetDisplayConfig, DISPLAYCONFIG_DEVICE_INFO_GET_SOURCE_NAME, DISPLAYCONFIG_MODE_INFO,
        DISPLAYCONFIG_OUTPUT_TECHNOLOGY_DISPLAYPORT_EMBEDDED, DISPLAYCONFIG_OUTPUT_TECHNOLOGY_INTERNAL, DISPLAYCONFIG_OUTPUT_TECHNOLOGY_LVDS, DISPLAYCONFIG_OUTPUT_TECHNOLOGY_UDI_EMBEDDED,
        DISPLAYCONFIG_PATH_INFO, DISPLAYCONFIG_SOURCE_DEVICE_NAME, QDC_ALL_PATHS, QDC_ONLY_ACTIVE_PATHS, QUERY_DISPLAY_CONFIG_FLAGS, SDC_ALLOW_CHANGES, SDC_APPLY, SDC_TOPOLOGY_EXTEND,
        SDC_USE_SUPPLIED_DISPLAY_CONFIG,
    };
    use windows_sys::Win32::Foundation::{ERROR_INSUFFICIENT_BUFFER, ERROR_SUCCESS};

    pub struct Undo(Vec<DISPLAYCONFIG_PATH_INFO>, Vec<DISPLAYCONFIG_MODE_INFO>);

    fn query(flags: QUERY_DISPLAY_CONFIG_FLAGS) -> Option<(Vec<DISPLAYCONFIG_PATH_INFO>, Vec<DISPLAYCONFIG_MODE_INFO>)> {
        for _ in 0..4 {
            let (mut paths, mut modes) = (0u32, 0u32);
            if unsafe { GetDisplayConfigBufferSizes(flags, &mut paths, &mut modes) } != ERROR_SUCCESS {
                return None;
            }
            let mut path = vec![DISPLAYCONFIG_PATH_INFO::default(); paths as usize];
            let mut mode = vec![DISPLAYCONFIG_MODE_INFO::default(); modes as usize];
            let answer = unsafe { QueryDisplayConfig(flags, &mut paths, path.as_mut_ptr(), &mut modes, mode.as_mut_ptr(), null_mut()) };
            if answer == ERROR_SUCCESS {
                path.truncate(paths as usize);
                mode.truncate(modes as usize);
                return Some((path, mode));
            }
            if answer != ERROR_INSUFFICIENT_BUFFER {
                return None;
            }
        }
        None
    }

    fn source(path: &DISPLAYCONFIG_PATH_INFO) -> (u32, i32, u32) {
        let from = &path.sourceInfo;
        (from.adapterId.LowPart, from.adapterId.HighPart, from.id)
    }

    fn internal(path: &DISPLAYCONFIG_PATH_INFO) -> bool {
        matches!(
            path.targetInfo.outputTechnology,
            DISPLAYCONFIG_OUTPUT_TECHNOLOGY_INTERNAL | DISPLAYCONFIG_OUTPUT_TECHNOLOGY_LVDS | DISPLAYCONFIG_OUTPUT_TECHNOLOGY_DISPLAYPORT_EMBEDDED | DISPLAYCONFIG_OUTPUT_TECHNOLOGY_UDI_EMBEDDED
        )
    }

    fn device(path: &DISPLAYCONFIG_PATH_INFO) -> Option<String> {
        let mut name = DISPLAYCONFIG_SOURCE_DEVICE_NAME::default();
        name.header.r#type = DISPLAYCONFIG_DEVICE_INFO_GET_SOURCE_NAME;
        name.header.size = std::mem::size_of::<DISPLAYCONFIG_SOURCE_DEVICE_NAME>() as u32;
        name.header.adapterId = path.sourceInfo.adapterId;
        name.header.id = path.sourceInfo.id;
        if unsafe { DisplayConfigGetDeviceInfo(&mut name.header) } != ERROR_SUCCESS as i32 {
            return None;
        }
        let text = &name.viewGdiDeviceName;
        let end = text.iter().position(|unit| *unit == 0).unwrap_or(text.len());
        Some(String::from_utf16_lossy(&text[..end]))
    }

    fn active() -> Vec<DISPLAYCONFIG_PATH_INFO> {
        query(QDC_ONLY_ACTIVE_PATHS).map(|(paths, _)| paths).unwrap_or_default()
    }

    pub fn identify(monitor: &tauri::Monitor) -> (Option<String>, bool) {
        let name = monitor.name().cloned();
        let builtin = name.is_some() && active().iter().any(|path| internal(path) && device(path) == name);
        (name, builtin)
    }

    pub fn mirrored() -> bool {
        let paths = active();
        paths.iter().enumerate().any(|(at, path)| paths[..at].iter().any(|other| source(other) == source(path)))
    }

    pub fn extendable() -> bool {
        if mirrored() {
            return true;
        }
        let paths = active();
        paths.len() == 1
            && internal(&paths[0])
            && query(QDC_ALL_PATHS).is_some_and(|(all, _)| all.iter().any(|path| path.targetInfo.targetAvailable != 0 && !internal(path)))
    }

    pub fn extend() -> Option<Undo> {
        let (paths, modes) = query(QDC_ONLY_ACTIVE_PATHS)?;
        let answer = unsafe { SetDisplayConfig(0, null(), 0, null(), SDC_TOPOLOGY_EXTEND | SDC_APPLY) };
        (answer == ERROR_SUCCESS as i32).then_some(Undo(paths, modes))
    }

    pub fn restore(undo: Undo) {
        let flags = SDC_USE_SUPPLIED_DISPLAY_CONFIG | SDC_APPLY | SDC_ALLOW_CHANGES;
        unsafe { SetDisplayConfig(undo.0.len() as u32, undo.0.as_ptr(), undo.1.len() as u32, undo.1.as_ptr(), flags) };
    }
}

#[cfg(not(any(target_os = "macos", windows)))]
mod native {
    use std::process::{Command, Stdio};

    pub struct Undo(Vec<String>);

    #[derive(Default)]
    struct Output {
        name: String,
        primary: bool,
        shown: Option<(String, i32, i32)>,
        mode: Option<(String, String)>,
    }

    fn panel(name: &str) -> bool {
        ["eDP", "LVDS", "DSI"].iter().any(|kind| name.starts_with(kind))
    }

    fn wayland() -> bool {
        std::env::var_os("WAYLAND_DISPLAY").is_some_and(|name| !name.is_empty()) || std::env::var("XDG_SESSION_TYPE").is_ok_and(|kind| kind == "wayland")
    }

    fn xrandr(args: &[String]) -> Option<String> {
        let done = Command::new("xrandr").args(args).env_remove("LD_LIBRARY_PATH").env_remove("LD_PRELOAD").stdin(Stdio::null()).output().ok()?;
        done.status.success().then(|| String::from_utf8_lossy(&done.stdout).into_owned())
    }

    fn outputs() -> Vec<Output> {
        if wayland() {
            return Vec::new();
        }
        let text = xrandr(&["--current".into()]).unwrap_or_default();
        let place = regex::Regex::new(r"^(\d+x\d+)\+(-?\d+)\+(-?\d+)$").unwrap();
        let mut found: Vec<Output> = Vec::new();
        let mut reading = false;
        for line in text.lines() {
            let mut words = line.split_whitespace();
            if line.starts_with(char::is_whitespace) {
                let Some(output) = found.last_mut().filter(|output| reading && output.mode.is_none()) else { continue };
                let Some(mode) = words.next() else { continue };
                if let Some(rate) = words.find(|word| word.contains('*')) {
                    output.mode = Some((mode.to_string(), rate.trim_end_matches(['*', '+']).to_string()));
                }
                continue;
            }
            let (Some(name), state) = (words.next(), words.next()) else { continue };
            reading = state == Some("connected");
            if !reading {
                continue;
            }
            let shown = words.clone().find_map(|word| place.captures(word)).and_then(|at| Some((at[1].to_string(), at[2].parse().ok()?, at[3].parse().ok()?)));
            found.push(Output { name: name.to_string(), primary: words.next() == Some("primary"), shown, mode: None });
        }
        found
    }

    fn pairs(outputs: &[Output]) -> Option<(&Output, Vec<&Output>)> {
        let lit: Vec<&Output> = outputs.iter().filter(|output| output.shown.is_some() && output.mode.is_some()).collect();
        let keep = *lit.iter().find(|output| panel(&output.name)).or_else(|| lit.iter().find(|output| output.primary)).or_else(|| lit.first())?;
        let at = keep.shown.as_ref().map(|(_, x, y)| (*x, *y));
        let same: Vec<&Output> = lit.into_iter().filter(|output| output.name != keep.name && output.shown.as_ref().map(|(_, x, y)| (*x, *y)) == at).collect();
        (!same.is_empty()).then_some((keep, same))
    }

    fn lit_connectors() -> usize {
        let read = |path: std::path::PathBuf| std::fs::read_to_string(path).unwrap_or_default();
        std::fs::read_dir("/sys/class/drm")
            .into_iter()
            .flatten()
            .flatten()
            .filter(|entry| read(entry.path().join("status")).trim() == "connected" && read(entry.path().join("enabled")).trim() == "enabled")
            .count()
    }

    pub fn identify(monitor: &tauri::Monitor) -> (Option<String>, bool) {
        let name = monitor.name().cloned();
        let builtin = name.as_deref().is_some_and(panel);
        (name, builtin)
    }

    pub fn mirrored() -> bool {
        extendable() || lit_connectors() > 1
    }

    pub fn extendable() -> bool {
        pairs(&outputs()).is_some()
    }

    pub fn extend() -> Option<Undo> {
        let outputs = outputs();
        let (keep, same) = pairs(&outputs)?;
        let mut ask = Vec::new();
        let mut undo = Vec::new();
        let mut left = keep.name.clone();
        for output in same {
            let ((size, x, y), (mode, rate)) = (output.shown.clone()?, output.mode.clone()?);
            ask.extend(["--output".into(), output.name.clone(), "--auto".into(), "--right-of".into(), left]);
            undo.extend(["--output".into(), output.name.clone(), "--mode".into(), mode.clone(), "--rate".into(), rate, "--pos".into(), format!("{x}x{y}")]);
            if size != mode {
                ask.extend(["--scale".into(), "1x1".into()]);
                undo.extend(["--scale-from".into(), size]);
            }
            left = output.name.clone();
        }
        xrandr(&ask).map(|_| Undo(undo))
    }

    pub fn restore(undo: Undo) {
        xrandr(&undo.0);
    }
}
