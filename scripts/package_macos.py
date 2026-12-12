"""Build a local-only Welkin app and disk image from a committed snapshot."""

import hashlib
import json
import os
import platform
import plistlib
import shutil
import subprocess
import tempfile
import tomllib
from pathlib import Path


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


def check_version(source):
    native = source / "src-tauri"
    package = json.loads((source / "package.json").read_text())
    config = json.loads((native / "tauri.conf.json").read_text())
    cargo = tomllib.loads((native / "Cargo.toml").read_text())["package"]
    lock = tomllib.loads((native / "Cargo.lock").read_text())["package"]
    locked = [p["version"] for p in lock if p["name"] == cargo["name"]]
    version = package["version"]
    if locked != [version] or version != cargo["version"] or version != config["version"]:
        raise ValueError("Align package.json, tauri.conf.json, Cargo.toml and Cargo.lock")
    return version


def build(source):
    # Do not inherit optional signing, notarization or benchmark settings.
    keys = ("HOME", "PATH", "LANG", "TMPDIR", "CARGO_HOME", "RUSTUP_HOME")
    env = {key: os.environ[key] for key in keys if key in os.environ}
    remaps = {Path.home(): "/home/build", source: "/src"}
    for key, replacement in (
        ("CARGO_HOME", "/cargo"), ("RUSTUP_HOME", "/rustup"), ("TMPDIR", "/tmp/build")
    ):
        if key in env:
            remaps[Path(env[key]).resolve()] = replacement
    env["CARGO_ENCODED_RUSTFLAGS"] = "\x1f".join(
        f"--remap-path-prefix={path}={replacement}" for path, replacement in remaps.items()
    )
    env["APPLE_SIGNING_IDENTITY"] = "-"
    config = {"build": {"devUrl": None}, "app": {"security": {"devCsp": None}}}
    run("pnpm", "install", "--frozen-lockfile", cwd=source, env=env)
    run("pnpm", "tauri", "build", "--bundles", "app", "--config", json.dumps(config),
        "--", "--locked", cwd=source, env=env)


def check_files(folder, expected):
    files = set()
    markers = (os.fsencode(Path.home()), b"/Users/", b"/private/tmp/", b"/var/folders/",
               b"localhost:1420", b"report_benchmark", b"Preview date", b"Motion phase")
    for path in folder.rglob("*"):
        if path.is_symlink():
            raise ValueError(f"Unexpected link in {folder.name}")
        if path.is_file():
            files.add(path.relative_to(folder).as_posix())
            data = path.read_bytes()
            if any(marker in data for marker in markers):
                raise ValueError(f"Local path or development marker in {path.name}")
    if files != expected:
        raise ValueError(f"Review unexpected or missing files in {folder.name}: {files ^ expected}")


def verify(source, app, version):
    # Tauri embeds the frontend, so inspect it before compression as well.
    dist = source / "dist"
    (js,) = dist.glob("assets/index-*.js")
    (css,) = dist.glob("assets/index-*.css")
    check_files(dist, {"index.html", "daylight.png", "master-02.png",
                       f"assets/{js.name}", f"assets/{css.name}"})
    check_files(app, {"Contents/Info.plist", "Contents/MacOS/welkin",
                      "Contents/Resources/icon.icns", "Contents/_CodeSignature/CodeResources"})
    info = plistlib.loads((app / "Contents/Info.plist").read_bytes())
    expected = {"CFBundleIdentifier": "app.welkin.desktop", "CFBundleVersion": version,
                "CFBundleShortVersionString": version, "LSMinimumSystemVersion": "13.3"}
    if any(info.get(key) != value for key, value in expected.items()):
        raise ValueError("Check bundle identifier, versions and macOS target")
    if output("lipo", "-archs", app / "Contents/MacOS/welkin") != "arm64":
        raise ValueError("Expected an Apple silicon app")
    run("codesign", "--verify", "--deep", "--strict", app)
    signature = subprocess.check_output(["codesign", "-dv", app], stderr=subprocess.STDOUT)
    if b"Signature=adhoc" not in signature.splitlines():
        raise ValueError("Expected an ad hoc signature")


def main():
    if platform.system() != "Darwin" or platform.machine() != "arm64":
        raise SystemExit("Run on an Apple silicon Mac")
    os.chdir(Path(__file__).resolve().parents[1])
    if output("git", "status", "--porcelain"):
        raise SystemExit("Use a clean checkout and commit the intended changes first")
    revision = output("git", "rev-parse", "HEAD")
    destination = Path("src-tauri/target/packages") / revision[:12]
    if destination.exists():
        raise SystemExit(f"Move the previous package aside first: {destination}")
    with tempfile.TemporaryDirectory() as work:
        root = Path(work).resolve()
        source = root / "source"
        source.mkdir()
        archive = root / "source.tar"
        run("git", "archive", "--format=tar", "-o", archive, revision)
        run("tar", "-xf", archive, "-C", source)
        version = check_version(source)
        build(source)
        stage = root / "image"
        stage.mkdir()
        app = stage / "Welkin.app"
        run("ditto", "--noextattr", "--norsrc",
            source / "src-tauri/target/release/bundle/macos/Welkin.app", app)
        verify(source, app, version)
        (stage / "Applications").symlink_to("/Applications")
        dmg = root / f"Welkin_{version}_aarch64.dmg"
        run("hdiutil", "create", "-volname", "Welkin", "-fs", "HFS+",
            "-format", "UDZO", "-srcfolder", stage, dmg)
        run("hdiutil", "verify", dmg)
        destination.mkdir(parents=True)
        run("ditto", "--noextattr", "--norsrc", app, destination / app.name)
        shutil.copyfile(dmg, destination / dmg.name)
        with (destination / "SHA256SUMS").open("w") as sums:
            for path in (destination / dmg.name, *sorted((destination / app.name).rglob("*"))):
                if path.is_file():
                    digest = hashlib.sha256(path.read_bytes()).hexdigest()
                    print(digest, path.relative_to(destination), sep="  ", file=sums)
    print(f"Local test package for {revision} in {destination}")


if __name__ == "__main__":
    main()
