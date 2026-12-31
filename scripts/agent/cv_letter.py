#!/usr/bin/env python3
"""List motywacyjny: cv_letter.py <list.json> → .data/cv/List motywacyjny - FIRMA.pdf

list.json: {"lang": "pl", "short": "FIRMA", "to": ["Firma Sp. z o.o.", "Dział rekrutacji"], "date": "5 stycznia 2026",
 "subject": "Aplikacja na stanowisko …", "salutation": "Dzień dobry,", "body": ["akapit 1", "akapit 2"], "closing": "Z poważaniem,"}"""
import sys
from pathlib import Path
from common import CV, load
from cvgen import letter_html, pdf

if len(sys.argv) != 2:
    sys.exit(__doc__)
src = Path(sys.argv[1])
v = load(src)
page = src.with_suffix(".html")
page.write_text(letter_html(v), encoding="utf8")
out = CV / f"{ {'pl': 'List motywacyjny', 'en': 'Cover letter', 'de': 'Motivationsschreiben'}[v['lang']] } - {v['short']}.pdf"
n = pdf(page, out)
print(out, f"{n} str.", "" if n == 1 else "← SPRAWDŹ, powinna być 1")
