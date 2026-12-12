"""Offline checks for the local package guardrails."""

import json
import os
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
        self.assertEqual(package.check_version(self.root), "1.2.3")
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
        for marker in (b"report_benchmark", b"Preview date", os.fsencode(Path.home())):
            (self.root / "scene").write_bytes(b"prefix\0" + marker)
            with self.assertRaises(ValueError):
                package.check_files(self.root, {"scene"})

    @patch.dict(os.environ, {"VITE_BENCHMARK": "1", "APPLE_SIGNING_IDENTITY": "example",
                             "APPLE_ID": "example", "RUSTFLAGS": "example"})
    @patch.object(package, "run")
    def test_build_is_local_and_locked(self, run):
        package.build(self.root)
        install, build = run.call_args_list
        self.assertIn("--frozen-lockfile", install.args)
        self.assertEqual(build.args[-2:], ("--", "--locked"))
        for call in (install, build):
            env = call.kwargs["env"]
            self.assertEqual(env["APPLE_SIGNING_IDENTITY"], "-")
            self.assertFalse({"VITE_BENCHMARK", "APPLE_ID", "RUSTFLAGS"} & env.keys())
            self.assertIn(f"--remap-path-prefix={Path.home()}=", env["CARGO_ENCODED_RUSTFLAGS"])


if __name__ == "__main__":
    unittest.main()
