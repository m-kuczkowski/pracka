#!/usr/bin/env python3
"""Nowe ogłoszenia z portali bez logowania: search_portals.py <Znalezione.json> <wynik.json> [rocketjobs aplikuj praca olx]
Pomija adresy, które już są w arkuszu (kolumny G, Q, R). Wynik: {adres: źródła}. Tytuły filtruje INC/EXC; resztę ocenia agent.
Miasta, kategorie i słowa: .data/szukanie.json.
search_portals.py js   wypisuje skrypt do przeszukania pracuj.pl w karcie Chrome."""
import json, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from common import DATA, ROOT, UA, load, save

CONFIG = DATA / "szukanie.json"  # miasta, kategorie i słowa danej osoby


def config():
    if not CONFIG.exists():
        sys.exit("Brak .data/szukanie.json. Utwórz go przez new_person.py albo skopiuj wzór z docs/handover/szablony/nowa-osoba/.")
    return load(CONFIG)


def sources(c):
    many = lambda first, more, n: [first] + [more.format(i) for i in range(2, n + 1)]
    return {
        "rocketjobs": ([f"https://rocketjobs.pl/oferty-pracy/{p}/{k}" for p in c["rocketjobs"]["places"] for k in c["rocketjobs"]["categories"]],
                       r"/oferta-pracy/([a-z0-9-]+)", "https://rocketjobs.pl/oferta-pracy/{}"),
        "aplikuj": ([u for p in c["aplikuj"] for u in many(f"https://www.aplikuj.pl/praca/{p}", f"https://www.aplikuj.pl/praca/{p}/strona-{{}}", 8)],
                    r"/oferta/(\d+/[a-z0-9-]+)", "https://www.aplikuj.pl/oferta/{}"),
        "praca": ([u for p in c["praca"] for u in many(f"https://www.praca.pl/{p}.html", f"https://www.praca.pl/{p}_{{}}.html", 7)],
                  r"/([a-z0-9-]+_\d{6,}\.html)", "https://www.praca.pl/{}"),
        "olx": ([f"https://www.olx.pl/praca/{k}/{p}/?page={n}&search%5Border%5D=created_at:desc" for p in c["olx"]["places"] for k in c["olx"]["categories"] for n in (1, 2)],
                r"(oferta/praca/[A-Za-z0-9-]+?-CID4-ID\w+\.html)", "https://www.olx.pl/{}"),
    }


def page(url):
    return subprocess.run(["curl", "-sL", "-m", "25", "-A", UA, url], capture_output=True).stdout.decode(errors="replace")


if __name__ == "__main__":
    if sys.argv[1:] == ["js"]:
        print((ROOT / "scripts/agent/js/pracuj-search.js").read_text(encoding="utf8").replace("__LISTY__", json.dumps(config()["pracuj"])))
        sys.exit()
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    c = config()
    SOURCES, INC, EXC = sources(c), re.compile("|".join(c["include"])), re.compile("|".join(c["exclude"]) or r"(?!)")
    sheet = " ".join(str(v.get(c) or "") for v in load(sys.argv[1]).values() for c in "GQR")
    found = {}
    for name in sys.argv[3:] or SOURCES:
        urls, rx, link = SOURCES[name]
        with ThreadPoolExecutor(4) as pool:
            pages = list(pool.map(page, urls))
        keys = {k for p in pages for k in re.findall(rx, p)}
        key = lambda k: (re.search(r"ID\w+(?=\.html)|\d{6,}", k) or [k])[0] if name != "rocketjobs" else k
        new = {k for k in keys if key(k) not in sheet}
        fit = {k for k in new if INC.search(k.lower()) and not EXC.search(k.lower())}
        print(f"{name}: {len(keys)} ogłoszeń, {len(new)} nowych, {len(fit)} po filtrze; puste strony: {sum(len(p) < 5000 for p in pages)}")
        found.update({link.format(k): name for k in sorted(fit)})
    save(sys.argv[2], found)
    print(len(found), "→", sys.argv[2])
