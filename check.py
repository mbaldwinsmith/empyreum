"""Same entry point locally and in the pull request workflow."""

import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PIPELINE = ROOT / "pipeline"
WEB = ROOT / "web"


def run(folder, command, *args):
    exe = shutil.which(command)
    if not exe:
        raise SystemExit(f"Install {command} before running checks")
    print(f"==> {command}", *args, flush=True)
    subprocess.run([exe, *args], cwd=folder, check=True)


def main():
    run(PIPELINE, "uv", "sync", "--locked")
    run(PIPELINE, "uv", "run", "--locked", "ruff", "check", ".")
    run(PIPELINE, "uv", "run", "--locked", "pytest", "-q")
    run(WEB, "npm", "ci", "--no-fund", "--no-audit")
    with tempfile.TemporaryDirectory() as tmp:
        for name in ("catalogue", "bundle", "study"):
            new = Path(tmp) / f"{name}.d.ts"
            run(
                WEB,
                "npm",
                "exec",
                "--",
                "json2ts",
                "-i",
                f"../contracts/{name}.v1.json",
                "-o",
                str(new),
                "--no-additionalProperties",
            )
            if new.read_text(encoding="utf-8") != (WEB / f"src/{name}.d.ts").read_text(
                encoding="utf-8"
            ):
                raise SystemExit("Stale types. Regenerate with npm run types --prefix web.")
    for command in ("typecheck", "test", "build"):
        run(WEB, "npm", "run", command)


if __name__ == "__main__":
    main()
