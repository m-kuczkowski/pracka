#!/usr/bin/env python3
"""Nadaje ID nowym ofertom i tworzy wiersze do wklejenia: new_rows.py <Znalezione.json> <nowe.json> <folder>

nowe.json: lista obiektów z kolumnami arkusza: C stanowisko, D firma, E miasto, F lokalizacja, G link, H wynagrodzenie, I umowa,
L status (domyślnie „Nowa”), N kategoria, P termin RRRR-MM-DD, Q inne źródła, R wymagania i uwagi.
Numer jest zawsze o 1 większy od najwyższego z tego dnia W ARKUSZU, więc odczytaj świeży eksport tuż przed uruchomieniem."""
import datetime, re, sys
from pathlib import Path
from common import load, quote, save

if len(sys.argv) != 4:
    sys.exit(__doc__)
sheet, new, folder = load(sys.argv[1]), load(sys.argv[2]), Path(sys.argv[3])
today = datetime.date.today()
prefix = f"OF-{today:%Y%m%d}-"
number = max([int(v["A"][-3:]) for v in sheet.values() if str(v.get("A", "")).startswith(prefix)] or [0])
links = " ".join(str(v.get(c) or "") for v in sheet.values() for c in "GQR")
norm = lambda v: (re.sub(r"\W", "", str(v.get("D") or "").lower())[:12], re.sub(r"\W", "", str(v.get("C") or "").lower())[:25])
seen = {norm(v): v["A"] for v in sheet.values() if v.get("A")}
firms = {}
for v in sheet.values():
    if v.get("A") and len(norm(v)[0]) > 2:
        firms.setdefault(norm(v)[0], []).append(f"{v['A']} {v.get('C', '')} [{v.get('L', '')}]")
rows, ids = [], []
for v in new:
    for c in "CDEG":
        if not v.get(c):
            sys.exit(f"Brak kolumny {c}: {v}")
    nr = re.search(r"oferta,(\d+)|ID\w+(?=\.html)|\d{7,}", v["G"])
    if v["G"] in links or (nr and nr[0] in links):
        print("POMINIĘTO, link już jest w arkuszu:", v["G"])
        continue
    if norm(v) in seen:
        print(f"UWAGA, ta sama firma i stanowisko co {seen[norm(v)]}, porównaj ogłoszenia:", v["D"], "|", v["C"])
    elif norm(v)[0] in firms:
        print(f"Ta firma jest już w arkuszu, sprawdź, czy to nie ta sama oferta: {v['D']} | {v['C']} ←", "; ".join(firms[norm(v)[0]][:6]))
    number += 1
    r = {"H": "Nie podano", "L": "Nowa", "M": today, "O": "Aktywna", **v, "A": f"{prefix}{number:03d}", "B": today}
    seen[norm(v)] = r["A"]
    ids.append({**{k: str(x) for k, x in r.items()}})
    rows.append("\t".join(quote(str(r.get(c) or "")) for c in "ABCDEFGHIJKLMNOPQR"))
folder.mkdir(parents=True, exist_ok=True)
(folder / "nowe.tsv").write_text("\n".join(rows), encoding="utf8")
save(folder / "nowe-z-id.json", ids)
print(f"{len(rows)} wierszy: wklej {folder / 'nowe.tsv'} od A{max(map(int, sheet)) + 1}")
