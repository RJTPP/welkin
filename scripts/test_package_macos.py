"""Offline checks for the local package guardrails."""

import json
import os
import plistlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import package_macos as package


class PackageTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)

    def test_public_art_inventory(self):
        public = Path(__file__).resolve().parents[1] / "public"
        package.check_files(public, package.PAINTINGS)

    def test_holiday_mockups_are_not_public_assets(self):
        for name in package.PAINTINGS:
            (self.root / name).touch()
        (self.root / "christmas.png").touch()
        with self.assertRaises(ValueError):
            package.check_files(self.root, package.PAINTINGS)

    def test_version_agreement(self):
        native = self.root / "src-tauri"
        native.mkdir()
        manifest = json.dumps({"version": "1.2.3"})
        (self.root / "package.json").write_text(manifest)
        (native / "tauri.conf.json").write_text(manifest)
        fields = 'name = "welkin"\nversion = "1.2.3"'
        (native / "Cargo.toml").write_text("[package]\n" + fields)
        lock = native / "Cargo.lock"
        lock.write_text("[[package]]\n" + fields)
        with self.assertRaisesRegex(ValueError, "bundleVersion"):
            package.check_version(self.root)
        config = {"version": "1.2.3", "bundle": {"macOS": {"bundleVersion": "5"}}}
        (native / "tauri.conf.json").write_text(json.dumps(config))
        self.assertEqual(package.check_version(self.root), ("1.2.3", "5"))
        lock.write_text("[[package]]\n" + fields.replace("1.2.3", "1.2.2"))
        with self.assertRaises(ValueError):
            package.check_version(self.root)

    def test_unexpected_payload(self):
        (self.root / "scene").write_bytes(b"ok")
        package.check_files(self.root, {"scene"})
        with self.assertRaises(ValueError):
            package.check_files(self.root, {"scene", "missing"})
        (self.root / "extra").touch()
        with self.assertRaises(ValueError):
            package.check_files(self.root, {"scene"})
        (self.root / "alias").symlink_to("scene")
        with self.assertRaises(ValueError):
            package.check_files(self.root, {"scene", "extra", "alias"})

    def test_development_markers(self):
        for marker in (b"report_benchmark", b"Preview date", b"127.0.0.1:17432",
                       b"app.welkin.rehearsal.", os.fsencode(Path.home())):
            (self.root / "scene").write_bytes(b"prefix\0" + marker)
            with self.assertRaises(ValueError):
                package.check_files(self.root, {"scene"})

    @patch.dict(os.environ, {"VITE_BENCHMARK": "1", "WELKIN_REHEARSAL_DIR": "test", "APPLE_SIGNING_IDENTITY": "example",
                             "APPLE_ID": "example", "RUSTFLAGS": "example"})
    @patch.object(package.notices, "generate")
    @patch.object(package, "run")
    def test_build_is_local_and_locked(self, run, generate):
        package.build(self.root, "0.1.0-beta.3")
        install, build = run.call_args_list
        generate.assert_called_once_with(self.root, install.kwargs["env"])
        config = json.loads(build.args[build.args.index("--config") + 1])
        self.assertEqual(config["version"], "0.1.0")
        self.assertEqual(config["bundle"]["macOS"]["bundleVersion"], "3")
        self.assertEqual(config["bundle"]["resources"], {"credits/": "credits/"})
        self.assertIn("--frozen-lockfile", install.args)
        self.assertEqual(build.args[-2:], ("--", "--locked"))
        for call in (install, build):
            env = call.kwargs["env"]
            self.assertEqual(env["APPLE_SIGNING_IDENTITY"], "-")
            self.assertFalse({"VITE_BENCHMARK", "WELKIN_REHEARSAL_DIR", "APPLE_ID", "RUSTFLAGS"} & env.keys())
            self.assertIn(f"--remap-path-prefix={Path.home()}=", env["CARGO_ENCODED_RUSTFLAGS"])

    def test_signed_location_entitlement(self):
        key = "com.apple.security.personal-information.location"
        package.check_location_entitlement(plistlib.dumps({key: True}))
        with self.assertRaisesRegex(ValueError, "location entitlement"):
            package.check_location_entitlement(b"")
        for values in ({}, {key: False}, {key: 1}, {key: "true"}):
            with self.assertRaisesRegex(ValueError, "location entitlement"):
                package.check_location_entitlement(plistlib.dumps(values))

    def test_location_usage_descriptions(self):
        info = dict(CFBundleIdentifier="app.welkin.desktop", CFBundleVersion="3",
                    CFBundleShortVersionString="0.1.0", LSMinimumSystemVersion="13.3",
                    NSLocationDefaultAccuracyReduced=True,
                    NSLocationUsageDescription="Daylight",
                    NSLocationWhenInUseUsageDescription="Daylight")
        package.check_identity(info, "0.1.0-beta.3")
        stable = dict(info, CFBundleVersion="4", CFBundleShortVersionString="1.0.0")
        package.check_identity(stable, "1.0.0", "4")
        for key, wrong in (("CFBundleVersion", "3"), ("CFBundleShortVersionString", "0.1.0")):
            with self.assertRaisesRegex(ValueError, "versions"):
                package.check_identity({**stable, key: wrong}, "1.0.0", "4")
        for value in (None, False, 1, "true"):
            with self.assertRaisesRegex(ValueError, "reduced location accuracy"):
                package.check_identity({**info, "NSLocationDefaultAccuracyReduced": value}, "0.1.0-beta.3")
        for key in ("NSLocationUsageDescription", "NSLocationWhenInUseUsageDescription"):
            for invalid in (None, " ", 123):
                with self.assertRaisesRegex(ValueError, "location usage"):
                    package.check_identity({**info, key: invalid}, "0.1.0-beta.3")

    def test_stable_mac_versions(self):
        self.assertEqual(package.mac_versions("1.0.0", "4"), ("1.0.0", "4"))
        self.assertEqual(package.mac_versions("1.0.1", "5"), ("1.0.1", "5"))
        for invalid in (None, 4, True, "", "0", "01", "4.1", "-1", " 4"):
            with self.assertRaises(ValueError):
                package.mac_versions("1.0.0", invalid)
        for version in ("1.0", "01.0.0", "1.00.0", "1.0.0-rc.1", "1.0.0+4", "0.1.0-beta.3"):
            with self.assertRaises(ValueError):
                package.mac_versions(version, "4")

    def test_numeric_mac_versions(self):
        self.assertEqual(package.mac_versions("1.2.3-beta.12"), ("1.2.3", "12"))
        for version in ("1.2.3", "1.2.3-beta.0", "1.2.3-beta.01", "1.2.3-rc.1"):
            with self.assertRaises(ValueError):
                package.mac_versions(version)

    def test_collect_notices(self):
        for name in ("LICENSE", "LICENSE-MIT", "NOTICES.md", "COPYRIGHT", "README"):
            (self.root / name).touch()
        files = package.notices.license_files(self.root)
        self.assertEqual({f.name for f in files}, {"LICENSE", "LICENSE-MIT", "NOTICES.md", "COPYRIGHT"})
        nested = {"path": "svelte", "dependencies": {"clsx": {"path": "clsx"}}}
        self.assertEqual(list(package.notices.frontend({"dependencies": {"svelte": nested}})),
                         [Path("svelte"), Path("clsx")])

    def test_suncalc_license_is_specific_to_reviewed_version(self):
        license_for = package.notices.frontend_license
        self.assertEqual(license_for({"name": "suncalc", "version": "1.9.0"}), "BSD-2-Clause")
        self.assertIsNone(license_for({"name": "suncalc", "version": "2.0.0"}))
        self.assertEqual(license_for({"name": "other", "version": "1.9.0", "license": "MIT"}), "MIT")


if __name__ == "__main__":
    unittest.main()
