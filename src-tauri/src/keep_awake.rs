use std::collections::HashSet;
use std::sync::Mutex;

use tauri::{AppHandle, Manager};

#[derive(Default)]
pub struct Awake(Mutex<Held>);

#[derive(Default)]
struct Held {
    windows: HashSet<String>,
    hold: Option<system::Hold>,
}

pub fn set(app: &AppHandle, label: &str, on: bool) {
    let state = app.state::<Awake>();
    let mut held = state.0.lock().unwrap();
    if on {
        held.windows.insert(label.to_string());
    } else {
        held.windows.remove(label);
    }
    if held.windows.is_empty() {
        held.hold = None;
    } else if held.hold.is_none() {
        held.hold = system::Hold::take();
    }
}

#[cfg(any(target_os = "linux", target_os = "dragonfly", target_os = "freebsd", target_os = "netbsd", target_os = "openbsd"))]
mod system {
    use std::collections::HashMap;

    use gtk::gio;
    use gtk::glib::variant::{ToVariant, Variant};

    const PORTAL: &str = "org.freedesktop.portal.Desktop";
    const SAVER: &str = "org.freedesktop.ScreenSaver";
    const REASON: &str = "Slide show";
    const IDLE: u32 = 8;

    pub enum Hold {
        Portal(gio::DBusConnection, String),
        Saver(gio::DBusConnection, u32),
    }

    fn call(bus: &gio::DBusConnection, name: &str, path: &str, interface: &str, method: &str, args: Option<&Variant>) -> Option<Variant> {
        bus.call_sync(Some(name), path, interface, method, args, None, gio::DBusCallFlags::NONE, 2000, gio::Cancellable::NONE).ok()
    }

    impl Hold {
        pub fn take() -> Option<Self> {
            let bus = gio::bus_get_sync(gio::BusType::Session, gio::Cancellable::NONE).ok()?;
            let options = HashMap::from([("reason", REASON.to_variant())]);
            let args = ("", IDLE, options).to_variant();
            if let Some(reply) = call(&bus, PORTAL, "/org/freedesktop/portal/desktop", "org.freedesktop.portal.Inhibit", "Inhibit", Some(&args)) {
                if let Some(request) = reply.child_value(0).str().map(str::to_string) {
                    return Some(Self::Portal(bus, request));
                }
            }
            let args = ("formdeck", REASON).to_variant();
            let reply = call(&bus, SAVER, "/org/freedesktop/ScreenSaver", SAVER, "Inhibit", Some(&args))?;
            let (cookie,) = reply.get::<(u32,)>()?;
            Some(Self::Saver(bus, cookie))
        }
    }

    impl Drop for Hold {
        fn drop(&mut self) {
            match self {
                Self::Portal(bus, request) => {
                    call(bus, PORTAL, request, "org.freedesktop.portal.Request", "Close", None);
                }
                Self::Saver(bus, cookie) => {
                    call(bus, SAVER, "/org/freedesktop/ScreenSaver", SAVER, "UnInhibit", Some(&(*cookie,).to_variant()));
                }
            }
        }
    }
}

#[cfg(target_os = "macos")]
mod system {
    pub struct Hold(std::process::Child);

    impl Hold {
        pub fn take() -> Option<Self> {
            std::process::Command::new("/usr/bin/caffeinate")
                .args(["-d", "-i", "-w", &std::process::id().to_string()])
                .spawn()
                .ok()
                .map(Self)
        }
    }

    impl Drop for Hold {
        fn drop(&mut self) {
            let _ = self.0.kill();
            let _ = self.0.wait();
        }
    }
}

#[cfg(windows)]
mod system {
    use windows_sys::Win32::System::Power::{SetThreadExecutionState, ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED};

    pub struct Hold;

    impl Hold {
        pub fn take() -> Option<Self> {
            let held = unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED) };
            (held != 0).then_some(Self)
        }
    }

    impl Drop for Hold {
        fn drop(&mut self) {
            unsafe { SetThreadExecutionState(ES_CONTINUOUS) };
        }
    }
}
