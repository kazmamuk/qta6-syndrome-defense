#!/usr/bin/env bash
# Clean-room release check: clones the repository into an EMPTY directory, builds a new virtualenv from the lock file, installs the frontend
# with `npm ci` and runs every gate. Nothing is reused from the development tree. Results are appended to <workdir>/gates.log and summarized
# in <workdir>/gates_summary.txt.
#
#   scripts/clean_room_check.sh [workdir] [repo-url]          # default: a new directory under $TMPDIR, https://github.com/emreq3/quantumgrad
#
# Requires: python3.12, node >= 20, git, the Playwright browsers (Chromium, Firefox, WebKit) already installed on the machine.
set -u
WORK="${1:-$(mktemp -d)}"
REPO="${2:-https://github.com/emreq3/quantumgrad}"
LOG="$WORK/gates.log"
SUM="$WORK/gates_summary.txt"
mkdir -p "$WORK"
: > "$LOG"; : > "$SUM"
step() { # name, command...
  local name="$1"; shift
  local t0=$(date +%s)
  echo "##### $name" >> "$LOG"
  if "$@" >> "$LOG" 2>&1; then r=PASS; else r="FAIL($?)"; fi
  echo "$(printf '%-34s' "$name") $r  ($(( $(date +%s) - t0 )) s)" | tee -a "$SUM"
}

step "git clone (empty directory)"        git clone --quiet "$REPO" "$WORK/src"
cd "$WORK/src" || exit 1
echo "commit under test: $(git rev-parse HEAD)" | tee -a "$SUM"
step "python venv from lock file"         bash -c "python3.12 -m venv .venv && . .venv/bin/activate && pip install -q -r requirements-lock.txt && pip install -q -e . --no-deps"
. .venv/bin/activate
step "qta6 doctor (smoke)"                python -m qta6.cli doctor
step "pip install dev + notebook extras"  pip install -q -e ".[dev,notebook]"
step "pytest (full suite)"                bash -c "pytest -o addopts='' -q -p no:warnings 2>&1 | tail -3; test \${PIPESTATUS[0]} -eq 0"
step "smoke benchmark (3 pillars)"        python -m qta6.cli benchmark --profile smoke
step "campaign export + schema (smoke)"   python -m qta6.cli export --profile smoke --out "$WORK/campaign_smoke.json"
step "notebook executed end to end"       python scripts/make_notebook.py --execute
cd frontend || exit 1
step "npm ci"                             npm ci --no-audit --no-fund
step "typecheck"                          npm run typecheck
step "vitest"                             bash -c "npx vitest run 2>&1 | grep -E 'Test Files|Tests ' ; test \${PIPESTATUS[0]} -eq 0"
step "production build"                   npm run build
for b in chromium firefox webkit; do
  step "e2e suite ($b)"                   bash -c "QTA6_BROWSER=$b node e2e/run_all.cjs 2>&1 | grep -E '^summary:|^=== e2e' ; test \${PIPESTATUS[0]} -eq 0"
done
cd .. || exit 1
step "static archive built"               python scripts/make_release.py --out "$WORK/release"
( cd "$WORK/release" && sha256sum QTA6-v1.0-static.zip | tee -a "$SUM" )
echo "done" | tee -a "$SUM"
