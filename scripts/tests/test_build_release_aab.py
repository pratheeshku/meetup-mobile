"""Unit tests for scripts/build-release-aab.sh: where it looks for the signing file. Every run stops at that check.

Run from the repo root: python3 -B -m unittest scripts/tests/test_build_release_aab.py
"""
import os
import pathlib
import subprocess
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts/build-release-aab.sh"
VERSION_FILE = ROOT / "android/version.properties"


class SigningFilePathTest(unittest.TestCase):
    """HOME is an empty folder, so no signing file exists and no build can start."""

    def setUp(self):
        (ROOT / ".tmp").mkdir(exist_ok=True)
        holder = tempfile.TemporaryDirectory(dir=ROOT / ".tmp")
        self.addCleanup(holder.cleanup)
        self.home = pathlib.Path(holder.name)
        self.default = self.home / "secure/meetup/android-upload/key.properties"

    def run_script(self, key_properties_file=None):
        """Runs the script, checks that it failed without touching the version file, and returns its error text."""
        env = {k: v for k, v in os.environ.items() if k not in ("KEY_PROPERTIES_FILE", "STAGING_VERSION_CODE")}
        env["HOME"] = str(self.home)
        if key_properties_file is not None:
            env["KEY_PROPERTIES_FILE"] = str(key_properties_file)
        before = VERSION_FILE.read_bytes()
        result = subprocess.run(["bash", str(SCRIPT)], env=env, capture_output=True, text=True, timeout=60)
        self.assertEqual(VERSION_FILE.read_bytes(), before)
        self.assertNotEqual(result.returncode, 0)
        return result.stderr

    def test_unset_variable_uses_the_default_path(self):
        self.assertIn(f"signing file not found: {self.default} ", self.run_script())

    def test_exported_variable_wins_over_the_default_path(self):
        other = self.home / "elsewhere/other.properties"
        error = self.run_script(other)
        self.assertIn(f"signing file not found: {other} ", error)
        self.assertNotIn(str(self.default), error)


if __name__ == "__main__":
    unittest.main()
