#!/usr/bin/env python3
"""Buduje partię CV: cv_build.py <folder partii>   (np. .data/cv/build/b1231, w nim spec.txt)

Jedna linia spec.txt = jedna oferta, 10 pól oddzielonych „|”:
ID|pl lub en|NAZWA PLIKU|stanowisko w nagłówku|profil|8 kompetencji po „;”|punkty prac|główna zmiana|ryzyka po „;”|dlaczego pasuje

Punkty prac: litera pracy + numery punktów z generatora (0–9, a=10, b=11, c=12, d=13), np. „f12 n0 e01 m1 s25 p04 g03”.
Generatory CV z faktami są prywatne: .data/tools/cvgen.py (pl) i cvgen_en.py (en)."""
import os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from common import CV, DATA, META, cv_name, form_data, full_id, load, save

JOBS = form_data()["jobs"]  # litera → klucz pracy w cvgen.py
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")


def parse(line, n):
    p = line.split("|")
    if len(p) != 10:
        sys.exit(f"spec.txt, linia {n}: {len(p)} pól zamiast 10")
    i, lang, short, target, profile, keys, bullets, change, risks, summary = (x.strip() for x in p)
    keys = [k.strip() for k in keys.split(";")]
    if len(keys) != 8 or lang not in ("pl", "en"):
        sys.exit(f"spec.txt, linia {n}: potrzeba 8 kompetencji (jest {len(keys)}) i języka pl/en")
    picks = {JOBS[b[0]]: [int(c, 16) for c in b[1:]] for b in bullets.split()}
    if set(picks) != set(JOBS.values()):
        sys.exit(f"spec.txt, linia {n}: podaj punkty dla każdej pracy: {' '.join(JOBS)}")
    variant = dict(target=target, profile=profile, key=keys, bullets=picks)
    meta = dict(id=full_id(i), lang=lang, short=short, target=target, change=change,
                risks=[r.strip() for r in risks.split(";") if r.strip()], summary=summary)
    return variant, meta


def build(folder, variant, meta):
    base = folder / meta["id"]
    save(f"{base}.json", variant)
    gen = DATA / "tools" / ("cvgen.py" if meta["lang"] == "pl" else "cvgen_en.py")
    subprocess.run([sys.executable, str(gen), f"{base}.json", f"{base}.html"], check=True)
    out = CV / cv_name(meta["short"])
    with tempfile.TemporaryDirectory() as profile:
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--no-pdf-header-footer",
                        f"--print-to-pdf={out}", f"file://{Path(f'{base}.html').resolve()}"], capture_output=True, timeout=60)
    pages = max([int(x) for x in re.findall(rb"/Count (\d+)", out.read_bytes())] or [0]) if out.exists() else 0
    return meta, pages


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = Path(sys.argv[1])
    lines = [l for l in (folder / "spec.txt").read_text(encoding="utf8").splitlines() if l.strip()]
    todo = [parse(l, n) for n, l in enumerate(lines, 1)]
    shorts = [m["short"] for _, m in todo]
    known = load(META) if META.exists() else {}
    for _, m in todo:
        owner = [k for k, v in known.items() if v.get("short") == m["short"] and k != m["id"]]
        if owner or shorts.count(m["short"]) > 1:
            sys.exit(f"Nazwa {m['short']} jest już użyta ({owner or 'w tej partii'}). Wybierz inną, żeby nie nadpisać wysłanego CV.")
    with ThreadPoolExecutor(4) as pool:
        done = list(pool.map(lambda t: build(folder, *t), todo))
    save(folder / "meta.json", [m for m, _ in done])
    save(META, {**known, **{m["id"]: m for m, _ in done}})
    for m, pages in done:
        print(m["id"], cv_name(m["short"]), f"{pages} str.", "" if pages == 2 else "← SPRAWDŹ, powinny być 2")
