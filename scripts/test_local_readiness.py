"""Unit tests for local readiness status handling; no pnpm or services needed."""
import contextlib
import importlib.util
import io
import json
import pathlib
import subprocess
import tempfile
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location(
    "local_readiness", pathlib.Path(__file__).with_name("local_readiness.py"))
runner = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(runner)

class ReadinessTests(unittest.TestCase):
    def run_case(self, outcomes, extra=()):
        with tempfile.TemporaryDirectory() as directory:
            base = pathlib.Path(directory)
            root = base / "repo"
            root.mkdir()
            (root / "package.json").write_text(json.dumps({
                "scripts": {stage: "example" for stage in runner.STAGES}
            }), encoding="utf-8")
            output = base / "logs"
            with patch.object(runner, "ROOT", root), \
                 patch.object(runner.shutil, "which", return_value="pnpm"), \
                 patch.object(runner.subprocess, "run", side_effect=outcomes) as execute, \
                 patch.object(runner.sys, "argv", ["runner", "--output", str(output), *extra]), \
                 contextlib.redirect_stdout(io.StringIO()), \
                 contextlib.redirect_stderr(io.StringIO()):
                code = runner.main()
            summary = json.loads(next(output.glob("*/summary.json")).read_text(encoding="utf-8"))
            self.assertFalse(summary["release_certified"])
            return code, summary, execute.call_count

    def test_all_pass(self):
        code, summary, calls = self.run_case([subprocess.CompletedProcess([], 0)] * 4)
        self.assertEqual((code, calls), (0, 4))
        self.assertTrue(summary["local_checks_complete"])

    def test_failure_stops(self):
        code, summary, calls = self.run_case([subprocess.CompletedProcess([], 1)])
        self.assertEqual((code, calls), (1, 1))
        self.assertEqual(summary["stages"]["lint"], "FAIL")
        self.assertEqual(summary["stages"]["test"], "NOT_RUN")

    def test_resume_is_incomplete(self):
        code, summary, calls = self.run_case(
            [subprocess.CompletedProcess([], 0)] * 2, ("--from-stage", "test"))
        self.assertEqual((code, calls), (1, 2))
        self.assertEqual(summary["stages"]["lint"], "SKIPPED")
        self.assertFalse(summary["local_checks_complete"])

    def test_interruption(self):
        code, summary, calls = self.run_case([KeyboardInterrupt()])
        self.assertEqual((code, calls), (1, 1))
        self.assertFalse(summary["local_checks_complete"])

    def test_timeout(self):
        code, summary, calls = self.run_case([subprocess.TimeoutExpired("pnpm", 1)])
        self.assertEqual((code, calls), (1, 1))
        self.assertEqual(summary["stages"]["lint"], "ERROR")

    def test_missing_executable(self):
        code, summary, calls = self.run_case([OSError("missing")])
        self.assertEqual((code, calls), (1, 1))
        self.assertEqual(summary["stages"]["lint"], "ERROR")

if __name__ == "__main__":
    unittest.main()
