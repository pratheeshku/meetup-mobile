#!/usr/bin/env python3
"""Write the result file of one production phone build (Android or iOS).

Usage (GitHub Actions only): write-phone-build-result.py <android|ios> <output path>

DES-MEETUP-MOBILE-ADDENDUM-pipeline-phone-build PB-01, PB-03, PB-04. The last job of
android-production-release.yml and ios-testflight.yml runs this whether the earlier jobs
passed, failed or were cancelled. The Workflow app reads the file, because the run's own
conclusion does not say whether the upload worked.

Inputs come from environment variables only (see the `result` job of each workflow). The
version comes from the checked-out commit, so it is known when the build failed early. The
name of the failed step comes from GitHub's API for this run; if GitHub does not answer,
the job's name is used instead.

This repository is public, and so is the file: it holds only the fields below. The upload
reason must be one of the fixed texts in this script; anything else is replaced. Fields are
only ever added; a change of meaning raises RESULT_VERSION.

Exits 1 and writes nothing when the run number is not digits only or the commit is unknown.
"""
import json
import os
import pathlib
import re
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone

RESULT_VERSION = 1

# The job whose result is the build's result, by its name in the workflow file.
BUILD_JOB = {
    "android": "Build, sign and verify the production AAB",
    "ios": "Archive and upload to TestFlight",
}
IOS_UPLOAD_STEP = "Export and upload to App Store Connect"

NOT_KNOWN = "reason not known"
BUILD_FAILED = "build failed"
STOPPED_BEFORE = "cancelled or timed out before upload"
STOPPED_DURING = "cancelled or timed out during upload"
TESTFLIGHT_FAILED = "App Store Connect upload failed"
UPLOAD_REASONS = {
    "skipped": {BUILD_FAILED, STOPPED_BEFORE, "no Play credentials"},
    "failed": {
        NOT_KNOWN,
        STOPPED_DURING,
        TESTFLIGHT_FAILED,
        "upload preparation failed",
        "Play credentials not usable",
        "version code already used",
        "refused by Play",
        "no answer from Play",
    },
}

SINGAPORE = timezone(timedelta(hours=8))


class ResultError(Exception):
    """The result file must not be written."""


def check_run_number(value):
    """Digits only; empty for a run started by hand (PB-01)."""
    if value and not re.fullmatch(r"[0-9]+", value):
        raise ResultError("the run number is not digits only")
    return value


def matching(pattern, value):
    """The value when all of it matches the pattern, else None."""
    return value if value and re.fullmatch(pattern, value) else None


def read_version(platform, root):
    """(version name, build number) of the checked-out commit; None for what cannot be read."""
    try:
        if platform == "android":
            text = (root / "android/version.properties").read_text(encoding="utf-8")
            values = dict(re.findall(r"^(versionName|versionCode)=(.*)$", text, re.M))
            name, number = values.get("versionName"), values.get("versionCode")
        else:
            ios = json.loads((root / "config/appConfig.json").read_text(encoding="utf-8"))["ios"]
            name, number = ios.get("marketingVersion"), ios.get("buildNumber")
    except (OSError, ValueError, KeyError):
        return None, None
    number = matching(r"[0-9]+", str(number))
    return name or None, int(number) if number else None


def fetch_jobs(env):
    """The jobs of this run attempt, with their steps, from GitHub's API."""
    url = "{}/repos/{}/actions/runs/{}/attempts/{}/jobs?per_page=100".format(
        env["GITHUB_API_URL"], env["GITHUB_REPOSITORY"], env["GITHUB_RUN_ID"], env["GITHUB_RUN_ATTEMPT"]
    )
    request = urllib.request.Request(
        url, headers={"Authorization": f"Bearer {env['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json"}
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)["jobs"]


def failed_step(jobs, job_name):
    """Name of the step that failed, else of the one that was cancelled, else None."""
    steps = [s for job in jobs if job.get("name") == job_name for s in job.get("steps") or []]
    for conclusions in (("failure", "timed_out"), ("cancelled",)):
        for step in steps:
            if step.get("conclusion") in conclusions:
                return step.get("name")
    return None


def find_failed_step(env, job_name, fetch, wait):
    """The failed step's name, asking again when GitHub has not recorded it yet; else the job's name."""
    for attempt in range(3):
        if attempt:
            wait(5)
        try:
            name = failed_step(fetch(env), job_name)
        except Exception:  # never lose the result because GitHub did not answer
            name = None
        if name:
            return name
    return job_name


def android_upload(env, build_result):
    """(result, reason) of the Play upload, from the upload job's outputs."""
    if build_result != "success":
        return "skipped", STOPPED_BEFORE if build_result == "cancelled" else BUILD_FAILED
    result, reason = env.get("UPLOAD_RESULT", ""), env.get("UPLOAD_REASON", "")
    if result == "uploaded":
        return "uploaded", None
    if result in UPLOAD_REASONS:
        return (result, reason) if reason in UPLOAD_REASONS[result] else ("failed", NOT_KNOWN)
    if env.get("UPLOAD_JOB_RESULT") in ("cancelled", "skipped"):
        return "skipped", STOPPED_BEFORE
    return "failed", NOT_KNOWN


def ios_upload(env, build_result, step):
    """(result, reason) of the TestFlight upload, from the outcome of the upload step."""
    outcome = env.get("UPLOAD_OUTCOME", "")
    if outcome == "success":
        return "uploaded", None
    if outcome == "cancelled":
        return "failed", STOPPED_DURING
    if outcome == "failure":
        return "failed", TESTFLIGHT_FAILED
    if step == IOS_UPLOAD_STEP:  # the job ended without handing over its outputs
        return "failed", STOPPED_DURING if build_result == "cancelled" else TESTFLIGHT_FAILED
    return "skipped", STOPPED_BEFORE if build_result == "cancelled" else BUILD_FAILED


def build_result_file(platform, env, root, now, fetch=fetch_jobs, wait=time.sleep):
    """The content of the result file (PB-03)."""
    run_number = check_run_number(env.get("RUN_NUMBER", ""))
    commit = matching(r"[0-9a-f]{40}", env.get("GITHUB_SHA", ""))
    if commit is None:
        raise ResultError("the commit is not known")
    job_result = env.get("BUILD_JOB_RESULT", "")
    passed = job_result == "success"
    step = None if passed else find_failed_step(env, BUILD_JOB[platform], fetch, wait)
    if platform == "android":
        upload, reason = android_upload(env, job_result)
    else:
        upload, reason = ios_upload(env, job_result, step)
    name, number = read_version(platform, root)
    result = {
        "result_version": RESULT_VERSION,
        "run_number": run_number,
        "commit": commit,
        "platform": platform,
        "version_name": name,
        "build_number": number,
        "build_result": "pass" if passed else "fail",
        "failed_step": step,
        "upload_result": upload,
        "upload_reason": reason,
    }
    if platform == "android":
        result["aab_sha256"] = matching(r"[0-9a-f]{64}", env.get("AAB_SHA256", ""))
        result["tag"] = matching(r"android-prod-v[0-9A-Za-z._+-]+", env.get("CREATED_TAG", ""))
    result["started_at"] = matching(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", env.get("STARTED_AT", ""))
    result["finished_at"] = now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return result


def for_people(iso):
    """Singapore time for the run summary, for example 22-Dec-2026 09:04 PM."""
    if iso is None:
        return "not known"
    moment = datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    return moment.astimezone(SINGAPORE).strftime("%d-%b-%Y %I:%M %p")


def summary(result):
    """The run summary section: the times in Singapore time, then the file as it is."""
    return "\n".join([
        "### Phone build result",
        f"- Started: {for_people(result['started_at'])} (Singapore)",
        f"- Finished: {for_people(result['finished_at'])} (Singapore)",
        "",
        "```json",
        json.dumps(result, indent=2),
        "```",
        "",
    ])


def main(argv, env, root=pathlib.Path("."), **options):
    if len(argv) != 3 or argv[1] not in BUILD_JOB:
        print("usage: write-phone-build-result.py <android|ios> <output path>", file=sys.stderr)
        return 1
    try:
        result = build_result_file(argv[1], env, root, datetime.now(timezone.utc), **options)
    except ResultError as error:
        print(f"::error::No result file: {error}.", file=sys.stderr)
        return 1
    pathlib.Path(argv[2]).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    if env.get("GITHUB_STEP_SUMMARY"):
        with open(env["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            handle.write(summary(result))
    print("Result file written.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv, os.environ))
