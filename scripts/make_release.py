"""Builds the portable static release archive from frontend/dist.

    cd frontend && npm ci && npm run build && cd ..
    python scripts/make_release.py                    # -> release/QTA6-v1.0-static.zip and .sha256

The archive contains the production build (HTML, JS, CSS, fonts, the precomputed campaign dataset), the licences of the bundled
third-party components, a tiny static server (``serve.py``) and launch instructions. It needs no Node, no Python packages and no network:
any static file server works. The zip is deterministic for a given dist (sorted entries, fixed timestamps), so its checksum can be
reproduced from the same build.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "frontend" / "dist"
NODE_MODULES = ROOT / "frontend" / "node_modules"
TOP = "QTA6-v1.0-static"
BUNDLED = ["katex", "react", "react-dom", "@fontsource/orbitron", "@fontsource/rajdhani", "@fontsource/inter", "@fontsource/jetbrains-mono"]
FIXED_TIME = (2026, 11, 28, 0, 0, 0)  # zip timestamps: constant, so the archive is reproducible

START_HERE = """QTA6 — Quantum City (static release v1.0)
=========================================

An interactive quantum error detection, mitigation and correction strategy game (QuantumGrad Qiskit Fall Fest 2026, Beyond track).
This folder is the complete production build: no installation, no Node, no Python packages and no internet connection are needed.
The game runs entirely in the browser; the scientific results of the campaign were precomputed with the project's Python engine
(Qiskit, Aer, Paulice, Stim, PyMatching) and are replayed from data/campaign.json.

HOW TO START (any one of these; the page must be served over http, it does not work when double-clicked as a file)
----------------------------------------------------------------------------------------------------------------
  1. Open a terminal in THIS folder (the one containing index.html), then:

       Windows        py -m http.server 8080          (or: python -m http.server 8080)
       macOS / Linux  python3 -m http.server 8080

     or run the included helper:   python serve.py     (python3 serve.py on macOS / Linux)

  2. Open  http://localhost:8080/  in a current Chrome, Edge, Firefox or Safari.

  Any other static server works too (for example `npx serve .`, nginx, Apache, GitHub Pages, Netlify).
  The game also runs from a sub-path such as https://example.org/qta6/ (all paths are relative).

FIRST MINUTES
-------------
  * The opening (four physicist posters, about 11 s) can be skipped at once (any key or tap). Sound is OFF until you turn it on.
  * "Quick Demo" on the title screen is a guided path through six missions of the full campaign (detection,
    mitigation, surface-code correction, a resource decision and the integrated final challenge). It never touches your campaign save.
  * "Play" starts the full campaign (6 districts, 29 missions).

WHAT IS AND IS NOT IN HERE
--------------------------
  * Synthetic noise models; no quantum hardware was used. Campaign outcomes are precomputed simulations replayed in the browser.
  * The optional live Sandbox needs the Python API from the source repository; everything else works without it.
  * No project licence has been chosen yet by the authors (see the repository). Third-party components keep their own licences:
    see THIRD_PARTY_NOTICES.txt.

Source code, tests, benchmarks and documentation: https://github.com/emreq3/quantumgrad
"""

SERVE_PY = '''"""Serves this folder on http://localhost:8080/ (Python 3.8+, standard library only). Stop with Ctrl+C."""
import http.server
import mimetypes
import socketserver
import sys
import webbrowser

mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("application/json", ".json")
mimetypes.add_type("text/javascript", ".js")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):  # quiet
        pass


socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("127.0.0.1", PORT), Handler) as httpd:
    url = f"http://localhost:{PORT}/"
    print(f"QTA6 is running at {url}  (Ctrl+C to stop)")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("stopped")
'''


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=False).stdout.strip()


def notices() -> str:
    parts = ["QTA6 static release: third-party components bundled in this build.\n"
             "The QTA6 source code itself has no project licence chosen yet (see the repository README).\n"]
    for name in BUNDLED:
        pkg = NODE_MODULES / name
        meta = json.loads((pkg / "package.json").read_text(encoding="utf8"))
        lic = next((p for p in pkg.iterdir() if p.name.upper().startswith("LICENSE")), None)
        parts.append("=" * 78 + f"\n{name} {meta['version']} — {meta.get('license', 'see licence text')}\n" + "=" * 78 + "\n"
                     + (lic.read_text(encoding="utf8").strip() if lic else "(no licence file shipped by the package)") + "\n")
    return "\n".join(parts)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=ROOT / "release")
    args = ap.parse_args()
    if not (DIST / "index.html").exists():
        print("frontend/dist is missing: run `npm ci && npm run build` in frontend/ first", file=sys.stderr)
        return 1
    sha = git("rev-parse", "HEAD")
    dirty = bool(git("status", "--porcelain", "--", "frontend/src", "frontend/public", "frontend/index.html", "frontend/package.json"))
    files: dict[str, bytes] = {}
    for f in sorted(DIST.rglob("*")):
        if f.is_file():
            files[f"{TOP}/{f.relative_to(DIST).as_posix()}"] = f.read_bytes()
    files[f"{TOP}/START_HERE.txt"] = START_HERE.encode("utf8")
    files[f"{TOP}/serve.py"] = SERVE_PY.encode("utf8")
    files[f"{TOP}/THIRD_PARTY_NOTICES.txt"] = notices().encode("utf8")
    files[f"{TOP}/VERSION.txt"] = (f"QTA6 static release v1.0\nsource commit: {sha}{' (working tree had uncommitted frontend changes)' if dirty else ''}\n"
                                   f"built from: frontend/dist (npm run build)\n").encode("utf8")
    args.out.mkdir(exist_ok=True)
    zpath = args.out / "QTA6-v1.0-static.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name in sorted(files):
            info = zipfile.ZipInfo(name, FIXED_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, files[name])
    digest = hashlib.sha256(zpath.read_bytes()).hexdigest()
    (args.out / "QTA6-v1.0-static.zip.sha256").write_text(f"{digest}  {zpath.name}\n", encoding="utf8")
    shown = zpath.relative_to(ROOT) if ROOT in zpath.resolve().parents else zpath
    print(f"{shown}  {zpath.stat().st_size / 1024:.0f} kB, {len(files)} files, sha256 {digest}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
