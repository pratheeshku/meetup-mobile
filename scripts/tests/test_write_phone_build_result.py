"""Unit tests for scripts/write-phone-build-result.py and the workflow steps that feed it (no network).

Run from the repo root: python3 -B -m unittest scripts/tests/test_write_phone_build_result.py
The workflow checks need PyYAML and are skipped without it. Scratch files go to .tmp/.
"""
import contextlib
import importlib.util
import io
import json
import os
import pathlib
import subprocess
import tempfile
import unittest
from datetime import datetime, timezone

try:
    import yaml
except ImportError:
    yaml = None

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts/write-phone-build-result.py"
_spec = importlib.util.spec_from_file_location("write_phone_build_result", SCRIPT)
mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mod)

SHA = "a" * 40
AAB = "b" * 64
NOW = datetime(2026, 12, 22, 13, 4, 0, tzinfo=timezone.utc)
COMMON_FIELDS = ["result_version", "run_number", "commit", "platform", "version_name", "build_number", "build_result",
                 "failed_step", "upload_result", "upload_reason"]
TIMES = ["started_at", "finished_at"]


def scratch():
    (ROOT / ".tmp").mkdir(exist_ok=True)
    return tempfile.TemporaryDirectory(dir=ROOT / ".tmp")


def jobs(platform, *steps):
    """The API's job list, in the shape GitHub returns it."""
    return [
        {"name": "Only main may run this", "steps": [{"name": "Set up job", "conclusion": "success"}]},
        {"name": mod.BUILD_JOB[platform], "steps": [{"name": n, "conclusion": c} for n, c in steps]},
    ]


class ResultCase(unittest.TestCase):
    def setUp(self):
        holder = scratch()
        self.addCleanup(holder.cleanup)
        self.root = pathlib.Path(holder.name)
        (self.root / "android").mkdir()
        (self.root / "config").mkdir()
        (self.root / "android/version.properties").write_text("# note\nversionName=1.14.1\nversionCode=125\n")
        (self.root / "config/appConfig.json").write_text(
            json.dumps({"ios": {"marketingVersion": "1.14.1", "buildNumber": "70"}}))

    def build(self, platform, api_jobs=(), **env):
        base = {"RUN_NUMBER": "42", "GITHUB_SHA": SHA, "STARTED_AT": "2026-12-22T12:30:00Z"}
        return mod.build_result_file(platform, {**base, **env}, self.root, NOW,
                                     fetch=lambda _env: list(api_jobs), wait=lambda _s: None)


class AndroidTest(ResultCase):
    PASSED = {"BUILD_JOB_RESULT": "success", "AAB_SHA256": AAB, "CREATED_TAG": "android-prod-v1.14.1-125",
              "UPLOAD_JOB_RESULT": "success"}

    def test_pass(self):
        result = self.build("android", UPLOAD_RESULT="uploaded", UPLOAD_REASON="", **self.PASSED)
        self.assertEqual(result, {
            "result_version": 1, "run_number": "42", "commit": SHA, "platform": "android",
            "version_name": "1.14.1", "build_number": 125, "build_result": "pass", "failed_step": None,
            "upload_result": "uploaded", "upload_reason": None, "aab_sha256": AAB,
            "tag": "android-prod-v1.14.1-125",
            "started_at": "2026-12-22T12:30:00Z", "finished_at": "2026-12-22T13:04:00Z"})
        self.assertEqual(list(result), COMMON_FIELDS + ["aab_sha256", "tag"] + TIMES)

    def test_build_failed(self):
        api = jobs("android", ("Version guard", "failure"), ("Verify the AAB", "skipped"))
        result = self.build("android", api, BUILD_JOB_RESULT="failure", UPLOAD_JOB_RESULT="skipped")
        self.assertEqual((result["build_result"], result["failed_step"]), ("fail", "Version guard"))
        self.assertEqual((result["upload_result"], result["upload_reason"]), ("skipped", "build failed"))
        self.assertEqual((result["version_name"], result["build_number"]), ("1.14.1", 125))
        self.assertIsNone(result["aab_sha256"])
        self.assertIsNone(result["tag"])

    def test_upload_failed_leaves_the_build_passed(self):
        for reason in sorted(mod.UPLOAD_REASONS["failed"]):
            result = self.build("android", UPLOAD_RESULT="failed", UPLOAD_REASON=reason, **self.PASSED)
            self.assertEqual((result["build_result"], result["upload_result"], result["upload_reason"]),
                             ("pass", "failed", reason))
            self.assertEqual(result["tag"], "android-prod-v1.14.1-125")

    def test_upload_skipped(self):
        result = self.build("android", UPLOAD_RESULT="skipped", UPLOAD_REASON="no Play credentials", **self.PASSED)
        self.assertEqual((result["build_result"], result["upload_result"], result["upload_reason"]),
                         ("pass", "skipped", "no Play credentials"))

    def test_any_other_reason_text_is_replaced(self):
        result = self.build("android", UPLOAD_RESULT="failed", UPLOAD_REASON="someone@example.test refused",
                            **self.PASSED)
        self.assertEqual((result["upload_result"], result["upload_reason"]), ("failed", "reason not known"))
        self.assertNotIn("example.test", json.dumps(result))

    def test_upload_job_without_outputs(self):
        result = self.build("android", **self.PASSED)
        self.assertEqual((result["upload_result"], result["upload_reason"]), ("failed", "reason not known"))
        result = self.build("android", **{**self.PASSED, "UPLOAD_JOB_RESULT": "cancelled"})
        self.assertEqual((result["upload_result"], result["upload_reason"]),
                         ("skipped", "cancelled or timed out before upload"))

    def test_cancelled(self):
        step = "Build and sign the production AAB (versionCode preserved, no bump)"
        api = jobs("android", ("Version guard", "success"), (step, "cancelled"))
        result = self.build("android", api, BUILD_JOB_RESULT="cancelled", UPLOAD_JOB_RESULT="skipped")
        self.assertEqual((result["build_result"], result["failed_step"]), ("fail", step))
        self.assertEqual((result["upload_result"], result["upload_reason"]),
                         ("skipped", "cancelled or timed out before upload"))

    def test_tag_not_created_is_visible(self):
        result = self.build("android", UPLOAD_RESULT="uploaded", **{**self.PASSED, "CREATED_TAG": ""})
        self.assertEqual((result["build_result"], result["tag"]), ("pass", None))


class IosTest(ResultCase):
    def test_pass(self):
        result = self.build("ios", BUILD_JOB_RESULT="success", UPLOAD_OUTCOME="success")
        self.assertEqual(list(result), COMMON_FIELDS + TIMES)
        self.assertEqual((result["platform"], result["version_name"], result["build_number"]), ("ios", "1.14.1", 70))
        self.assertEqual((result["build_result"], result["failed_step"]), ("pass", None))
        self.assertEqual((result["upload_result"], result["upload_reason"]), ("uploaded", None))

    def test_build_failed(self):
        api = jobs("ios", ("Install Pods", "failure"), (mod.IOS_UPLOAD_STEP, "skipped"))
        result = self.build("ios", api, BUILD_JOB_RESULT="failure", UPLOAD_OUTCOME="skipped")
        self.assertEqual((result["build_result"], result["failed_step"]), ("fail", "Install Pods"))
        self.assertEqual((result["upload_result"], result["upload_reason"]), ("skipped", "build failed"))

    def test_upload_failed_is_a_failed_build_at_that_step(self):
        api = jobs("ios", ("Install Pods", "success"), (mod.IOS_UPLOAD_STEP, "failure"))
        for outcome in ("failure", ""):
            result = self.build("ios", api, BUILD_JOB_RESULT="failure", UPLOAD_OUTCOME=outcome)
            self.assertEqual((result["build_result"], result["failed_step"]), ("fail", mod.IOS_UPLOAD_STEP))
            self.assertEqual((result["upload_result"], result["upload_reason"]),
                             ("failed", "App Store Connect upload failed"))

    def test_cancelled_before_and_during_the_upload(self):
        api = jobs("ios", ("Install Pods", "cancelled"))
        result = self.build("ios", api, BUILD_JOB_RESULT="cancelled", UPLOAD_OUTCOME="skipped")
        self.assertEqual((result["build_result"], result["upload_result"], result["upload_reason"]),
                         ("fail", "skipped", "cancelled or timed out before upload"))
        api = jobs("ios", (mod.IOS_UPLOAD_STEP, "cancelled"))
        result = self.build("ios", api, BUILD_JOB_RESULT="cancelled", UPLOAD_OUTCOME="cancelled")
        self.assertEqual((result["upload_result"], result["upload_reason"]),
                         ("failed", "cancelled or timed out during upload"))


class RunNumberTest(ResultCase):
    def test_hand_run_has_an_empty_run_number(self):
        result = self.build("ios", RUN_NUMBER="", BUILD_JOB_RESULT="success", UPLOAD_OUTCOME="success")
        self.assertEqual(result["run_number"], "")

    def test_bad_run_number_is_refused_and_nothing_is_written(self):
        out = self.root / "result.json"
        for bad in ("12a", "-1", "1 2", "1\n", "$(id)", "\u0661"):
            env = {"RUN_NUMBER": bad, "GITHUB_SHA": SHA, "BUILD_JOB_RESULT": "success"}
            err = io.StringIO()
            with contextlib.redirect_stderr(err):
                self.assertEqual(mod.main(["x", "ios", str(out)], env, self.root), 1)
            self.assertNotIn(bad.strip(), err.getvalue())
            self.assertFalse(out.exists())

    def test_unknown_commit_is_refused(self):
        with self.assertRaises(mod.ResultError):
            self.build("ios", GITHUB_SHA="main", BUILD_JOB_RESULT="success")


class FailedStepTest(ResultCase):
    def test_asks_again_then_uses_the_job_name(self):
        waits = []

        def no_answer(_env):
            raise OSError("no answer")

        name = mod.find_failed_step({}, "the job", no_answer, waits.append)
        self.assertEqual((name, waits), ("the job", [5, 5]))

    def test_a_failure_wins_over_a_later_cancelled_step(self):
        api = jobs("ios", ("A", "cancelled"), ("B", "failure"))
        self.assertEqual(mod.failed_step(api, mod.BUILD_JOB["ios"]), "B")


class MainTest(ResultCase):
    def test_writes_the_file_and_the_summary(self):
        out, summary = self.root / "result.json", self.root / "summary.md"
        summary.write_text("earlier\n")
        env = {"RUN_NUMBER": "7", "GITHUB_SHA": SHA, "BUILD_JOB_RESULT": "success", "UPLOAD_OUTCOME": "success",
               "STARTED_AT": "2026-12-22T13:04:00Z", "GITHUB_STEP_SUMMARY": str(summary), "GITHUB_TOKEN": "tok-secret"}
        log = io.StringIO()
        with contextlib.redirect_stdout(log):
            self.assertEqual(mod.main(["x", "ios", str(out)], env, self.root), 0)
        text = out.read_text()
        self.assertEqual(json.loads(text)["run_number"], "7")
        shown = summary.read_text()
        self.assertTrue(shown.startswith("earlier\n"))
        self.assertIn("Started: 22-Dec-2026 09:04 PM (Singapore)", shown)
        self.assertIn(text.strip(), shown)
        self.assertNotIn("tok-secret", text + shown + log.getvalue())
        self.assertEqual(log.getvalue(), "Result file written.\n")

    def test_unknown_platform_is_refused(self):
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(mod.main(["x", "web", "f"], {}, self.root), 1)


@unittest.skipUnless(yaml, "PyYAML is not installed")
class WorkflowTest(unittest.TestCase):
    FILES = {"android": "android-production-release.yml", "ios": "ios-testflight.yml"}

    @classmethod
    def setUpClass(cls):
        folder = ROOT / ".github/workflows"
        cls.flows = {p: yaml.safe_load((folder / f).read_text()) for p, f in cls.FILES.items()}

    def step(self, platform, job, name):
        return next(s for s in self.flows[platform]["jobs"][job]["steps"] if s.get("name") == name)

    def run_step(self, step, **env):
        """Run a step's own script; returns (exit code, outputs, log)."""
        with scratch() as folder:
            files = {n: os.path.join(folder, n) for n in ("GITHUB_OUTPUT", "GITHUB_STEP_SUMMARY", "PLAY_RESULT_PATH")}
            pathlib.Path(files["PLAY_RESULT_PATH"]).write_text(env.pop("PLAY_TEXT", ""))
            done = subprocess.run(["bash", "-e", "-c", step["run"]], capture_output=True, text=True,
                                  env={"PATH": os.environ["PATH"], **files, **env})
            out = pathlib.Path(files["GITHUB_OUTPUT"])
            lines = out.read_text().splitlines() if out.exists() else []
            return done.returncode, dict(line.split("=", 1) for line in lines), done.stdout + done.stderr

    def test_started_by_hand_or_api_only_with_an_optional_run_number(self):
        for flow in self.flows.values():
            triggers = flow[True]  # YAML 1.1 reads the key `on` as true
            self.assertEqual(list(triggers), ["workflow_dispatch"])
            self.assertFalse(triggers["workflow_dispatch"]["inputs"]["run_number"]["required"])

    def test_inputs_are_never_part_of_a_command(self):
        for flow in self.flows.values():
            for job in flow["jobs"].values():
                for step in job["steps"]:
                    self.assertNotIn("inputs.", step.get("run", ""))

    def test_actions_are_pinned_by_commit(self):
        """Every workflow file of the repository: actions by full commit, with the version as a trailing comment."""
        files = sorted((ROOT / ".github/workflows").glob("*.y*ml"))
        self.assertGreaterEqual(len(files), 6)
        for file in files:
            jobs = yaml.safe_load(file.read_text())["jobs"].values()
            used = [part["uses"] for job in jobs for part in [job, *job.get("steps", [])] if "uses" in part]
            for name in used:
                self.assertRegex(name, r"@[0-9a-f]{40}$", file.name)
            lines = [line for line in file.read_text().splitlines() if line.lstrip(" -").startswith("uses:")]
            self.assertEqual(len(lines), len(used), file.name)
            for line in lines:
                self.assertRegex(line, r"@[0-9a-f]{40} # v\d+\.\d+\.\d+$", file.name)

    def test_the_result_job_always_runs_after_the_ref_check_without_an_environment(self):
        for platform, flow in self.flows.items():
            job = flow["jobs"]["result"]
            self.assertEqual(job["if"], "${{ always() && needs.ref-check.result == 'success' }}")
            self.assertNotIn("environment", job)
            self.assertNotIn("secrets.", json.dumps(job))
            self.assertEqual(job["steps"][-1]["with"]["name"], "phone-build-result")
            self.assertIn(f"write-phone-build-result.py {platform} ", job["steps"][-2]["run"])

    def test_the_script_names_the_jobs_and_steps_of_the_workflows(self):
        self.assertEqual(self.flows["android"]["jobs"]["build"]["name"], mod.BUILD_JOB["android"])
        self.assertEqual(self.flows["ios"]["jobs"]["testflight"]["name"], mod.BUILD_JOB["ios"])
        self.assertEqual(self.step("ios", "testflight", mod.IOS_UPLOAD_STEP)["id"], "export")

    def test_the_run_number_step(self):
        for platform in self.flows:
            step = self.step(platform, "ref-check", "Refuse a run number that is not digits only")
            for good in ("", "7", "0042"):
                self.assertEqual(self.run_step(step, RUN_NUMBER=good)[0], 0)
            for bad in ("7a", "$(id)", "1\n2", "1; id", " "):
                code, _, log = self.run_step(step, RUN_NUMBER=bad)
                self.assertEqual((code, log), (1, "::error::run_number must be digits only.\n"))

    def test_the_play_outcome_step_gives_the_fixed_words(self):
        step = self.step("android", "play-upload", "Write the upload outcome to the run summary")
        ok = {"JOB_STATUS": "success", "SECRET_PRESENT": "true", "CHECKOUT_OUTCOME": "success",
              "DOWNLOAD_OUTCOME": "success", "DEPS_OUTCOME": "success", "UPLOAD_OUTCOME": "success",
              "ARTIFACT_NAME": "a", "VERSION_CODE": "125"}
        failed = {"UPLOAD_OUTCOME": "failure"}
        none = {"CHECKOUT_OUTCOME": "skipped", "DOWNLOAD_OUTCOME": "skipped", "DEPS_OUTCOME": "skipped",
                "UPLOAD_OUTCOME": "skipped"}
        cases = [
            ({}, "uploaded", ""),
            ({"SECRET_PRESENT": "false", **none}, "skipped", "no Play credentials"),
            ({"DEPS_OUTCOME": "failure", "UPLOAD_OUTCOME": "skipped"}, "failed", "upload preparation failed"),
            ({"PLAY_TEXT": "ERROR: Play already has this versionCode (x)\n", **failed}, "failed",
             "version code already used"),
            ({"PLAY_TEXT": "ERROR: Google Play API call failed: 403 X: y\n", **failed}, "failed", "refused by Play"),
            ({"PLAY_TEXT": "ERROR: could not load the service account credentials (ValueError)\n", **failed}, "failed",
             "Play credentials not usable"),
            ({"PLAY_TEXT": "ERROR: upload failed before Play answered (OSError)\n", **failed}, "failed",
             "no answer from Play"),
            (failed, "failed", "reason not known"),
            ({"JOB_STATUS": "cancelled", "UPLOAD_OUTCOME": "cancelled"}, "failed",
             "cancelled or timed out during upload"),
            ({"JOB_STATUS": "cancelled", "DEPS_OUTCOME": "cancelled", "UPLOAD_OUTCOME": "skipped"}, "skipped",
             "cancelled or timed out before upload"),
        ]
        for change, result, words in cases:
            code, outputs, _ = self.run_step(step, **{**ok, **change})
            self.assertEqual((code, outputs), (0, {"UPLOAD_RESULT": result, "UPLOAD_REASON": words}), change)
            if words:
                self.assertIn(words, mod.UPLOAD_REASONS[result])


if __name__ == "__main__":
    unittest.main()
