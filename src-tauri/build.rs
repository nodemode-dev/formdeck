fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["system_fonts", "open_window", "print_window", "show_displays", "extend_displays", "place_show", "end_show","app_ready", "desktop_entry_status", "desktop_entry_set", "ui_scale_get", "ui_scale_set", "titlebar_get", "titlebar_set", "keep_awake"]),
    ))
    .expect("the tauri build step failed");
}
