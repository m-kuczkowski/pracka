#!/usr/bin/env python3
"""Nowe ogłoszenia z portali bez logowania: search_portals.py <Znalezione.json> <wynik.json> [rocketjobs aplikuj praca olx]
Pomija adresy, które już są w arkuszu (kolumny G, Q, R). Wynik: {adres: źródła}. Tytuły filtruje INC/EXC; resztę ocenia agent.
pracuj.pl przeszukuj w Chrome: js/pracuj-search.js."""
import re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from common import UA, load, save

INC = re.compile(r"administrac|biuro|office|asyst|assistant|sekret|recep|rejestrat|pacjent|patient|customer|klient|support|reklamac|operat?ions|operacyjn|koordynat|coordinat|fund|reconcil|rozlicz|faktur|invoice|billing|accountant|ksieg|finans|finance|payroll|kadr|hr-|-hr|rekrut|recruit|talent|onboard|people|data|dane|danych|analit|analyst|raport|report|bi-|sql|excel|logist|spedy|eksport|export|import|celn|customs|zamow|order|zakup|procure|purchas|supply|planist|dokument|document|tlumacz|translat|jezyk|lokaliz|ukrain|rosyj|russian|edytor|content|copy|grafi|graphic|design|social|marketing|projekt|project|proces|compliance|kyc|aml|specjalist|specialist|junior|mlodsz|archiw|szkolen|e-commerce|ecommerce|wsparci|obslug|inspektor|referent|urzed")
EXC = re.compile(r"senior|starsz|kierown|manager|menedzer|dyrekt|director|head-|lead(er)?-|-lead|glown|sprzed|sales|handlow|przedstawiciel|doradc|account-exec|business-dev|telemark|ubezpieczen|programist|developer|engineer|inzyn|devops|architekt|architect|elektr|mechanik|spawacz|kierowc|driver|magazynier|operator|monter|produkcyjn|lekar|pielegn|ratownik|farmac|psycholog|nauczyciel|teacher|lektor|kelner|kucharz|sprzata|ochron|budow|niemieck|german|francusk|french|wlosk|italian|hiszpan|spanish|dutch|czesk|czech|wegier|szwedz|norwe|dunsk|turk|arab|japon|chinsk|chinese|prawnik|lawyer|serwisant|tester|java|python|security")
RJ = "marketing finanse bankowosc support zakupy zdrowie pm logistyka edukacja hr design bi-data praca-biurowa consulting media inne turystyka".split()
OLX = "administracja-biurowa hr-kadry obsluga-klienta-call-center ksiegowosc-finanse logistyka-zakupy-spedycja marketing-pr praktyki-staze pozostale-oferty-pracy".split()
SOURCES = {
    "rocketjobs": ([f"https://rocketjobs.pl/oferty-pracy/{c}/{k}" for c in ("bydgoszcz", "praca-zdalna", "wroclaw") for k in RJ],
                   r"/oferta-pracy/([a-z0-9-]+)", "https://rocketjobs.pl/oferta-pracy/{}"),
    "aplikuj": (["https://www.aplikuj.pl/praca/bydgoszcz" + (f"/strona-{i}" if i > 1 else "") for i in range(1, 9)],
                r"/oferta/(\d+/[a-z0-9-]+)", "https://www.aplikuj.pl/oferta/{}"),
    "praca": (["https://www.praca.pl/bydgoszcz" + (f"_{i}" if i > 1 else "") + ".html" for i in range(1, 8)],
              r"/([a-z0-9-]+_\d{6,}\.html)", "https://www.praca.pl/{}"),
    "olx": ([f"https://www.olx.pl/praca/{k}/bydgoszcz/?page={n}&search%5Border%5D=created_at:desc" for k in OLX for n in (1, 2)],
            r"(oferta/praca/[A-Za-z0-9-]+?-CID4-ID\w+\.html)", "https://www.olx.pl/{}"),
}


def page(url):
    return subprocess.run(["curl", "-sL", "-m", "25", "-A", UA, url], capture_output=True).stdout.decode(errors="replace")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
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
