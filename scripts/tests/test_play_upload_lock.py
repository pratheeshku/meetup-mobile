"""Checks of scripts/requirements-play-upload.txt, the lock of the Play upload libraries (GSG-37). No network.

Run from the repo root: python3 -B -m unittest scripts/tests/test_play_upload_lock.py
"""
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
LOCK = ROOT / "scripts/requirements-play-upload.txt"
DIRECT = ROOT / "scripts/requirements-play-upload.in"
INSTALL = ('"$RUNNER_TEMP/play-venv/bin/pip" install --disable-pip-version-check --require-hashes '
           "-r scripts/requirements-play-upload.txt")
PIN = re.compile(r"([a-z0-9][a-z0-9.-]*)==(\d[\w.]*)")


def entries(file):
    """The requirements of one file, continuation lines joined, comments and empty lines dropped."""
    lines = [line for line in file.read_text().splitlines() if not line.lstrip().startswith("#")]
    return [line.strip() for line in "\n".join(lines).replace("\\\n", " ").splitlines() if line.strip()]


class PlayUploadLockTest(unittest.TestCase):
    def test_every_package_is_pinned_exactly_with_a_hash(self):
        found = entries(LOCK)
        self.assertGreater(len(found), 3)
        for entry in found:
            pin, *hashes = entry.split()
            self.assertIsNotNone(PIN.fullmatch(pin), entry)
            self.assertGreater(len(hashes), 0, f"{pin} has no hash")
            for value in hashes:
                self.assertRegex(value, r"^--hash=sha256:[0-9a-f]{64}$", pin)
        names = [entry.split("==")[0] for entry in found]
        self.assertEqual(len(names), len(set(names)))

    def test_the_three_direct_packages_keep_their_versions(self):
        direct = ["google-api-python-client==2.202.0", "google-auth==2.62.1", "google-auth-httplib2==0.4.4"]
        self.assertEqual(entries(DIRECT), direct)
        pins = [entry.split()[0] for entry in entries(LOCK)]
        for pin in direct:
            self.assertIn(pin, pins)

    def test_both_workflows_install_only_from_the_lock_with_hash_checking(self):
        users = {}
        for file in (ROOT / ".github/workflows").glob("*.y*ml"):
            lines = [line.strip() for line in file.read_text().splitlines()
                     if "requirements-play-upload" in line or "play-venv/bin/pip" in line]
            if lines:
                users[file.name] = lines
        self.assertEqual(users, {"android-production-release.yml": [INSTALL], "staging-release.yml": [INSTALL]})


if __name__ == "__main__":
    unittest.main()
