//! Disposable macOS builds only. Neither this module nor the updater dependency
//! is compiled into a normal package.
use std::{sync::Mutex, time::Duration};
use tauri::{AppHandle, Manager, WebviewWindow, async_runtime, ipc::Channel};
use tauri_plugin_updater::{Update, UpdaterExt};

const FEED: &str = "http://127.0.0.1:17432/latest.json";
const ASSET: &str = "http://127.0.0.1:17432/Welkin.app.tar.gz";
const CANCELLED: &str = "Update cancelled.";

pub fn enabled(app: &AppHandle) -> bool {
    let Some(folder) = option_env!("WELKIN_REHEARSAL_DIR") else {
        return false;
    };
    let Some(config) = app.config().plugins.0.get("updater") else {
        return false;
    };
    let dir = std::path::Path::new(folder);
    cfg!(all(target_os = "macos", target_arch = "aarch64"))
        && app.config().identifier.starts_with("app.welkin.rehearsal.")
        && dir.starts_with("/private/tmp")
        && dir != std::path::Path::new("/private/tmp")
        && std::env::current_exe().is_ok_and(|p| p == dir.join("Welkin.app/Contents/MacOS/welkin"))
        && config["requireSignedVersion"] == true
        && config["pubkey"].as_str().is_some_and(|k| !k.is_empty())
}

#[derive(Default)]
struct Session {
    task: Option<async_runtime::JoinHandle<()>>,
    offer: Option<Update>,
    archive: Option<Vec<u8>>,
    serial: u64,
}
static SESSION: Mutex<Session> = Mutex::new(Session {
    task: None,
    offer: None,
    archive: None,
    serial: 0,
});

pub fn clear() {
    let mut state = SESSION.lock().unwrap();
    if let Some(task) = state.task.take() {
        task.abort();
    }
    *state = Session {
        serial: state.serial.wrapping_add(1),
        ..Default::default()
    };
}

fn authorize(window: &WebviewWindow) -> Result<(), String> {
    if window.label() == "settings" && enabled(window.app_handle()) {
        Ok(())
    } else {
        Err("Updates unavailable in this build.".into())
    }
}

#[tauri::command]
pub fn cancel_update(window: WebviewWindow) -> Result<(), String> {
    authorize(&window)?;
    clear();
    Ok(())
}

async fn check(app: &AppHandle) -> Result<Option<Update>, &'static str> {
    let updater = app
        .updater_builder()
        .endpoints(vec![FEED.parse().unwrap()])
        .map_err(|_| "Local feed disabled.")?
        .version_comparator(|current, release| crate::about::eligible(&current, &release.version))
        .timeout(Duration::from_secs(10))
        .no_proxy()
        .configure_client(|client| client.redirect(reqwest::redirect::Policy::none()))
        .build()
        .map_err(|_| "Could not configure updates.")?;
    let Some(mut offer) = updater
        .check()
        .await
        .map_err(|_| "Cannot reach or read the local update feed. Check the server and target.")?
    else {
        return Ok(None);
    };
    if offer.download_url.as_str() != ASSET
        || offer.raw_json["platforms"]["darwin-aarch64"]["signature"].as_str()
            != Some(offer.signature.as_str())
    {
        return Err("No matching Apple silicon archive.");
    }
    offer.timeout = Some(Duration::from_secs(45));
    Ok(Some(offer))
}

#[tauri::command]
pub async fn check_update(window: WebviewWindow) -> Result<Option<(String, String)>, String> {
    authorize(&window)?;
    clear();
    let app = window.app_handle().clone();
    let (tx, mut rx) = async_runtime::channel(1);
    let serial = {
        let mut state = SESSION.lock().unwrap();
        state.task = Some(async_runtime::spawn(async move {
            let _ = tx.send(check(&app).await).await;
        }));
        state.serial
    };
    let offer = rx.recv().await.ok_or(CANCELLED)??;
    let mut state = SESSION.lock().unwrap();
    if state.serial != serial {
        return Err(CANCELLED.into());
    }
    state.offer = offer;
    Ok(state
        .offer
        .as_ref()
        .map(|o| (o.version.clone(), o.body.clone().unwrap_or_default())))
}

#[tauri::command]
pub async fn download_update(
    window: WebviewWindow,
    progress: Channel<(usize, Option<u64>)>,
) -> Result<(), String> {
    authorize(&window)?;
    let (tx, mut rx) = async_runtime::channel(1);
    let serial = {
        let mut state = SESSION.lock().unwrap();
        let offer = state.offer.take().ok_or("Check for updates again.")?;
        state.task = Some(async_runtime::spawn(async move {
            let mut received = 0;
            let result = offer
                .download(
                    |len, total| {
                        received += len;
                        let _ = progress.send((received, total));
                    },
                    || {},
                )
                .await;
            let _ = tx.send((offer, result)).await;
        }));
        state.serial
    };
    let (offer, result) = rx.recv().await.ok_or(CANCELLED)?;
    let archive = result.map_err(|_| "Download or signature verification failed. Check again.")?;
    validate_bundle(
        &archive,
        &window.app_handle().config().identifier,
        &offer.version,
    )
    .ok_or("Invalid application bundle.")?;
    let mut state = SESSION.lock().unwrap();
    if state.serial != serial {
        return Err(CANCELLED.into());
    }
    state.offer = Some(offer);
    state.archive = Some(archive);
    Ok(())
}

#[tauri::command]
pub async fn install_update(window: WebviewWindow) -> Result<(), String> {
    authorize(&window)?;
    let (offer, archive) = {
        let mut state = SESSION.lock().unwrap();
        (
            state.offer.take().ok_or(CANCELLED)?,
            state.archive.take().ok_or(CANCELLED)?,
        )
    };
    let parent = std::env::current_exe()
        .ok()
        .and_then(|p| p.ancestors().nth(4).map(std::path::Path::to_owned))
        .ok_or("Unknown installation.")?;
    let probe = parent.join(".welkin-write-test");
    std::fs::create_dir(&probe)
        .and_then(|_| std::fs::remove_dir(&probe))
        .map_err(|_| "The test installation is not writable.")?;
    offer
        .install(archive)
        .map_err(|_| "Could not install the update. Try a manual download.")?;
    crate::QUITTING.store(true, std::sync::atomic::Ordering::Relaxed);
    window.app_handle().restart()
}

// An archive signature binds bytes and version. Inspect the signed bundle
// too, before allowing the updater to exchange it with the installed app.
fn validate_bundle(bytes: &[u8], identifier: &str, version: &str) -> Option<()> {
    use std::{io::Read, path::Component};
    let version = semver::Version::parse(version).ok()?;
    let expected = format!("{}.{}.{}", version.major, version.minor, version.patch);
    let temp = tempfile::tempdir().ok()?;
    let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(bytes));
    for entry in archive.entries().ok()? {
        let mut entry = entry.ok()?;
        let path = entry.path().ok()?;
        let ty = entry.header().entry_type();
        if !path.starts_with("Welkin.app")
            || path
                .components()
                .any(|c| !matches!(c, Component::Normal(_)))
            || !(ty.is_file() || ty.is_dir())
            || !entry.unpack_in(temp.path()).ok()?
        {
            return None;
        }
    }
    let app = temp.path().join("Welkin.app");
    let info = plist::Value::from_file(app.join("Contents/Info.plist")).ok()?;
    let dict = info.as_dictionary()?;
    let read = |k: &str| dict.get(k)?.as_string();
    if read("CFBundleIdentifier")? != identifier
        || read("CFBundleExecutable")? != "welkin"
        || read("CFBundleShortVersionString")? != expected
        || version
            .pre
            .as_str()
            .strip_prefix("beta.")
            .is_some_and(|n| read("CFBundleVersion") != Some(n))
    {
        return None;
    }
    let executable = app.join("Contents/MacOS/welkin");
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if executable.metadata().ok()?.permissions().mode() & 0o100 == 0 {
            return None;
        }
    }
    let mut header = [0; 8];
    std::fs::File::open(executable)
        .ok()?
        .read_exact(&mut header)
        .ok()?;
    // Thin little-endian MH_MAGIC_64 and CPU_TYPE_ARM64.
    if header != [0xcf, 0xfa, 0xed, 0xfe, 12, 0, 0, 1] {
        return None;
    }
    std::process::Command::new("/usr/bin/codesign")
        .args(["--verify", "--deep", "--strict"])
        .arg(app)
        .output()
        .ok()?
        .status
        .success()
        .then_some(())
}
