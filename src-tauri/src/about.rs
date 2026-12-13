use semver::Version;

#[cfg(any(test, feature = "update-rehearsal"))]
pub fn eligible(current: &Version, next: &Version) -> bool {
    next.cmp_precedence(current).is_gt() && (!current.pre.is_empty() || next.pre.is_empty())
}

pub fn version() -> Version {
    // The bundler receives a numeric CFBundleShortVersionString.
    env!("CARGO_PKG_VERSION")
        .parse()
        .expect("valid Cargo version")
}

fn installed_build() -> Option<String> {
    let exe = std::env::current_exe().ok()?;
    let contents = exe.parent()?.parent()?;
    if !contents.ends_with("Contents") {
        return None;
    }
    let info = plist::Value::from_file(contents.join("Info.plist")).ok()?;
    Some(
        info.as_dictionary()?
            .get("CFBundleVersion")?
            .as_string()?
            .to_owned(),
    )
}

#[tauri::command]
pub fn about(app: tauri::AppHandle) -> (String, String, bool) {
    let version = &app.package_info().version;
    let build = installed_build();
    let build = build
        .as_deref()
        .or_else(|| version.pre.as_str().strip_prefix("beta."))
        .unwrap_or("local");
    #[cfg(feature = "update-rehearsal")]
    let enabled = crate::updates::enabled(&app);
    #[cfg(not(feature = "update-rehearsal"))]
    let enabled = false;
    (version.to_string(), build.into(), enabled)
}

#[tauri::command]
pub async fn open_releases() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    if std::process::Command::new("/usr/bin/open")
        .arg("https://github.com/RJTPP/welkin/releases")
        .status()
        .is_ok_and(|s| s.success())
    {
        return Ok(());
    }
    Err("Could not open releases.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn prerelease_order_and_channel() {
        let accepts = |from: &str, to: &str| eligible(&from.parse().unwrap(), &to.parse().unwrap());
        assert!(accepts("0.1.0-beta.2", "0.1.0-beta.10"));
        assert!(accepts("0.1.0-beta.2", "0.1.0"));
        assert!(!accepts("0.1.0+1", "0.1.0+2"));
        assert!(!accepts("0.1.0", "0.2.0-beta.1"));
        assert!(!accepts("0.1.0-beta.2", "0.1.0-beta.2"));
        assert!(!accepts("0.1.0-beta.2", "0.1.0-beta.1"));
    }
}
