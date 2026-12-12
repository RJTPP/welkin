fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        println!("cargo:rerun-if-changed=native/Ambient.m");
        println!("cargo:rerun-if-changed=native/Location.m");
        println!("cargo:rerun-if-changed=native/Placement.m");
        println!("cargo:rerun-if-changed=Info.plist");
        cc::Build::new()
            .file("native/Ambient.m")
            .file("native/Location.m")
            .file("native/Placement.m")
            .flag("-fobjc-arc")
            .flag("-fblocks")
            .compile("welkin_native");
        println!("cargo:rustc-link-lib=framework=AppKit");
        println!("cargo:rustc-link-lib=framework=CoreGraphics");
        println!("cargo:rustc-link-lib=framework=CoreLocation");
        println!("cargo:rustc-link-lib=framework=Foundation");
        println!("cargo:rustc-link-lib=framework=IOKit");
    }
    tauri_build::build()
}
