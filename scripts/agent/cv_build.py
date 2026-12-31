#!/usr/bin/env python3
"""Buduje partię CV: cv_build.py <folder partii>   (np. .data/cv/build/b1231, w nim spec.txt)

Jedna linia spec.txt = jedna oferta, 10 pól oddzielonych „|”:
ID|język (pl, en, de)|NAZWA PLIKU|stanowisko w nagłówku|profil|8 kompetencji po „;”|punkty prac|główna zmiana|ryzyka po „;”|dlaczego pasuje

Punkty prac: litera pracy + numery punktów od 0 (10=a, 11=b … 15=f), np. „a012 b0 c13”. Litery i punkty są w .data/candidate/cv.json.
Starsze dane bez cv.json używają prywatnych generatorów .data/tools/cvgen.py (pl) i cvgen_en.py (en)."""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from common import CV, DATA, META, cv_name, form_data, full_id, load, save
from cvgen import FACTS, cv_html, letters, pdf

JOBS = letters() if FACTS.exists() else form_data()["jobs"]  # litera → praca
LANGS = list(load(FACTS)["languages"]) if FACTS.exists() else ["pl", "en"]


def parse(line, n):
    p = line.split("|")
    if len(p) != 10:
        sys.exit(f"spec.txt, linia {n}: {len(p)} pól zamiast 10")
    i, lang, short, target, profile, keys, bullets, change, risks, summary = (x.strip() for x in p)
    keys = [k.strip() for k in keys.split(";")]
    if len(keys) != 8 or lang not in LANGS:
        sys.exit(f"spec.txt, linia {n}: potrzeba 8 kompetencji (jest {len(keys)}) i języka z {'/'.join(LANGS)} (jest „{lang}”)")
    unknown = [b[0] for b in bullets.split() if b[0] not in JOBS]
    if unknown:
        sys.exit(f"spec.txt, linia {n}: nieznane litery prac {unknown}. Dostępne: {' '.join(JOBS)}")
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
    if FACTS.exists():
        Path(f"{base}.html").write_text(cv_html(variant, meta["lang"]), encoding="utf8")
    else:
        gen = DATA / "tools" / ("cvgen.py" if meta["lang"] == "pl" else "cvgen_en.py")
        subprocess.run([sys.executable, str(gen), f"{base}.json", f"{base}.html"], check=True)
    pages = pdf(f"{base}.html", CV / cv_name(meta["short"]))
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
        print(m["id"], cv_name(m["short"]), f"{pages} str.", "" if pages in (1, 2) else "← SPRAWDŹ, powinny być najwyżej 2")
