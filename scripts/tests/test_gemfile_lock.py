"""Checks of Gemfile.lock (DES-WORKFLOW 4.9 item 4, GSG-35). No network, installs nothing.

Run from the repo root: python3 -B -m unittest scripts/tests/test_gemfile_lock.py   (needs Ruby with Bundler)
"""
import os
import pathlib
import re
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
LOCK = ROOT / "Gemfile.lock"

# Bundler's own reading of both files: every gem line of the Gemfile must be met by a locked version, and the lock
# must have been written for these gem lines.
SATISFIES = """
lock = Bundler::LockfileParser.new(File.read("Gemfile.lock"))
gems = Bundler::Dsl.evaluate("Gemfile", nil, {}).dependencies
specs = lock.specs.group_by(&:name)
bad = gems.reject { |g| (specs[g.name] || []).any? { |s| g.requirement.satisfied_by?(s.version) } }.map(&:name)
bad += gems.reject { |g| lock.dependencies[g.name] && lock.dependencies[g.name].requirement == g.requirement }.map(&:name)
bad += lock.dependencies.keys - gems.map(&:name)
lock.specs.each { |s| s.dependencies.each { |d| bad << d.name unless d.name == "bundler" ||
  (specs[d.name] || []).any? { |o| d.requirement.satisfied_by?(o.version) } } }
puts "gems=#{gems.size} bad=#{bad.uniq.inspect}"
"""


class GemfileLockTest(unittest.TestCase):
    def section(self, name):
        found = re.search(rf"^{name}\n((?: +.*\n?)+)", LOCK.read_text(), re.M)
        return [line.strip() for line in found.group(1).splitlines()]

    def test_the_lock_satisfies_the_gemfile(self):
        env = {name: value for name, value in os.environ.items() if not name.startswith("BUNDLE")}
        done = subprocess.run(["ruby", "-rbundler", "-e", SATISFIES], cwd=ROOT, capture_output=True, text=True, env=env)
        self.assertEqual((done.returncode, done.stdout), (0, "gems=9 bad=[]\n"), done.stderr)

    def test_it_covers_the_macos_arm64_runner_and_plain_ruby(self):
        platforms = self.section("PLATFORMS")
        self.assertIn("arm64-darwin", platforms)
        self.assertIn("ruby", platforms)

    def test_it_is_committed_and_the_bundler_is_named(self):
        ignored = subprocess.run(["git", "check-ignore", "-q", "Gemfile.lock"], cwd=ROOT).returncode
        self.assertEqual(ignored, 1)
        self.assertRegex(self.section("BUNDLED WITH")[0], r"^\d+\.\d+\.\d+$")

    def test_every_ios_workflow_installs_from_this_gemfile(self):
        users = [f for f in (ROOT / ".github/workflows").glob("*.y*ml") if "BUNDLE_GEMFILE" in f.read_text()]
        self.assertEqual(sorted(f.name for f in users), ["ios-ci.yml", "ios-testflight.yml", "staging-release.yml"])
        for file in users:
            text = file.read_text()
            self.assertIn("BUNDLE_GEMFILE: ${{ github.workspace }}/Gemfile\n", text)
            self.assertIn("bundler-cache: true", text)  # with a lock present, setup-ruby installs in deployment mode
            self.assertNotIn("bundle update", text)


if __name__ == "__main__":
    unittest.main()
