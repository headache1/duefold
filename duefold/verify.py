"""Rebuild into a temporary folder, preserving the pre-outcome lock and results."""
from pathlib import Path
from subprocess import run
from sys import executable
from tempfile import TemporaryDirectory

from .audit import audit
from .diagnostics import audit as diagnose
from .evaluate import write
from .frontier import run as frontier
from .lock import ROOT, digest
from .ties import score


def check():
    with TemporaryDirectory(prefix="duefold-") as tmp:
        out = Path(tmp)
        for command in [("duefold.evaluate", "dev"), ("duefold.evaluate", "test"), ("duefold.lock",)]:
            run([executable, "-m", *command, "--output", str(out)], cwd=ROOT, check=True)
        write(out / "sensitivity.json", audit(out / "report.js"))
        score(out)
        diagnose(out)
        frontier(out)
        files = [("results", n + ".json") for n in ("development","test","sensitivity","locked","ties","diagnostics","frontier")]
        files.extend(("web", n+".js") for n in ("report","ties","diagnostics","frontier"))
        changed = []
        for base, name in files:
            same = digest(out / name) == digest(ROOT / base / name)
            print("MATCH" if same else "DIFFERENCE", name, digest(out / name))
            if not same:
                changed.append(name)
        if changed:
            raise RuntimeError("Non-identical output. Check platform, line endings and versions. " + ", ".join(changed))
        print("All eleven research files match the release byte for byte.")


if __name__ == "__main__":
    check()
