"""Unit tests for the store release report (PB-07, PB-08): the workflow, its input checks and both behaviours of
scripts/report-release-build.sh. No network: curl is replaced by a stand-in.

Run from the repo root: python3 -B -m unittest scripts/tests/test_report_store_release.py
The workflow checks need PyYAML and are skipped without it. Scratch files go to .tmp/.
"""
import json
import os
import pathlib
import subprocess
import tempfile
import unittest

try:
    import yaml
except ImportError:
    yaml = None

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github/workflows"
REPORT = ROOT / "scripts/report-release-build.sh"
CHECK = ROOT / "scripts/check-store-release-report.sh"
PRODUCTION = "https://meetupaws.duckdns.org"
STAGING = "https://meetupstg.duckdns.org"
TOKEN = "header.payload.signature"

# Answers as GitHub's token endpoint for a GET and as the API for a POST; every call is noted in $CALLS.
CURL = """#!/usr/bin/env bash
out=""; previous=""; post=0
for arg in "$@"; do
  if [ "$previous" = "-o" ]; then out="$arg"; fi
  if [ "$arg" = "POST" ]; then post=1; fi
  if [ "$previous" = "--data" ]; then echo "$arg" >> "$CALLS"; fi
  case "$arg" in https://*) echo "$arg" >> "$CALLS" ;; esac
  previous="$arg"
done
if [ "$post" = "0" ]; then printf '%s' "$TOKEN_ANSWER"; exit 0; fi
if [ "$API_STATUS" = "000" ]; then printf '000'; exit 7; fi
printf '%s' "$API_BODY" > "$out"
printf '%s' "$API_STATUS"
"""


def answer(outcome):
    return json.dumps({"platform": "android", "build": 124, "outcome": outcome, "latest_build": 123,
                       "pending_latest_build": 124, "effective_at": "2026-12-23T13:04:00Z"})


class Scratch(unittest.TestCase):
    def setUp(self):
        (ROOT / ".tmp").mkdir(exist_ok=True)
        holder = tempfile.TemporaryDirectory(dir=ROOT / ".tmp")
        self.addCleanup(holder.cleanup)
        self.dir = pathlib.Path(holder.name)


class ReportCase(Scratch):
    """Runs the report script against the stand-in; returns (exit code, run summary, log, calls)."""

    def report(self, *args, status="200", body=None, **env):
        (self.dir / "bin").mkdir(exist_ok=True)
        curl = self.dir / "bin/curl"
        curl.write_text(CURL)
        curl.chmod(0o755)
        summary, calls = self.dir / "summary.md", self.dir / "calls"
        for file in (summary, calls):
            file.write_text("")
        base = {"PATH": f"{self.dir / 'bin'}:{os.environ['PATH']}", "CALLS": str(calls), "RUNNER_TEMP": str(self.dir),
                "GITHUB_STEP_SUMMARY": str(summary), "API_STATUS": status,
                "API_BODY": answer("pending") if body is None else body,
                "TOKEN_ANSWER": json.dumps({"value": TOKEN}),
                "ACTIONS_ID_TOKEN_REQUEST_URL": "https://token.example.test/?v=1",
                "ACTIONS_ID_TOKEN_REQUEST_TOKEN": "request-token"}
        done = subprocess.run(["bash", str(REPORT), *args], capture_output=True, text=True, env={**base, **env})
        self.assertEqual(list(self.dir.glob("release-build.*")), [])
        return done.returncode, summary.read_text(), done.stdout + done.stderr, calls.read_text()


class MustReportTest(ReportCase):
    def must(self, **kwargs):
        return self.report("android", "124", PRODUCTION, "--must-report", **kwargs)

    def shown(self, outcome):
        return f"### Store release report\n- Platform: android\n- Build number: 124\n- Outcome: {outcome}\n"

    def test_accepted(self):
        code, summary, log, calls = self.must()
        self.assertEqual((code, summary), (0, self.shown("accepted, it takes effect after the delay set in Admin")))
        self.assertIn(f"{PRODUCTION}/app/release-build\n", calls)
        self.assertIn('{"platform": "android", "build": 124}\n', calls)
        self.assertEqual(log, f"::add-mask::{TOKEN}\n")

    def test_a_number_that_is_not_higher_is_accepted_and_changes_nothing(self):
        code, summary, _, _ = self.must(body=answer("ignored"))
        self.assertEqual((code, summary), (0, self.shown(
            "accepted, nothing changed (not above the latest build the server already has)")))

    def test_a_refusal_fails_the_run_and_says_so(self):
        for status in ("401", "403", "422", "503", "502"):
            code, summary, log, _ = self.must(status=status, body="{}")
            self.assertEqual(code, 1, status)
            self.assertIn(f"- Outcome: refused by the server, HTTP {status}, ", summary)
            self.assertIn("::error::Store release report: refused by the server", log)

    def test_no_answer_fails_the_run_and_says_so(self):
        code, summary, _, _ = self.must(status="000")
        self.assertEqual((code, summary), (1, self.shown("not reached, no answer (network error or timeout)")))

    def test_an_unreadable_answer_fails_the_run(self):
        for body in ("<html>", "[]", "{}"):
            code, summary, _, _ = self.must(body=body)
            self.assertEqual(code, 1, body)
            self.assertIn("- Outcome: not known, ", summary)

    def test_no_token_fails_the_run_and_nothing_is_sent(self):
        for env in ({"ACTIONS_ID_TOKEN_REQUEST_URL": ""}, {"TOKEN_ANSWER": ""}):
            code, summary, _, calls = self.must(**env)
            self.assertEqual(code, 1)
            self.assertIn("- Outcome: not sent, ", summary)
            self.assertNotIn("release-build", calls)

    def test_the_summary_never_holds_the_token(self):
        for status in ("200", "403", "000"):
            self.assertNotIn(TOKEN, self.must(status=status)[1])


class StagingReportTest(ReportCase):
    """Without --must-report: what staging-release.yml calls. It never fails the build."""

    def test_accepted(self):
        code, summary, _, calls = self.report("android", "124", STAGING)
        self.assertEqual((code, summary), (0, (
            "### Latest build for the update prompt (android)\n"
            f"- Environment: {STAGING}\n- Build sent: 124\n- Outcome: pending\n- Effective latest build: 123\n"
            "- Pending latest build: 124\n- Takes effect at (UTC): 2026-12-23T13:04:00Z\n")))
        self.assertIn(f"{STAGING}/app/release-build\n", calls)

    def test_nothing_fails_the_build(self):
        cases = [
            (("android", "124", STAGING), {"status": "403"}, "Not written: HTTP 403, wrong repository"),
            (("ios", "69", STAGING), {"status": "000"}, "Not written: HTTP 000, no answer"),
            (("ios", "69", STAGING), {"body": "<html>"}, "Answer: 200 but the body could not be read."),
            (("ios", "69", STAGING), {"TOKEN_ANSWER": ""}, "Not written: GitHub did not issue an OIDC token."),
            (("ios", "69", STAGING), {"ACTIONS_ID_TOKEN_REQUEST_URL": ""}, "Not written: no OIDC token available"),
            (("web", "69", STAGING), {}, "Not written: unknown platform 'web'."),
            (("ios", "", STAGING), {}, "Not written: build number '' is not"),
            (("ios", "69", "https://example.test"), {}, "is not a known environment."),
        ]
        for args, change, text in cases:
            code, summary, log, _ = self.report(*args, **change)
            self.assertEqual(code, 0, text)
            self.assertIn(text, summary)
            self.assertNotIn("::error::", log)
            self.assertNotIn("Store release report", summary)


class InputCheckTest(Scratch):
    def setUp(self):
        super().setUp()
        self.git("init", "-q")
        self.git("-c", "user.name=t", "-c", "user.email=t@example.test", "commit", "-q", "--allow-empty", "-m", "x")
        for tag in ("android-prod-v1.14-124", "android-prod-v1.14.1-125", "staging-9"):
            self.git("tag", tag)

    def git(self, *args):
        subprocess.run(["git", *args], cwd=self.dir, check=True, capture_output=True)

    def check(self, platform, build):
        done = subprocess.run(["bash", str(CHECK)], cwd=self.dir, capture_output=True, text=True,
                              env={"PATH": os.environ["PATH"], "PLATFORM": platform, "BUILD_NUMBER": build})
        return done.returncode, done.stdout + done.stderr

    def test_a_built_android_number_and_any_ios_number_pass(self):
        for platform, build in (("android", "124"), ("android", "125"), ("ios", "69")):
            self.assertEqual(self.check(platform, build), (0, ""))

    def test_an_android_number_without_a_production_tag_is_refused(self):
        for build in ("126", "24", "4", "9", "14"):
            code, log = self.check("android", build)
            self.assertEqual(code, 1, build)
            self.assertIn(f"No production Android build has the number {build} ", log)

    def test_a_build_number_that_is_not_digits_only_is_refused_and_not_shown(self):
        for bad in ("", "12a", "-1", "0", "0124", "1 2", "124\n", "*", "$(id)", "1; id", "\u0661"):
            for platform in ("android", "ios"):
                self.assertEqual(self.check(platform, bad),
                                 (1, "::error::build_number must be digits only, with no zero in front.\n"), bad)

    def test_any_other_platform_is_refused_and_not_shown(self):
        for bad in ("", "web", "Android", "android ios", "$(id)"):
            self.assertEqual(self.check(bad, "124"), (1, "::error::platform must be android or ios.\n"), bad)


@unittest.skipUnless(yaml, "PyYAML is not installed")
class WorkflowTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.text = {file.name: file.read_text() for file in WORKFLOWS.glob("*.y*ml")}
        cls.flows = {name: yaml.safe_load(text) for name, text in cls.text.items()}
        cls.flow = cls.flows["report-store-release.yml"]

    def test_started_by_hand_or_api_only_with_its_three_inputs(self):
        triggers = self.flow[True]  # YAML 1.1 reads the key `on` as true
        self.assertEqual(list(triggers), ["workflow_dispatch"])
        inputs = triggers["workflow_dispatch"]["inputs"]
        self.assertEqual({name: spec["required"] for name, spec in inputs.items()},
                         {"platform": True, "build_number": True, "run_number": False})
        self.assertEqual(inputs["platform"]["options"], ["android", "ios"])

    def test_one_run_at_a_time_after_the_same_ref_check(self):
        self.assertEqual(self.flow["concurrency"], {"group": "report-store-release", "cancel-in-progress": False})
        job = self.flow["jobs"]["report"]
        self.assertEqual((job["needs"], job["environment"]), ("ref-check", "production"))
        self.assertEqual(job["permissions"], {"contents": "read", "id-token": "write"})
        build = self.flows["android-production-release.yml"]["jobs"]["ref-check"]["steps"]
        self.assertEqual(self.flow["jobs"]["ref-check"]["steps"], build[:2])

    def test_inputs_reach_scripts_only_as_environment_variables(self):
        for job in self.flow["jobs"].values():
            for step in job["steps"]:
                self.assertNotIn("${{", step.get("run", ""))
                self.assertNotIn("${{", json.dumps(step.get("with", {})))

    def test_it_checks_the_number_before_the_report_that_must_succeed(self):
        steps = self.flow["jobs"]["report"]["steps"]
        self.assertEqual(steps[0]["with"]["fetch-depth"], 0)
        self.assertEqual([step["run"] for step in steps[1:]], [
            "bash scripts/check-store-release-report.sh",
            f'bash scripts/report-release-build.sh "$PLATFORM" "$BUILD_NUMBER" {PRODUCTION} --must-report'])
        self.assertNotIn("continue-on-error", self.text["report-store-release.yml"])

    def test_the_production_builds_report_nothing(self):
        for name in ("android-production-release.yml", "ios-testflight.yml"):
            for gone in ("report-release-build", "release-build", "id-token", "latest-build"):
                self.assertNotIn(gone, self.text[name], name)

    def test_staging_still_reports_in_the_way_that_never_fails(self):
        text = self.text["staging-release.yml"]
        for platform in ("android", "ios"):
            self.assertIn(f'run: bash scripts/report-release-build.sh {platform} "$BUILD_NUMBER" {STAGING}\n', text)
        self.assertNotIn("--must-report", text)


if __name__ == "__main__":
    unittest.main()
