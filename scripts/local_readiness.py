"""Local readiness evidence runner. Not a production certification.
Run from any directory: python scripts/local_readiness.py
Requires existing pnpm installation and repository dependencies.
"""
import argparse
import datetime
import json
import pathlib
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
STAGES = ("lint", "typecheck", "test", "build")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-stage", choices=STAGES)
    parser.add_argument("--output", type=pathlib.Path, required=True,
                        help="Private local directory outside the repository for logs")
    args = parser.parse_args()
    output = args.output.resolve()
    if output == ROOT or ROOT in output.parents:
        parser.error("Output must be outside the repository")
    pnpm = shutil.which("pnpm.cmd" if sys.platform == "win32" else "pnpm")
    if not pnpm:
        parser.error("pnpm is not installed or not on PATH")
    scripts = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["scripts"]
    if any(stage not in scripts for stage in STAGES):
        parser.error("Required package scripts are missing")
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    logs = output / stamp
    logs.mkdir(parents=True, exist_ok=False)
    status = {stage: "NOT_RUN" for stage in STAGES}
    start = STAGES.index(args.from_stage) if args.from_stage else 0
    for stage in STAGES[:start]:
        status[stage] = "SKIPPED"
    try:
        for stage in STAGES[start:]:
            print(f"Running {stage}; log: {logs / (stage + '.log')}", flush=True)
            with (logs / (stage + ".log")).open("wb") as log:
                try:
                    result = subprocess.run([pnpm, "run", stage], cwd=ROOT,
                                            stdout=log, stderr=subprocess.STDOUT,
                                            timeout=1800, check=False)
                    status[stage] = "PASS" if result.returncode == 0 else "FAIL"
                except (OSError, subprocess.TimeoutExpired):
                    status[stage] = "ERROR"
            if status[stage] != "PASS":
                break
    except KeyboardInterrupt:
        print("Interrupted", file=sys.stderr)
    finally:
        complete = all(value == "PASS" for value in status.values())
        summary = {"stages": status, "local_checks_complete": complete,
                   "release_certified": False,
                   "not_covered": ["security", "ATO rules", "accessibility",
                                   "end-to-end", "deployment", "evidence verification"]}
        (logs / "summary.json").write_text(json.dumps(summary, indent=2) + "\n",
                                           encoding="utf-8")
        print(json.dumps(summary, indent=2))
    return 0 if complete else 1

if __name__ == "__main__":
    sys.exit(main())
