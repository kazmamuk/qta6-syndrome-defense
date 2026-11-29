"""Render submission/project_writeup.md to submission/project_writeup.pdf (Markdown -> HTML -> Chromium PDF via Playwright).
Usage: python scripts/make_writeup_pdf.py   (needs the `markdown` package and the frontend's node_modules/playwright)."""
import pathlib, subprocess, markdown

ROOT = pathlib.Path(__file__).resolve().parents[1]
md = (ROOT / "submission/project_writeup.md").read_text(encoding="utf8")
body = markdown.markdown(md, extensions=["tables", "fenced_code"])
css = """body{font:11pt/1.45 Calibri,Arial,sans-serif;color:#1B1446;max-width:760px;margin:0 auto}h1{font-size:20pt;color:#4A1FA0}h2{font-size:14pt;color:#4A1FA0;
border-bottom:2px solid #01CDFE;padding-bottom:2px;margin-top:18px}table{border-collapse:collapse;width:100%;font-size:9.5pt;margin:8px 0}th,td{border:1px solid #C9BCF2;
padding:4px 6px;text-align:left;vertical-align:top}th{background:#EFE6FF}code{font-size:9.5pt}img{max-width:100%}"""
html = ROOT / "submission/_writeup.html"
html.write_text(f"<!doctype html><meta charset=utf-8><style>{css}</style>{body}", encoding="utf8")
js = f"""const {{chromium}}=require({str(ROOT / 'frontend/node_modules/playwright')!r});(async()=>{{const b=await chromium.launch();const p=await b.newPage();
await p.goto('file:///'+{str(html).replace(chr(92), '/')!r});await p.pdf({{path:{str(ROOT / 'submission/project_writeup.pdf').replace(chr(92), '/')!r},format:'A4',
margin:{{top:'16mm',bottom:'16mm',left:'16mm',right:'16mm'}}}});await b.close();}})();"""
subprocess.run(["node", "-e", js], check=True)
html.unlink()
print("saved submission/project_writeup.pdf")
