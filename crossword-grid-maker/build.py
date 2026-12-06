"""Builds index.html by inlining the grid engine into the page.

Edit src/page.html (layout, drawing, saving) or src/engine.js (parsing,
grid search, numbering), then run:  python3 build.py
"""
from pathlib import Path

here = Path(__file__).parent
page = (here / "src" / "page.html").read_text(encoding="utf-8")
engine = (here / "src" / "engine.js").read_text(encoding="utf-8")
assert "/*GEN*/" in page, "src/page.html is missing the /*GEN*/ placeholder"
(here / "index.html").write_text(page.replace("/*GEN*/", engine), encoding="utf-8")
print("Wrote index.html")
