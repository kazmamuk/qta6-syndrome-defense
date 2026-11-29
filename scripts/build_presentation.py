"""Builds submission/presentation/QTA6_presentation.pptx (six 16:9 slides) from the project's real screenshots and benchmark numbers.

    pip install python-pptx pillow        # tooling only; not a runtime dependency of the game
    python scripts/build_presentation.py

Every number on the slides is quoted from docs/scientific_claims_register.md / docs/benchmark_results.md; the images are the production
screenshots in docs/screenshots/phase5 and the benchmark figures in results/figures.
"""
from __future__ import annotations

import io
import sys
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Emu, Inches, Pt

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / "docs" / "screenshots" / "phase5"
FIGS = ROOT / "results" / "figures"
OUT = ROOT / "submission" / "presentation" / "QTA6_presentation.pptx"

BG, PANEL = RGBColor(0x0B, 0x10, 0x20), RGBColor(0x14, 0x1B, 0x38)
PINK, CYAN, PEACH, TEXT, MUTED = RGBColor(0xFF, 0x2D, 0x95), RGBColor(0x00, 0xE5, 0xFF), RGBColor(0xFF, 0xB0, 0x7A), RGBColor(0xF1, 0xF5, 0xF9), RGBColor(0xA9, 0xB4, 0xCC)
FONT = "Calibri"

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]


def slide(title: str, kicker: str | None = None):
    s = prs.slides.add_slide(BLANK)
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = BG
    bar = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Inches(0.18), prs.slide_height)
    bar.fill.solid(); bar.fill.fore_color.rgb = PINK; bar.line.fill.background()
    if kicker:
        text(s, kicker.upper(), 0.6, 0.35, 9, 0.35, size=13, color=CYAN, bold=True)
    text(s, title, 0.6, 0.65, 12.1, 0.9, size=32, bold=True)
    return s


def text(s, t, x, y, w, h, size=18, color=TEXT, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP):
    box = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(0.05)
    for i, line in enumerate(t.split("\n")):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        r = p.add_run(); r.text = line
        r.font.size, r.font.bold, r.font.name = Pt(size), bold, FONT
        r.font.color.rgb = color
    return box


def bullets(s, items, x, y, w, h, size=18):
    box = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    for i, it in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_after = Pt(9)
        r = p.add_run(); r.text = "▪  " + it
        r.font.size, r.font.name = Pt(size), FONT
        r.font.color.rgb = TEXT
    return box


def card(s, x, y, w, h, head, body, accent=CYAN, head_size=17, body_size=14):
    shp = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shp.adjustments[0] = 0.06
    shp.fill.solid(); shp.fill.fore_color.rgb = PANEL
    shp.line.color.rgb = accent; shp.line.width = Pt(1.5)
    text(s, head, x + 0.15, y + 0.1, w - 0.3, 0.45, size=head_size, color=accent, bold=True)
    text(s, body, x + 0.15, y + 0.58, w - 0.3, h - 0.65, size=body_size, color=TEXT)


def picture(s, path: Path, x, y, w=None, h=None):
    im = Image.open(path).convert("RGB")
    buf = io.BytesIO(); im.save(buf, "PNG"); buf.seek(0)
    return s.shapes.add_picture(buf, Inches(x), Inches(y), Inches(w) if w else None, Inches(h) if h else None)


def footer(s, t):
    text(s, t, 0.6, 7.0, 12.1, 0.35, size=11, color=MUTED)


# 1 ── identity ------------------------------------------------------------------------------------------------------------------------------
s = slide("QTA6 — Quantum City", "QuantumGrad Qiskit Fall Fest 2026 · Beyond track · McGill challenge")
text(s, "A strategy game about spending a quantum error budget", 0.6, 1.6, 6.0, 1.0, size=24, color=PEACH, bold=True)
bullets(s, ["You are an engineer in a fictional coastal city whose quantum network is failing.",
            "Choose how to detect, mitigate and correct errors under limited qubits, shots and credits.",
            "Every number in the game comes from an executed simulation; the failures are kept.",
            "29 missions · 6 districts · a guided 6-mission Quick Demo",
            "Quantum Crisis: 29 missions with code names, live Bloch spheres and histograms, three stars, XP and badges; opens with the GTU QOS GAMES logo and four physicists"], 0.6, 2.9, 5.9, 3.9, size=17)
picture(s, SHOTS / "01_opening_1_bohr.webp", 6.9, 1.7, w=6.0)
footer(s, "github.com/emreq3/quantumgrad · synthetic noise · no quantum hardware used")

# 2 ── three remedies -----------------------------------------------------------------------------------------------------------------------------
s = slide("Three remedies, three different costs", "Quantum errors")
card(s, 0.6, 1.8, 3.9, 3.7, "Detect", "Spacetime Pauli checks flag faulty runs; the flagged runs are discarded.\n\nGain: higher fidelity of the KEPT shots.\nCost: acceptance κ < 1, ancillas, extra gates; the checks are noisy too.", PINK)
card(s, 4.7, 1.8, 3.9, 3.7, "Mitigate", "Post-process many noisy runs: readout calibration, zero-noise extrapolation.\n\nGain: less bias.\nCost: more shot noise, calibration shots — and sometimes a WORSE estimate.", CYAN)
card(s, 8.8, 1.8, 3.9, 3.7, "Correct", "Encode in a surface code, decode syndromes (matching).\n\nGain: logical error falls with distance.\nCost: qubits and rounds; a cleared syndrome is not yet a saved qubit.", PEACH)
text(s, "In practice one budget has to pay for all three. QTA6 makes that choice playable.", 0.6, 5.9, 12.1, 0.6, size=20, color=TEXT, bold=True)
footer(s, "Detection: κ = Tr[Π_acc ρ], F_ps = post-selected fidelity · Mitigation: Ê(0) = Σ γᵢ Ê(λᵢ) · Correction: p_L with Wilson intervals")

# 3 ── engine ---------------------------------------------------------------------------------------------------------------------------------------
s = slide("The scientific engine behind every number", "Qiskit · Paulice · Aer · Stim · PyMatching")
card(s, 0.6, 1.8, 3.9, 2.6, "Python engine", "Qiskit + Aer: exact density-matrix detection, ZNE under noise\nqiskit-paulice: spacetime checks\nStim + PyMatching: surface-code memory\nExact Pareto fronts", PINK, body_size=14)
card(s, 4.7, 1.8, 3.9, 2.6, "One JSON file", "Every allowed action simulated offline; results with provenance (exact / Monte Carlo / rule).\n3.6 MB, 180 kB compressed.\nSchema-validated.", CYAN, body_size=14)
card(s, 8.8, 1.8, 3.9, 2.6, "Browser game", "React + TypeScript, KaTeX maths.\nReplays the precomputed outcomes, labelled as such.\nWorks offline; no server needed.", PEACH, body_size=14)
bullets(s, ["Fixed total shot budgets: calibration and pilot shots are charged to the same budget.",
            "No result is typed in by hand; a comparison script proves that text-only edits change 0 numbers.",
            "Optional live Sandbox reruns the same functions through a FastAPI service."], 0.6, 4.75, 12.1, 2.0, size=17)
footer(s, "Docs: docs/scientific_engine.md, docs/architecture.md, docs/scientific_validation.md")

# 4 ── gameplay -------------------------------------------------------------------------------------------------------------------------------
s = slide("Gameplay: from the title screen to a surface-code puzzle", "How it plays")
for i, (img, cap) in enumerate([("04_quick_demo.webp", "Quick Demo: six guided missions"), ("08_surface_code.webp", "Decode: connect the defects, then submit"), ("10b_final_mission_restored.webp", "N1: three subsystems, one shared budget")]):
    x = 0.6 + i * 4.15
    picture(s, SHOTS / img, x, 1.75, w=3.95)
    text(s, cap, x, 4.4, 3.95, 0.4, size=14, color=CYAN, bold=True)
bullets(s, ["Game view: objective, resources, one action, a short result. Details and mathematics are one click away.",
            "Place sentinel checks on a circuit, split a shot budget, decode a lattice, choose a code distance, restore the network.",
            "A failed plan gives an informative ending and an immediate retry."], 0.6, 5.0, 12.1, 1.9, size=16)
footer(s, "Production screenshots (Chromium)")

# 5 ── results ----------------------------------------------------------------------------------------------------------------------------------
s = slide("Verified results — including the negative ones", "Scientific results (synthetic noise)")
picture(s, FIGS / "detection_fidelity_vs_acceptance.png", 0.6, 1.75, w=5.6)
bullets(s, ["Detection (4 checks, depth 6, p₂ = 1 %, 5 seeds): fidelity 0.913 → 0.958, acceptance 0.82. At depth 2 the checks do not help (9 of 215 runs).",
            "Mitigation at a fixed shot budget: in 77 of 252 cells the mitigated estimate was WORSE than doing nothing.",
            "Richardson (1,3,5): Σγ² = 167/32 ≈ 5.22; k·Σγ² = 501/32 ≈ 15.7 against one level on the whole budget.",
            "Surface code, p = 0.001: p_L 8.5×10⁻⁴ (d=3), 1.8×10⁻⁴ (d=5), one failure at d=7. No threshold is claimed.",
            "Calibration drift: the stale-best strategy has 129 % regret, the robust one 0 %."], 6.5, 1.7, 6.4, 5.2, size=15)
footer(s, "docs/benchmark_results.md · docs/scientific_claims_register.md · every claim has a method and a caveat")

# 6 ── validation & conclusion -----------------------------------------------------------------------------------------------------------
s = slide("Validated, honest about its limits, ready to play", "Validation · limitations · conclusion")
card(s, 0.6, 1.8, 6.0, 2.55, "Validated", "Python and frontend test suites; production build\nAll 29 missions played through the real UI in Chromium, Firefox, WebKit\nN1 played along its success and its failure path\nNo raw LaTeX in 180+ audited screens; axe-core scans; 200 layout checks", CYAN, body_size=14)
card(s, 6.8, 1.8, 5.9, 2.55, "Limitations", "Synthetic noise; no hardware run\nCampaign outcomes are precomputed\nNo human playtest, listening review, screen-reader or phone test yet\nd = 7 results rest on very few failures", PEACH, body_size=14)
bullets(s, ["Reproducible: pip install -r requirements-lock.txt; python -m qta6.cli benchmark; npm ci && npm run build.",
            "Runnable notebook (Qiskit/Paulice, Aer, Stim/PyMatching) and a portable static release archive.",
            "Next: human playtest, hardware adapter, more mitigation and decoding methods, correlated noise.",
            "AI assistance is disclosed in the README; the team's own review and contribution are described there."], 0.6, 4.6, 12.1, 2.3, size=16)
footer(s, "QTA6 — Quantum City · github.com/emreq3/quantumgrad")

OUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(OUT)
print("wrote", OUT.relative_to(ROOT), f"({OUT.stat().st_size / 1024:.0f} kB, {len(prs.slides)} slides)")
sys.exit(0)
