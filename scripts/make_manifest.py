"""Writes submission/release_manifest.json: every file of the submission package with its size and SHA-256, the commit the package was
verified at and the repository state. Run it last: python scripts/make_manifest.py [--verified-commit SHA]"""
from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SUB = ROOT / "submission"
EXTRA = ["notebooks/qta6_scientific_demo.ipynb"]


def git(*a: str) -> str:
    return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--verified-commit", default=git("rev-parse", "HEAD"))
    a = ap.parse_args()
    files = [p for p in sorted(SUB.rglob("*")) if p.is_file() and p.name != "release_manifest.json"] + [ROOT / e for e in EXTRA]
    out = {
        "project": "QTA6 — Quantum City", "repository": "https://github.com/emreq3/quantumgrad",
        "verified_at_commit": a.verified_commit, "note": "later commits may change documentation only; the static archive's VERSION.txt names the frontend source commit it was built from",
        "files": [{"path": p.relative_to(ROOT).as_posix(), "bytes": p.stat().st_size, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in files],
    }
    (SUB / "release_manifest.json").write_text(json.dumps(out, indent=1) + "\n", encoding="utf8")
    print(f"wrote submission/release_manifest.json ({len(out['files'])} files)")


if __name__ == "__main__":
    main()
