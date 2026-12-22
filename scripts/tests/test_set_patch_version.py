"""Unit tests for scripts/set-patch-version.py. They work on a copy of the three files, never on the repository's own.

Run from the repo root: python3 -B -m unittest scripts/tests/test_set_patch_version.py
"""
import contextlib
import importlib.util
import io
import json
import pathlib
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("set_patch_version", ROOT / "scripts/set-patch-version.py")
mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mod)
PATHS = (mod.ANDROID, mod.CONFIG, mod.XCODE)


class PatchVersionTest(unittest.TestCase):
    """The copy starts from the repository's real files, set to name 1.14, versionCode 124, build 69."""

    def setUp(self):
        (ROOT / ".tmp").mkdir(exist_ok=True)
        holder = tempfile.TemporaryDirectory(dir=ROOT / ".tmp")
        self.addCleanup(holder.cleanup)
        self.root = pathlib.Path(holder.name)
        for path in PATHS:
            (self.root / path).parent.mkdir(parents=True, exist_ok=True)
            (self.root / path).write_bytes((ROOT / path).read_bytes())
        (self.root / "other.txt").write_text("versionName=1.14\n")
        self.set_numbers("1.14", "124", "69")

    def set_numbers(self, name, code, number):
        for path, changes in {
            mod.ANDROID: [(mod.ANDROID_NAME, name), (mod.ANDROID_CODE, code)],
            mod.CONFIG: [(mod.IOS_NAME, name), (mod.IOS_NUMBER, number)],
            mod.XCODE: [(mod.XCODE_NAME, name), (mod.XCODE_NUMBER, number)],
        }.items():
            for pattern, value in changes:
                self.edit(path, lambda text, p=pattern, v=value: mod.replace(text, p, v))

    def edit(self, path, change):
        file = self.root / path
        file.write_bytes(change(file.read_bytes().decode()).encode())

    def snapshot(self):
        return {str(f.relative_to(self.root)): f.read_bytes() for f in self.root.rglob("*") if f.is_file()}

    def run_command(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = mod.main(["set-patch-version.py", *args], self.root)
        return code, out.getvalue(), err.getvalue()

    def changed_lines(self, before):
        """{path: [(old line, new line)]} for everything under the folder."""
        after = self.snapshot()
        self.assertEqual(set(after), set(before))
        changed = {}
        for path, data in before.items():
            old, new = data.splitlines(keepends=True), after[path].splitlines(keepends=True)
            self.assertEqual(len(old), len(new))
            pairs = [(a.strip().decode(), b.strip().decode()) for a, b in zip(old, new) if a != b]
            if pairs:
                changed[path] = pairs
        return changed

    def test_two_part_name_gains_a_third_number_and_nothing_else_changes(self):
        before = self.snapshot()
        code, out, _ = self.run_command()
        self.assertEqual(code, 0)
        self.assertEqual(out, "Version name: 1.14 -> 1.14.1 (Android and iOS)\n"
                              "Android versionCode: 124 -> 125\niOS build number: 69 -> 70\n")
        xcode = [("CURRENT_PROJECT_VERSION = 69;", "CURRENT_PROJECT_VERSION = 70;"),
                 ("MARKETING_VERSION = 1.14;", "MARKETING_VERSION = 1.14.1;")]
        self.assertEqual(self.changed_lines(before), {
            mod.ANDROID: [("versionName=1.14", "versionName=1.14.1"), ("versionCode=124", "versionCode=125")],
            mod.CONFIG: [('"marketingVersion": "1.14",', '"marketingVersion": "1.14.1",'),
                         ('"buildNumber": "69",', '"buildNumber": "70",')],
            mod.XCODE: xcode + xcode,
        })
        json.loads((self.root / mod.CONFIG).read_text())

    def test_three_part_name_is_raised(self):
        self.set_numbers("1.14.1", "125", "70")
        self.assertEqual(self.run_command()[0], 0)
        self.assertIn(b"versionName=1.14.2\nversionCode=126", (self.root / mod.ANDROID).read_bytes())
        self.set_numbers("1.14.9", "199", "99")
        self.assertEqual(self.run_command()[0], 0)
        self.assertIn(b"versionName=1.14.10\nversionCode=200", (self.root / mod.ANDROID).read_bytes())

    def test_files_that_disagree_are_refused(self):
        cases = {
            "name differs on Android": (mod.ANDROID, "versionName=1.14", "versionName=1.13"),
            "name differs in the config": (mod.CONFIG, '"marketingVersion": "1.14"', '"marketingVersion": "1.15"'),
            "build number differs in the config": (mod.CONFIG, '"buildNumber": "69"', '"buildNumber": "70"'),
            "one Xcode name differs": (mod.XCODE, "MARKETING_VERSION = 1.14;", "MARKETING_VERSION = 1.13;"),
            "one Xcode number differs": (mod.XCODE, "CURRENT_PROJECT_VERSION = 69;", "CURRENT_PROJECT_VERSION = 68;"),
            "one Xcode setting is missing": (mod.XCODE, "MARKETING_VERSION = 1.14;", ""),
            "versionCode is not a number": (mod.ANDROID, "versionCode=124", "versionCode=x"),
            "versionCode is there twice": (mod.ANDROID, "versionCode=124", "versionCode=124\nversionCode=125"),
        }
        original = self.snapshot()
        for label, (path, old, new) in cases.items():
            with self.subTest(label):
                self.edit(path, lambda text: text.replace(old, new, 1))
                before = self.snapshot()
                self.assertNotEqual(before, original)
                code, out, err = self.run_command()
                self.assertEqual((code, out), (1, ""))
                self.assertIn("Nothing was changed.", err)
                self.assertEqual(self.snapshot(), before)
                (self.root / path).write_bytes(original[path])

    def test_other_name_forms_are_refused(self):
        for name in ("1", "1.14.1.2", "1.14-rc1", "01.2"):
            self.set_numbers(name, "124", "69")
            before = self.snapshot()
            self.assertEqual(self.run_command()[0], 1)
            self.assertEqual(self.snapshot(), before)

    def test_numbers_cannot_be_chosen(self):
        before = self.snapshot()
        code, _, err = self.run_command("1.15")
        self.assertEqual(code, 1)
        self.assertIn("takes no arguments", err)
        self.assertEqual(self.snapshot(), before)


if __name__ == "__main__":
    unittest.main()
