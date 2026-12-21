"""Write public/assets/tokens.json: where the sabda tokenizer cuts each run of text on the page.

Run this after changing any words in public/index.html:
    python3 scripts/tokens.py path/to/independent-matched-128k.pyz
Add --check to only report whether tokens.json is up to date.
"""

import json
import re
import sys
import zipfile
from html.parser import HTMLParser
from pathlib import Path

PUBLIC = Path(__file__).resolve().parent.parent / "public"
OUT = PUBLIC / "assets/tokens.json"
VOID = {"meta", "link", "input", "br", "img", "hr"}


class Text(HTMLParser):
    """Collects text the way site.js does: one run per text node, outside [data-raw], script and style."""

    def __init__(self):
        super().__init__()
        self.stack, self.run, self.runs = [], "", []

    def flush(self):
        text = re.sub(r"\s+", " ", self.run)
        if text.strip() and "body" in [t for t, _ in self.stack] and not any(raw for _, raw in self.stack):
            self.runs.append(text)
        self.run = ""

    def handle_starttag(self, tag, attrs):
        self.flush()
        if tag not in VOID:
            self.stack.append((tag, tag in ("script", "style") or "data-raw" in dict(attrs)))

    def handle_startendtag(self, tag, attrs):
        self.flush()

    def handle_endtag(self, tag):
        self.flush()
        self.stack.pop()

    def handle_comment(self, data):
        self.flush()

    def handle_data(self, data):
        self.run += data


def main():
    args = [a for a in sys.argv[1:] if a != "--check"]
    if len(args) != 1:
        sys.exit(__doc__)
    sys.path.insert(0, args[0])
    from minimum_byte_encoder import MinimumByteEncoder

    with zipfile.ZipFile(args[0]) as z:
        pieces = json.loads(z.read("model.json"))["pieces"]
    model = MinimumByteEncoder([bytes.fromhex(p) if p is not None else None for p in pieces])

    parser = Text()
    parser.feed((PUBLIC / "index.html").read_text(encoding="utf-8"))
    table = {}
    for text in parser.runs:
        data, cuts, end = text.encode(), [], 0
        for i in model.encode(text):
            end += len(model.pieces[i])
            # Offsets count UTF-16 units, as JavaScript does. A cut inside a character is shown at its start.
            cuts.append(len(data[:end].decode("utf-8", "ignore").encode("utf-16-le")) // 2)
        assert end == len(data), text
        table[text] = cuts

    body = json.dumps(table, ensure_ascii=False, separators=(",", ":")) + "\n"
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != body:
            sys.exit("tokens.json is out of date")
        print("tokens.json is up to date")
    else:
        OUT.write_text(body, encoding="utf-8")
        print(f"{sum(len(table[t]) for t in parser.runs)} tokens in {len(parser.runs)} runs of text")


main()
