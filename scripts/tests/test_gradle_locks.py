"""Checks of the Gradle lock files (DES-WORKFLOW RL-33, GSG-34). Reads files only, starts no Gradle.

Run from the repo root: python3 -B -m unittest scripts/tests/test_gradle_locks.py
The list of modules comes from React Native's own autolinking, so the npm packages must be installed (npm ci).
"""
import json
import pathlib
import re
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
ANDROID = ROOT / "android"
VARIANTS = [flavor + build for flavor in ("production", "staging") for build in ("Debug", "Release")]


def locked(file):
    """{configuration: set of group:name:version} of one lock file, empty configurations included."""
    found = {}
    for line in file.read_text().splitlines():
        if line and not line.startswith("#"):
            library, _, names = line.partition("=")
            for name in filter(None, names.split(",")):
                found.setdefault(name, set())
                if library != "empty":
                    found[name].add(library)
    return found


def libraries():
    """Gradle module names of the autolinked React Native libraries, as the settings plugin names them."""
    config = json.loads(subprocess.run(["npx", "--no-install", "react-native", "config"], cwd=ROOT, check=True,
                                       capture_output=True, text=True).stdout)
    names = [name for name, spec in config["dependencies"].items() if spec["platforms"].get("android")]
    return sorted(re.sub(r"^@([\w.-]+)/", r"\1_", re.sub(r"[~*!'()]+", "_", name)) for name in names)


class GradleLocksTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.libraries = libraries()

    def test_every_module_that_ships_has_its_lock_files(self):
        self.assertGreater(len(self.libraries), 0)
        self.assertEqual(sorted(p.name for p in (ANDROID / "locks").iterdir()), self.libraries)
        for name in self.libraries:
            found = locked(ANDROID / "locks" / name / "gradle.lockfile")
            for needed in ("debugRuntimeClasspath", "releaseRuntimeClasspath", "releaseCompileClasspath"):
                self.assertIn(needed, found, name)

    def test_both_flavours_and_both_build_types_of_the_app_are_locked(self):
        found = locked(ANDROID / "app/gradle.lockfile")
        for variant in VARIANTS:
            for path in ("CompileClasspath", "RuntimeClasspath"):
                names = {library.rsplit(":", 1)[0] for library in found[variant + path]}
                self.assertIn("com.facebook.react:react-android", names)
            self.assertIn("com.google.firebase:firebase-messaging", names)  # through a library: runtime only

    def test_the_builds_own_plugins_are_locked(self):
        plugins = {library.rsplit(":", 1)[0]
                   for library in locked(ANDROID / "buildscript-gradle.lockfile")["classpath"]}
        for plugin in ("com.android.tools.build:gradle", "org.jetbrains.kotlin:kotlin-gradle-plugin",
                       "com.google.gms:google-services"):
            self.assertIn(plugin, plugins)
        settings = locked(ANDROID / "settings-buildscript-gradle.lockfile")
        self.assertIn("com.google.code.gson:gson", {library.rsplit(":", 1)[0] for library in settings["classpath"]})

    def test_no_lock_file_holds_a_moving_version(self):
        for file in ANDROID.rglob("*gradle.lockfile"):
            for libs in locked(file).values():
                for library in libs:
                    self.assertRegex(library, r"^[^:]+:[^:]+:[0-9A-Za-z][^:+\[\]()]*$", str(file))
                    self.assertNotIn("SNAPSHOT", library)

    def test_locking_is_strict_everywhere(self):
        modules = (ANDROID / "gradle/dependency-locking.gradle").read_text()
        self.assertEqual(modules.count("lockMode = LockMode.STRICT"), 2)  # libraries, and each module's own plugins
        self.assertIn("allprojects {", modules)
        self.assertIn("lockAllConfigurations()", modules)
        for name in ("settings.gradle", "build.gradle"):
            text = (ANDROID / name).read_text()
            self.assertIn("configurations.classpath { resolutionStrategy.activateDependencyLocking() }", text, name)
            self.assertEqual(text.count("lockMode = LockMode.STRICT"), 1, name)
        self.assertIn('apply from: "gradle/dependency-locking.gradle"', (ANDROID / "build.gradle").read_text())
        for file in [*ANDROID.glob("*.gradle"), *ANDROID.glob("app/*.gradle"), *ANDROID.glob("gradle/*.gradle")]:
            self.assertNotRegex(file.read_text(), r"LockMode\.(LENIENT|DEFAULT)|ignoredDependencies|deactivateDep")


if __name__ == "__main__":
    unittest.main()
