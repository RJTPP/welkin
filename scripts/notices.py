"""Collect local license texts from the locked macOS and frontend dependencies."""

import json
import shutil
import subprocess
from collections import defaultdict
from pathlib import Path


def license_files(folder):
    return [p for p in sorted(folder.iterdir()) if p.is_file()
            and p.name.lower().startswith(("licen", "copy", "notice", "unlicense"))]


def frontend(package):
    for key in ("dependencies", "optionalDependencies"):
        for dep in package.get(key, {}).values():
            yield Path(dep["path"])
            yield from frontend(dep)


def frontend_license(package):
    # SunCalc 1.9.0 ships the two-clause BSD text only in LICENSE.
    if (package["name"], package["version"]) == ("suncalc", "1.9.0"):
        return package.get("license", "BSD-2-Clause")
    return package.get("license")


def generate(source, env):
    def read(*args):
        return subprocess.check_output(args, cwd=source, env=env, text=True).strip()

    native = source / "src-tauri"
    folder = native / "credits"
    folder.mkdir()
    shutil.copyfile(source / "LICENSE", folder / "LICENSE.txt")
    rust = Path(read("rustc", "--print", "sysroot")) / "share/doc/rust"
    shutil.copyfile(rust / "COPYRIGHT-library.html", folder / "Rust-library.html")

    # Include build dependencies too. Some macros and tools emit code into the app.
    graph = json.loads(read("cargo", "metadata", "--format-version", "1", "--locked",
                            "--manifest-path", "src-tauri/Cargo.toml",
                            "--filter-platform", "aarch64-apple-darwin"))
    crates = {p["name"]: Path(p["manifest_path"]).parent for p in graph["packages"]}
    (root,) = json.loads(read("pnpm", "list", "--prod", "--depth", "Infinity", "--json"))
    expected = json.loads((source / "package.json").read_text())["dependencies"]
    if set(expected) != set(root.get("dependencies", {})):
        raise ValueError("Production dependency inventory does not match package.json")
    groups = defaultdict(set)

    def record(name, version, license_id, url, texts):
        if not license_id or not texts or any(not t.strip() for t in texts):
            raise ValueError(f"Review missing license information for {name} {version}")
        label = f"{name} {version} ({license_id})\n  {url}"
        for text in texts:
            groups[text.strip()].add(label)

    # A few published archives omit the license shared by their workspace.
    shared = {"alloc-stdlib": "alloc-no-stdlib", "selectors": "cssparser",
              "tauri-plugin": "tauri"}
    mit = (crates["tauri"] / "LICENSE-MIT").read_text()
    terms = mit[mit.index("Permission is hereby granted"):]
    for p in graph["packages"]:
        if p["id"] in graph["workspace_members"]:
            continue
        name, version = p["name"], p["version"]
        path = Path(p["manifest_path"]).parent
        files = license_files(path)
        if not files and name in shared:
            files = license_files(crates[shared[name]])
        texts = [f.read_text() for f in files]
        if not files and p["repository"] == "https://github.com/madsmtm/objc2" and "MIT" in p["license"]:
            texts = ["objc2 contributors · MIT License\n"
                     "https://github.com/madsmtm/objc2/blob/d7d2fa23ceaa5e6096c923b081040e5d81b3b9df/LICENSE.md\n\n" + terms]
        record(name, version, p["license"],
               f"https://static.crates.io/crates/{name}/{name}-{version}.crate", texts)

    for path in sorted(set(frontend(root))):
        p = json.loads((path / "package.json").read_text())
        name, version = p["name"], p["version"]
        files = license_files(path)
        if name in ("@tauri-apps/plugin-autostart", "@tauri-apps/plugin-store"):
            files += license_files(crates[name.replace("@tauri-apps/", "tauri-")])
        texts = [f.read_text() for f in files]
        if not files and name in ("locate-character", "is-reference") and p["license"] == "MIT":
            texts = [f"Author: {p['author']}\nMIT License\n\n" + terms]
        record(name, version, frontend_license(p),
               f"https://www.npmjs.com/package/{name}/v/{version}", texts)

    with (folder / "ThirdParty.txt").open("w", encoding="utf-8") as out:
        print("Welkin third-party notices\n", file=out)
        print("Includes build dependencies. Identical texts are grouped. Packages may appear", file=out)
        print("under multiple notices. License alternatives remain alternatives.", file=out)
        print("Unmodified sources, including MPL-2.0 code, are available at the URLs below.", file=out)
        print("See Rust-library.html for the Rust standard library.", file=out)
        for text, labels in sorted(groups.items(), key=lambda item: sorted(item[1])):
            print("\n" + "=" * 72, *sorted(labels), "", text, sep="\n", file=out)
