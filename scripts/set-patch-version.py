#!/usr/bin/env python3
"""Set the version numbers of the next patch build, on Android and iOS at once.

Usage (from the repo root, inside the pull request that carries the patch):
  python3 scripts/set-patch-version.py

DES-MEETUP-MOBILE-ADDENDUM-pipeline-phone-build PB-05. The rule, with nothing to choose:
  Android versionCode + 1, iOS buildNumber + 1, and the third number of the version name
  added or raised on both platforms (1.14 -> 1.14.1 -> 1.14.2).

It changes android/version.properties, config/appConfig.json (ios) and the defaults in the
Xcode project, and nothing else. When these files disagree with each other it says why,
changes nothing and exits 1. Feature releases keep version names assigned by the architect.
Never run by a workflow.
"""
import json
import pathlib
import re
import sys

ANDROID = "android/version.properties"
CONFIG = "config/appConfig.json"
XCODE = "ios/MeetupMobile.xcodeproj/project.pbxproj"
XCODE_DEFAULTS = 2  # Debug and Release of the app target, as config/__tests__/appConfig.test.ts expects


class VersionError(Exception):
    """The numbers must not be changed."""


def next_name(name):
    """1.14 -> 1.14.1, 1.14.1 -> 1.14.2."""
    if not re.fullmatch(r"(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){1,2}", name):
        raise VersionError(f"version name '{name}' does not have two or three numbers")
    parts = name.split(".")
    if len(parts) == 2:
        return f"{name}.1"
    return ".".join(parts[:2] + [str(int(parts[2]) + 1)])


def next_number(number, what):
    if not re.fullmatch(r"[1-9][0-9]*", number):
        raise VersionError(f"{what} '{number}' is not a whole number of 1 or more")
    return str(int(number) + 1)


def setting(text, pattern, what, count=1):
    """The one value the pattern's middle group has in all of its `count` places."""
    values = [match.group(2) for match in re.finditer(pattern, text, re.M)]
    if len(values) != count:
        raise VersionError(f"{what} is there {len(values)} times, expected {count}")
    if len(set(values)) != 1:
        raise VersionError(f"{what} has different values: {', '.join(values)}")
    return values[0]


def replace(text, pattern, value):
    return re.sub(pattern, lambda match: match.group(1) + value + match.group(3), text, flags=re.M)


ANDROID_NAME = r"^(versionName=)([^\r\n]*)()"
ANDROID_CODE = r"^(versionCode=)([^\r\n]*)()"
IOS_NAME = r'("marketingVersion"\s*:\s*")([^"]*)(")'
IOS_NUMBER = r'("buildNumber"\s*:\s*")([^"]*)(")'
XCODE_NAME = r"(\bMARKETING_VERSION = )([^;]*)(;)"
XCODE_NUMBER = r"(\bCURRENT_PROJECT_VERSION = )([^;]*)(;)"


def plan(android, config, xcode):
    """New text of the three files plus the lines to print. Raises VersionError; writes nothing."""
    name = setting(android, ANDROID_NAME, f"versionName in {ANDROID}")
    code = setting(android, ANDROID_CODE, f"versionCode in {ANDROID}")
    ios_name = setting(config, IOS_NAME, f"marketingVersion in {CONFIG}")
    ios_number = setting(config, IOS_NUMBER, f"buildNumber in {CONFIG}")
    xcode_name = setting(xcode, XCODE_NAME, "MARKETING_VERSION in the Xcode project", XCODE_DEFAULTS)
    xcode_number = setting(xcode, XCODE_NUMBER, "CURRENT_PROJECT_VERSION in the Xcode project", XCODE_DEFAULTS)
    if name != ios_name:
        raise VersionError(f"the version name is {name} on Android and {ios_name} on iOS")
    if xcode_name != ios_name:
        raise VersionError(f"the version name is {ios_name} in {CONFIG} and {xcode_name} in the Xcode project")
    if xcode_number != ios_number:
        raise VersionError(f"the iOS build number is {ios_number} in {CONFIG} and {xcode_number} in the Xcode project")

    new_name = next_name(name)
    new_code = next_number(code, "versionCode")
    new_number = next_number(ios_number, "buildNumber")
    expected = json.loads(config)
    expected["ios"].update(marketingVersion=new_name, buildNumber=new_number)
    new_config = replace(replace(config, IOS_NAME, new_name), IOS_NUMBER, new_number)
    if json.loads(new_config) != expected:
        raise VersionError(f"marketingVersion and buildNumber are not under 'ios' in {CONFIG}")
    texts = {
        ANDROID: replace(replace(android, ANDROID_NAME, new_name), ANDROID_CODE, new_code),
        CONFIG: new_config,
        XCODE: replace(replace(xcode, XCODE_NAME, new_name), XCODE_NUMBER, new_number),
    }
    return texts, [
        f"Version name: {name} -> {new_name} (Android and iOS)",
        f"Android versionCode: {code} -> {new_code}",
        f"iOS build number: {ios_number} -> {new_number}",
    ]


def main(argv, root=pathlib.Path(__file__).resolve().parent.parent):
    if len(argv) != 1:
        print("usage: python3 scripts/set-patch-version.py (it takes no arguments: the rule sets the numbers)",
              file=sys.stderr)
        return 1
    try:
        before = {path: (root / path).read_bytes() for path in (ANDROID, CONFIG, XCODE)}
        texts, lines = plan(*(data.decode("utf-8") for data in before.values()))
    except (VersionError, OSError, ValueError, KeyError) as error:
        print(f"ERROR: {error}. Nothing was changed.", file=sys.stderr)
        return 1
    try:
        for path, text in texts.items():
            (root / path).write_bytes(text.encode("utf-8"))
    except OSError as error:
        for path, data in before.items():
            (root / path).write_bytes(data)
        print(f"ERROR: {error}. The files were put back as they were.", file=sys.stderr)
        return 1
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
