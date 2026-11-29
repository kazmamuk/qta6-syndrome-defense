"""Build submission/presentation/Syndrome_Defense.pptx from real screenshots and the Qiskit sweep JSON.
Usage: python scripts/build_defense_presentation.py [--preview]   (--preview also writes rough PNG renders to a temp folder;
the overflow estimate always runs). Needs python-pptx and pillow."""
import io, json, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / "docs/screenshots/defense"
CAMP = ROOT / "docs/screenshots/campaign"
OUT = ROOT / "submission/presentation/Syndrome_Defense.pptx"
CROPS = Path(tempfile.gettempdir()) / "defense_crops"
CROPS.mkdir(exist_ok=True)
BG, INK, CYAN, VIOLET, PINK, MUTED = "F6F1FF", "1B1446", "01CDFE", "B967FF", "FF71CE", "5A4F8A"
DARK_VIOLET = "7A2DD6"  # readable violet for text on the light background
rgb = lambda h: RGBColor.from_string(h)
FONT = "Calibri"

data = json.load(open(ROOT / "results/defense/uf_qiskit_sweep.json"))
rate = {(p["d"], p["p"]): p["rate"] for p in data["points"]}
shots_total = sum(p["shots"] for p in data["points"])
assert shots_total == 330000 and data["shots_per_point"] == 10000


def crop(src, box, name):
    im = Image.open(src).convert("RGB").crop(box)
    out = CROPS / name
    im.save(out)
    return out


TOTAL = 11
prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
blank = prs.slide_layouts[6]
TEXT_BOXES = []  # (slide index, paragraphs, pt, w_in, h_in, bullets, space) for the overflow estimate


def text(s, content, x, y, w, h, pt, bold=False, color=INK, align=PP_ALIGN.LEFT, bullets=False, space=8):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(0.05)
    tf.margin_top = tf.margin_bottom = Inches(0.03)
    items = content if isinstance(content, list) else [content]
    for i, it in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(space)
        r = p.add_run()
        r.text = ("•  " + it) if bullets else it
        r.font.size = Pt(pt)
        r.font.bold = bold
        r.font.name = FONT
        r.font.color.rgb = rgb(color)
    TEXT_BOXES.append((len(prs.slides) - 1, items, pt, w, h, bullets, space))
    return tb


def new_slide(title, n):
    s = prs.slides.add_slide(blank)
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = rgb(BG)
    bar = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, Inches(0.14))
    bar.fill.solid(); bar.fill.fore_color.rgb = rgb(VIOLET); bar.line.fill.background()
    if title:
        text(s, title, 0.6, 0.35, 12.1, 0.85, 36, bold=True, color=INK)
        ln = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.65), Inches(1.25), Inches(1.6), Inches(0.07))
        ln.fill.solid(); ln.fill.fore_color.rgb = rgb(CYAN); ln.line.fill.background()
    text(s, f"{n} / {TOTAL}", 12.0, 7.05, 1.0, 0.35, 14, color=MUTED, align=PP_ALIGN.RIGHT)
    return s


def picture(s, path, x, y, w, h):
    """Fit the image inside the w x h box (centred), with a violet frame."""
    ar = Image.open(path).size[0] / Image.open(path).size[1]
    if w / h > ar:
        nw, nh = h * ar, h
    else:
        nw, nh = w, w / ar
    pic = s.shapes.add_picture(str(path), Inches(x + (w - nw) / 2), Inches(y + (h - nh) / 2), Inches(nw), Inches(nh))
    pic.line.color.rgb = rgb(VIOLET)
    pic.line.width = Pt(1.5)
    return pic


def caption(s, t, x, y, w, h=0.65):
    text(s, t, x, y, w, h, 14, color=MUTED, align=PP_ALIGN.CENTER)


def notes(s, t):
    s.notes_slide.notes_text_frame.text = t


# ---- crops of real screenshots (only cropped, never edited) ---------------------------------------------------------------
board_uf = crop(SHOTS / "04_union_find_checkpoint.png", (0, 0, 658, 768), "board_uf.png")
board_reveal = crop(SHOTS / "03_practice_reveal.png", (84, 157, 741, 813), "board_reveal.png")
tut = crop(SHOTS / "10_tutorial_step1.png", (80, 155, 745, 820), "tutorial.png")
chooser = crop(SHOTS / "05_above_threshold.png", (757, 168, 1285, 782), "chooser.png")
chart = crop(SHOTS / "20_threshold_chart.png", (95, 325, 1250, 960), "chart.png")
fig = ROOT / "results/figures/defense_uf_threshold.png"
camp_map = CAMP / "02_map.png"
camp_play = CAMP / "08_play.png"
camp_fake = CAMP / "05_fake_lights.png"
camp_sentinel = CAMP / "07_sentinel.png"
camp_shop = CAMP / "04_shop.png"

# ---- 1 title ----------------------------------------------------------------------------------------------------------------
s = new_slide(None, 1)
text(s, "Syndrome Defense", 0.6, 1.4, 7.2, 1.2, 56, bold=True, color=INK)
text(s, "Hunt hidden quantum errors from the lights they leave, across six districts of a failing quantum city.", 0.6, 2.8, 6.6, 2.0, 28)
text(s, "Detection, mitigation and correction, played in one game. Everything runs live in the browser and is checked against Qiskit Aer.", 0.6, 4.9, 6.4, 1.3, 20, color=MUTED)
text(s, "Qiskit Fall Fest 2026 · Gamifying Error Detection, Mitigation and Correction", 0.6, 6.7, 8.5, 0.4, 14, color=MUTED)
picture(s, camp_map, 7.3, 0.9, 5.7, 5.8)
notes(s, "Hi, we are [team names]. This is Syndrome Defense: a game where you protect a quantum computer's data across six districts of Quantum City, and the only thing you can see is a few lights. Every number you will see today is computed live in the browser, and we checked the model against Qiskit Aer.")

# ---- 2 problem --------------------------------------------------------------------------------------------------------------
s = new_slide("The problem: quantum errors are invisible", 2)
text(s, ["You cannot look at a qubit without breaking it.",
         "So a surface code measures checks instead. A check lights up when it sees an odd number of errors nearby.",
         "A chain of errors lights only its two ends. A chain from edge to edge lights nothing and ruins the data."],
     0.6, 1.65, 6.3, 5.0, 24, bullets=True, space=14)
picture(s, board_reveal, 7.2, 1.55, 5.6, 4.9)
caption(s, "Practice mode shows the hidden errors in red. In the real game you only see the lit tiles.", 7.2, 6.45, 5.6)
notes(s, "Real quantum error correction has a hard rule: you can't look at the data qubits. All you get is a pattern of lit checks, called the syndrome. Here, practice mode shows the hidden errors, the little X marks, but a normal player only sees the lit tiles. The game is: work out where the errors are from the lights.")

# ---- 3 how you play ---------------------------------------------------------------------------------------------------------
s = new_slide("How you play", 3)
text(s, ["Read the lit tiles. Click the qubit between them to fix it.",
         "Every 6 rounds a checkpoint: the decoder runs and checks the data. An edge-to-edge chain costs a heart.",
         "A tutorial, hover hints, a shop of tools between waves (keys 1-3) and up to three stars per district."],
     0.6, 1.65, 5.3, 5.0, 24, bullets=True, space=14)
picture(s, tut, 6.9, 1.55, 5.2, 4.9)
caption(s, "Tutorial step 1: two lit tiles share one qubit. Click it.", 6.2, 6.45, 6.8)
notes(s, "You watch the lights, and click the qubit that sits between two lit tiles. New errors keep arriving. Every six rounds there is a checkpoint, and if an error chain stretches from one edge to the other, you lose a heart. There is a five-step tutorial so a new player gets it in a minute. Bit flips are blue; from wave four phase flips arrive in pink.")

# ---- 4 campaign -------------------------------------------------------------------------------------------------------------
s = new_slide("One loop, six districts", 4)
rows = [["District", "Pillar", "New idea"],
        ["1 Academy", "basics", "hidden errors, chains, edges"],
        ["2 Neon Labs", "detection", "Sentinel, Discard & retry"],
        ["3 Sunset Bay", "mitigation", "fake lights, Re-measure"],
        ["4 Quantum Core", "correction", "code size, threshold, phase flips"],
        ["5 Circuit Harbor", "resources", "hot qubit, cosmic rays, credits"],
        ["6 Nexus Central", "final", "everything + leakage"]]
gf = s.shapes.add_table(7, 3, Inches(0.6), Inches(1.6), Inches(6.6), Inches(4.4))
for ri, row in enumerate(rows):
    for ci, v in enumerate(row):
        cell = gf.table.cell(ri, ci)
        cell.text = v
        pp = cell.text_frame.paragraphs[0]
        f = pp.runs[0].font
        f.size = Pt(17); f.name = FONT; f.bold = ri == 0 or (ci == 1 and v in ("detection", "mitigation", "correction")); f.color.rgb = rgb(INK)
        cell.fill.solid(); cell.fill.fore_color.rgb = rgb("E5D6FF" if ri == 0 else "FFFFFF")
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
gf.table.columns[0].width = Inches(2.3); gf.table.columns[1].width = Inches(1.5); gf.table.columns[2].width = Inches(2.8)
text(s, "Each district adds one idea. Every mechanic stands for a real effect, and the simplifications are listed in the docs.", 0.6, 6.15, 6.6, 0.9, 18, color=MUTED)
picture(s, camp_shop, 7.5, 1.5, 5.4, 5.0)
caption(s, "Between waves you buy tools and carry three.", 7.5, 6.55, 5.4, 0.45)
notes(s, "The whole game is one loop played in six districts. Each district adds one idea. Neon Labs is detection: a sentinel that warns you when its qubit is hit, and discard and retry, which is post-selection. Sunset Bay is mitigation: readout errors make fake lights, so you learn to trust a light only when it stays, or you re-measure. Quantum Core is correction: you choose the code size and meet the threshold. Then hot qubits, cosmic-ray bursts and leakage. Between waves you buy tools with the credits you earn.")

# ---- 5 detection and mitigation -----------------------------------------------------------------------------------------------
s = new_slide("Detection and mitigation you can play", 5)
picture(s, camp_sentinel, 0.5, 1.5, 6.1, 4.4)
caption(s, "Detection: a sentinel flashes when its qubit is hit. Discard & retry is post-selection: kept rounds are far cleaner.", 0.5, 5.95, 6.1, 0.9)
picture(s, camp_fake, 6.8, 1.5, 6.1, 4.4)
caption(s, "Mitigation: a readout glitch blinks for one round, a real alarm stays. Re-measure shows the true lights.", 6.8, 5.95, 6.1, 0.9)
notes(s, "Two of the three pillars, as you see them in the Quick Demo, which uses real game states. On the left, detection: a sentinel warns you the moment its qubit is hit, and discarding suspect rounds keeps far fewer wrong answers, at the price of retries. On the right, mitigation: readout errors make a light blink for one round, while a real alarm stays. Acting on every single round makes things worse; waiting one round, or re-measuring, fixes it. Our bot simulation shows exactly this.")

# ---- 6 decoder --------------------------------------------------------------------------------------------------------------
s = new_slide("The decoder: Union-Find, animated", 6)
text(s, ["1. Every lit tile that is left starts a small cluster.",
         "2. Clusters grow half a step at a time and merge when they touch (or reach the edge).",
         "3. Inside each cluster the decoder fixes a path between the lights. Then we check if the data is still safe."],
     0.6, 1.65, 6.2, 4.3, 22, space=14)
text(s, "Our own implementation of Delfosse and Nickerson (2021), with step-through controls.", 0.6, 6.0, 6.2, 0.9, 20, color=MUTED)
picture(s, board_uf, 7.2, 1.5, 5.6, 5.4)
notes(s, "At each checkpoint the game runs a Union-Find decoder that we wrote ourselves, and you can watch it. Each leftover light starts a cluster, the clusters grow and merge, then it fixes a path inside each cluster. There are step forward and back buttons so you can see why it made each choice. After that we check whether what is left is a line from edge to edge.")

# ---- 5 qiskit ---------------------------------------------------------------------------------------------------------------
s = new_slide("Qiskit validation", 7)
picture(s, fig, 0.5, 1.6, 6.6, 4.9)
text(s, ["Qiskit Aer (stabilizer method), syndrome-extraction circuits, d = 3, 5, 7.",
         f"10 000 shots per point, {shots_total:,} shots in all, 0 syndrome mismatches.",
         "A Python port of the decoder agrees with the browser decoder."],
     7.3, 1.55, 5.7, 3.0, 20, bullets=True, space=8)
rows = [["p", "d = 3", "d = 5", "d = 7"]] + [[f"{p:g}"] + [f"{100 * rate[(d, p)]:.2f} %" for d in (3, 5, 7)] for p in (0.02, 0.08, 0.11)]
gf = s.shapes.add_table(4, 4, Inches(7.3), Inches(4.6), Inches(5.5), Inches(1.8))
tbl = gf.table
for r, row in enumerate(rows):
    for c, v in enumerate(row):
        cell = tbl.cell(r, c)
        cell.text = v
        pp = cell.text_frame.paragraphs[0]
        pp.alignment = PP_ALIGN.CENTER
        f = pp.runs[0].font
        f.size = Pt(20); f.name = FONT; f.bold = r == 0; f.color.rgb = rgb(INK)
        cell.fill.solid(); cell.fill.fore_color.rgb = rgb("E5D6FF" if r == 0 else "FFFFFF")
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
caption(s, "Logical failure per decoding round (bit flips only)", 7.3, 6.5, 5.5, 0.4)
notes(s, "To check that our browser model is honest, we rebuilt it in Qiskit. Syndrome extraction circuits, simulated with Aer's stabilizer method, ten thousand shots per point, three hundred thirty thousand in total. Every shot's syndrome matched the recomputed one: zero mismatches. The table shows that at low error rates a bigger code is better, 0.86 percent for d equals 3 down to 0.11 percent for d equals 7, and at 11 percent the order flips.")

# ---- 6 insight --------------------------------------------------------------------------------------------------------------
s = new_slide("The insight: a threshold, and why you measure often", 8)
picture(s, chooser, 0.5, 1.6, 6.0, 4.7)
caption(s, "Wave 5 (9.5 % noise, blue and pink errors): if nobody fixes anything until the check, d = 7 is now the riskiest.", 0.5, 6.35, 6.0)
text(s, ["Above about 8 to 11 % noise, d = 7 stops beating d = 3. This fits the known Union-Find threshold of about 9.9 %.",
         "If nobody fixes anything until the check, errors pile up and the code loses.",
         "Fixing the lights every round splits the same errors over 6 rounds (about p/6 each), which stays below threshold.",
         "Lesson: measuring often is what makes QEC work."],
     6.8, 1.55, 6.2, 5.3, 21, bullets=True, space=10)
notes(s, "This is the insight the game teaches. Before each wave you choose the code size, and the chooser shows the chance of losing a heart if nobody fixes anything until the check. Those numbers are the Qiskit ones. At low noise a bigger code wins. Around eight to eleven percent, d equals seven stops beating d equals three, which fits the published Union-Find threshold of about ten percent. But if you fix the lights every round, the errors are split over six rounds, each about a sixth as big, and you stay below threshold. Measure often. That is what makes error correction work.")

# ---- 7 you vs algorithm -----------------------------------------------------------------------------------------------------
s = new_slide("You vs the algorithm", 9)
picture(s, chart, 0.5, 1.5, 8.4, 4.6)
text(s, ["Lines: Qiskit-measured risk if nobody fixes anything until the check.",
         "Dots: the player, one per wave. Squares: the computer fixing the lights every round, same errors.",
         "The game says honestly who did better."],
     9.1, 1.5, 3.9, 4.9, 20, bullets=True, space=10)
caption(s, "End screen of a scripted demo run (?demoSummary=1), not a human playthrough. Here the player lost 2 hearts, the computer 1.", 0.5, 6.2, 8.4)
notes(s, "At the end the game draws this chart. The curves are the Qiskit numbers, the pink dots are the player's waves, the squares are the computer fixing the lights every round on exactly the same errors. This screenshot is from our scripted demo run, not a human, and it shows the player losing two hearts to the computer's one. The game says so plainly. Beating the algorithm is the real challenge.")

# ---- 8 limits ---------------------------------------------------------------------------------------------------------------
s = new_slide("Honest limits, and what is next", 10)
text(s, "What this is not", 0.6, 1.6, 5.8, 0.6, 28, bold=True, color=DARK_VIOLET)
text(s, ["Code-capacity noise; readout errors only change what you see.",
         "Campaign events are teaching models with fixed parameters.",
         "Our Union-Find merges both boundaries into one node.",
         "A simulation, not hardware. No human playtest yet."],
     0.6, 2.3, 5.8, 4.2, 22, bullets=True, space=12)
text(s, "What is next", 6.9, 1.6, 5.8, 0.6, 28, bold=True, color="0A7F9E")
text(s, ["Full space-and-time decoding of measurement errors.",
         "Compare against minimum-weight matching.",
         "Playtest with real people.",
         "Try syndromes from real hardware."],
     6.9, 2.3, 5.9, 4.4, 22, bullets=True, space=12)
notes(s, "We want to be clear about what this is. It models code capacity noise: readout errors only change what the player sees, and the checkpoint readout is perfect. The campaign events are teaching models. Our Union-Find uses one merged boundary node. It is a simulation, and we have not yet run a human playtest. Next steps: add measurement errors and decode in space and time, compare with minimum-weight matching, playtest with real players, and eventually try hardware data.")

# ---- 9 team -----------------------------------------------------------------------------------------------------------------
s = new_slide("Team and AI disclosure", 11)
text(s, "[team names]", 0.6, 1.65, 12, 0.9, 40, bold=True, color=DARK_VIOLET)
text(s, ["The code was written by Claude Code (an AI assistant, with sub-agents) under a team member's direction.",
         "A second AI (Gemini) reviewed the science independently. The errors it found were fixed.",
         "Qiskit 2.6.2 and Qiskit Aer 0.18.4 produced all validation numbers, with fixed seeds and the data in the repository."],
     0.6, 2.85, 12.0, 3.8, 24, bullets=True, space=14)
notes(s, "We are [team names]. In the spirit of the rules: the code was written by Claude Code under our direction, and we say so. A second AI reviewed the documentation and found mistakes, which we fixed. All the validation numbers come from Qiskit and Aer with fixed seeds, so you can reproduce them. Thank you, and come play.")

OUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(OUT)
print("saved", OUT)

# ---- check: estimate overflow, optional rough render --------------------------------------------------------------------------
PX = 96  # 96 dpi: 1 pt = 96/72 px


def fnt(pt, bold=False):
    for n in ("calibrib.ttf" if bold else "calibri.ttf", "arial.ttf"):
        try:
            return ImageFont.truetype(n, pt)
        except OSError:
            pass
    return ImageFont.load_default()


def wrap(txt, font, width_px, draw):
    lines, cur = [], ""
    for w in txt.split(" "):
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width_px:
            cur = t
        else:
            lines.append(cur)
            cur = w
    return lines + [cur]


probe = ImageDraw.Draw(Image.new("RGB", (10, 10)))
bad = 0
for si, items, pt, w, h, bul, sp in TEXT_BOXES:
    f = fnt(round(pt * PX / 72))
    tot = 0
    for it in items:
        txt = ("•  " + it) if bul else it
        tot += len(wrap(txt, f, (w - 0.1) * PX, probe)) * pt * 1.2 + sp
    if tot / 72 > h + 0.05:
        bad += 1
        print(f"slide {si + 1}: text may overflow ({tot / 72:.2f} in > {h} in): {items[0][:50]}")
print("overflow warnings:", bad)

if "--preview" in sys.argv:
    out = Path(tempfile.gettempdir()) / "defense_preview"
    out.mkdir(exist_ok=True)
    for i, sl in enumerate(Presentation(OUT).slides):
        im = Image.new("RGB", (int(13.333 * PX), int(7.5 * PX)), "#" + BG)
        d = ImageDraw.Draw(im)
        for sh in sl.shapes:
            x, y, w, h = [int(v / 914400 * PX) for v in (sh.left, sh.top, sh.width, sh.height)]
            if sh.shape_type == 13:
                im.paste(Image.open(io.BytesIO(sh.image.blob)).convert("RGB").resize((w, h)), (x, y))
            elif sh.has_text_frame and sh.shape_type == 17:
                yy = y
                for p in sh.text_frame.paragraphs:
                    if not p.runs:
                        continue
                    r = p.runs[0]
                    f = fnt(round(r.font.size.pt * PX / 72), bool(r.font.bold))
                    for ln in wrap(p.text, f, w - 8, d):
                        tw = d.textlength(ln, font=f)
                        xx = x + (w - tw) / 2 if p.alignment == PP_ALIGN.CENTER else (x + w - tw if p.alignment == PP_ALIGN.RIGHT else x + 4)
                        d.text((xx, yy), ln, font=f, fill="#" + str(r.font.color.rgb))
                        yy += r.font.size.pt * 1.2 * PX / 72
                    yy += (p.space_after.pt if p.space_after else 0) * PX / 72
            elif sh.shape_type == 19 or getattr(sh, "has_table", False):
                yy = y
                for ri, r_ in enumerate(sh.table.rows):
                    xx = x
                    for c_ in r_.cells:
                        cw = w // 4
                        d.rectangle([xx, yy, xx + cw, yy + h // 4], outline="#B967FF", fill="#" + ("E5D6FF" if ri == 0 else "FFFFFF"))
                        d.text((xx + cw / 2, yy + h / 8), c_.text, font=fnt(27), fill="#" + INK, anchor="mm")
                        xx += cw
                    yy += h // 4
            elif sh.shape_type == 1:
                d.rectangle([x, y, x + w, y + h], fill="#" + str(sh.fill.fore_color.rgb))
        im.save(out / f"slide{i + 1}.png")
    print("preview in", out)
