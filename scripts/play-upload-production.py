#!/usr/bin/env python3
"""Upload the signed PRODUCTION AAB to the Google Play INTERNAL testing track.

Usage: play-upload-production.py <aab-path> <service-account-json-path>

DES-MEETUP-ADDENDUM-staging-pipeline A-21 (pratheeshku/meetup). The package
(org.duckdns.meetups) and the track (internal) are fixed constants: this script
can never target the production track, set a rollout percentage, add release
notes or touch the store listing. Promotion to production users stays manual in
the Play Console.

Google Play Developer API v3 edit flow, as scripts/play-upload-staging.py:
edits.insert -> bundles.upload -> tracks.update (track internal, release status
completed) -> edits.commit.

Prints "OK: ..." on success. On failure prints "ERROR: ..." to stderr and exits
1. A versionCode Play already has is reported as such; no number is ever changed.
Never prints credentials or tokens.
"""
import json
import sys

PACKAGE_NAME = "org.duckdns.meetups"
TRACK = "internal"
SCOPES = ["https://www.googleapis.com/auth/androidpublisher"]
USAGE = "usage: play-upload-production.py <aab-path> <service-account-json-path>"


class UploadError(Exception):
    """A failure whose message is safe to print (no credentials)."""


def parse_args(argv):
    """Return (aab_path, credentials_path) or raise UploadError with the usage line."""
    if len(argv) != 3 or not argv[1].strip() or not argv[2].strip():
        raise UploadError(USAGE)
    return argv[1], argv[2]


def is_repeated_version_code(message):
    """True when Play rejected the bundle because its versionCode was already used."""
    text = (message or "").lower()
    return "version code" in text and ("already been used" in text or "already used" in text)


def describe_api_error(status, api_status, message):
    """One-line, credential-free reason for a failed Play API call."""
    if is_repeated_version_code(message):
        return (
            "Play already has this versionCode (a repeated versionCode is rejected; "
            "no number was changed). " + f"{status} {api_status}: {message}".strip()
        )
    return f"Google Play API call failed: {status} {api_status}: {message}".strip()


def _http_error_parts(error):
    try:
        detail = json.loads(error.content.decode("utf-8")).get("error", {})
        return detail.get("code", error.resp.status), detail.get("status", ""), detail.get("message", "")
    except (ValueError, AttributeError):
        return getattr(getattr(error, "resp", None), "status", "?"), "", str(getattr(error, "reason", ""))


def upload(aab_path, credentials_path):
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    from googleapiclient.errors import HttpError
    from googleapiclient.http import MediaFileUpload

    try:
        credentials = service_account.Credentials.from_service_account_file(credentials_path, scopes=SCOPES)
    except (OSError, ValueError) as error:
        # Only the exception type: its text could echo parts of the file.
        raise UploadError(f"could not load the service account credentials ({type(error).__name__})") from None

    service = build("androidpublisher", "v3", credentials=credentials, cache_discovery=False)
    edits = service.edits()
    try:
        edit_id = edits.insert(packageName=PACKAGE_NAME, body={}).execute()["id"]
        bundle = edits.bundles().upload(
            packageName=PACKAGE_NAME,
            editId=edit_id,
            media_body=MediaFileUpload(aab_path, mimetype="application/octet-stream", resumable=True),
        ).execute()
        version_code = int(bundle["versionCode"])
        edits.tracks().update(
            packageName=PACKAGE_NAME,
            editId=edit_id,
            track=TRACK,
            body={
                "track": TRACK,
                "releases": [{"versionCodes": [str(version_code)], "status": "completed"}],
            },
        ).execute()
        edits.commit(packageName=PACKAGE_NAME, editId=edit_id).execute()
    except HttpError as error:
        raise UploadError(describe_api_error(*_http_error_parts(error))) from None
    except Exception as error:  # network, token refresh, file errors: type only, never the text
        raise UploadError(f"upload failed before Play answered ({type(error).__name__})") from None
    return version_code


def main(argv):
    try:
        aab_path, credentials_path = parse_args(argv)
        version_code = upload(aab_path, credentials_path)
    except UploadError as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1
    print(f"OK: uploaded versionCode {version_code} of {PACKAGE_NAME} to the {TRACK} track (completed).")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
