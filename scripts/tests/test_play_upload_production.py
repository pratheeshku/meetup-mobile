"""Unit tests for scripts/play-upload-production.py (no network, no Google libraries)."""
import importlib.util
import io
import pathlib
import unittest
from contextlib import redirect_stderr

SCRIPT = pathlib.Path(__file__).resolve().parent.parent / "play-upload-production.py"
_spec = importlib.util.spec_from_file_location("play_upload_production", SCRIPT)
mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mod)


class FixedTargetTest(unittest.TestCase):
    def test_package_is_the_production_app(self):
        self.assertEqual(mod.PACKAGE_NAME, "org.duckdns.meetups")

    def test_track_is_internal_only(self):
        self.assertEqual(mod.TRACK, "internal")

    def test_script_never_names_production_track_or_rollout(self):
        source = SCRIPT.read_text()
        for forbidden in ('"production"', "userFraction", "releaseNotes", "inProgress", "listings"):
            self.assertNotIn(forbidden, source)


class ParseArgsTest(unittest.TestCase):
    def test_two_paths(self):
        self.assertEqual(mod.parse_args(["x", "a.aab", "sa.json"]), ("a.aab", "sa.json"))

    def test_wrong_count_gives_usage(self):
        for argv in (["x"], ["x", "a.aab"], ["x", "a", "b", "c"]):
            with self.assertRaises(mod.UploadError) as ctx:
                mod.parse_args(argv)
            self.assertEqual(str(ctx.exception), mod.USAGE)

    def test_empty_path_gives_usage(self):
        with self.assertRaises(mod.UploadError):
            mod.parse_args(["x", "", "sa.json"])
        with self.assertRaises(mod.UploadError):
            mod.parse_args(["x", "a.aab", "  "])

    def test_main_usage_error_exits_1_on_stderr(self):
        err = io.StringIO()
        with redirect_stderr(err):
            code = mod.main(["x"])
        self.assertEqual(code, 1)
        self.assertEqual(err.getvalue().strip(), f"ERROR: {mod.USAGE}")


class FailureMessageTest(unittest.TestCase):
    PLAY_DUPLICATE = "APK specifies a version code that has already been used."

    def test_repeated_version_code_detected(self):
        self.assertTrue(mod.is_repeated_version_code(self.PLAY_DUPLICATE))
        self.assertTrue(mod.is_repeated_version_code("Version code 121 has already been used."))

    def test_other_messages_not_duplicate(self):
        self.assertFalse(mod.is_repeated_version_code("The caller does not have permission"))
        self.assertFalse(mod.is_repeated_version_code(""))
        self.assertFalse(mod.is_repeated_version_code(None))

    def test_duplicate_reason_says_no_number_changed(self):
        reason = mod.describe_api_error(403, "PERMISSION_DENIED", self.PLAY_DUPLICATE)
        self.assertIn("Play already has this versionCode", reason)
        self.assertIn("no number was changed", reason)
        self.assertIn(self.PLAY_DUPLICATE, reason)

    def test_generic_reason(self):
        reason = mod.describe_api_error(403, "PERMISSION_DENIED", "The caller does not have permission")
        self.assertEqual(reason, "Google Play API call failed: 403 PERMISSION_DENIED: The caller does not have permission")


if __name__ == "__main__":
    unittest.main()
