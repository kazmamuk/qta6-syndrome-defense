"""Build submission/release_defense/QTA6-v1.0-static.zip from frontend/dist (run `npm run build` in frontend/ first).
Keeps THIRD_PARTY_NOTICES.txt from the previous archive, writes START_HERE.txt and VERSION.txt, and a .sha256 file."""
import hashlib, pathlib, subprocess, zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "submission/release_defense/QTA6-v1.0-static.zip"
DIST = ROOT / "frontend/dist"
PREFIX = "QTA6-v1.0-static/"
assert (DIST / "index.html").exists(), "run npm run build first"
notices = zipfile.ZipFile(OUT).read(PREFIX + "THIRD_PARTY_NOTICES.txt") if OUT.exists() else b""
commit = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
start = """QTA6: Syndrome Defense (static release v1.0)
=============================================

A real-time quantum error-correction game (QuantumGrad Qiskit Fall Fest 2026, Beyond track).
Errors on a surface code are hidden; you read the stabilizer lights and fix qubits before a chain crosses the code.
A six-district campaign teaches detection, mitigation and correction. Every number is computed live in your browser:
no installation, no Node, no Python packages and no internet connection are needed.

HOW TO START
  Windows:      open a terminal in this folder and run   py -m http.server 8080
  macOS/Linux:  open a terminal in this folder and run   python3 -m http.server 8080
  then open http://localhost:8080/ in a browser.
  (Opening index.html directly from the file system does not work: browsers block module scripts on file://.)

Press "Quick Demo" on the title screen for a 3-minute guided tour, or "Play campaign" to start.
"""
OUT.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr(PREFIX + "START_HERE.txt", start)
    z.writestr(PREFIX + "VERSION.txt", f"QTA6 Syndrome Defense static release v1.0\nsource commit: {commit}\nbuilt from: frontend/dist (npm run build)\n")
    if notices:
        z.writestr(PREFIX + "THIRD_PARTY_NOTICES.txt", notices)
    for f in sorted(DIST.rglob("*")):
        if f.is_file():
            z.write(f, PREFIX + f.relative_to(DIST).as_posix())
h = hashlib.sha256(OUT.read_bytes()).hexdigest()
(OUT.parent / (OUT.name + ".sha256")).write_text(f"{h}  {OUT.name}\n")
print("saved", OUT, h)
