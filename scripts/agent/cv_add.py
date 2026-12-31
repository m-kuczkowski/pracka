#!/usr/bin/env python3
"""Rezerwuje oferty i dodaje partię do panelu: cv_add.py <folder partii> <arkusz.json> [--dry-run]

Firma, stanowisko i link pochodzą z arkusza (sheet.py read), więc oferta musi już być w arkuszu.
Opcjonalnie w folderze: answers.json {"OF-…": {"Pytanie": "Odpowiedź"}} i letters.json {"OF-…": "/ścieżka/list.txt"}.
Ponowne uruchomienie jest bezpieczne: oferty, które już czekają w panelu, są pomijane. Panel przyjmuje tylko linki https.
Po udanym dodaniu dopisuje CV do tabeli „CV do ofert” w form-guide.md i tworzy zmiany.json dla sheet.py plan."""
import datetime, re, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from common import CV, by_id, cv_name, cv_table_add, load, review, save

CHANGES = ["Profil napisany pod to stanowisko", "Kluczowe kompetencje ułożone pod wymagania z ogłoszenia",
           "Skrócone opisy mniej pasujących prac; daty i firmy bez zmian"]


def command(m, row, answers, letter):
    a = ["add", m["id"], "--cv", str(CV / cv_name(m["short"])), "--company", row["D"], "--title", row["C"],
         "--location", row.get("F") or row.get("E") or "", "--summary", m["summary"]]
    if row.get("G", "").startswith("https://"):
        a += ["--url", row["G"]]
    for c in [m["change"], *CHANGES]:
        a += ["--change", c]
    for r in m["risks"]:
        a += ["--risk", r]
    for q, x in answers.items():
        a += ["--answer", f"{q}::{x}"]
    return a + (["--cover-letter", letter] if letter else [])


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    folder, sheet, dry = Path(sys.argv[1]), by_id(load(sys.argv[2])), "--dry-run" in sys.argv
    meta = load(folder / "meta.json")
    opt = lambda f: load(folder / f) if (folder / f).exists() else {}
    answers, letters = opt("answers.json"), opt("letters.json")
    for m in meta:
        if m["id"] not in sheet:
            sys.exit(f"{m['id']}: brak w arkuszu. Najpierw dopisz ofertę do arkusza.")
        if not (CV / cv_name(m["short"])).exists():
            sys.exit(f"{m['id']}: brak pliku {cv_name(m['short'])}")
    jobs = [(m, command(m, sheet[m["id"]][1], answers.get(m["id"], {}), letters.get(m["id"]))) for m in meta]
    for m in meta:
        if not sheet[m["id"]][1].get("G", "").startswith("https://"):
            print("UWAGA", m["id"], "link nie zaczyna się od https; w panelu go nie będzie, podaj go kandydatce na czacie")
    if dry:
        for m, a in jobs:
            print(m["id"], sheet[m["id"]][1]["D"], "|", sheet[m["id"]][1]["C"], "|", len(a), "argumentów")
        sys.exit(0)

    def run(job):
        m, a = job
        r = review("reserve", m["id"])
        if not r.get("ok"):
            return m, r
        if r.get("state") not in ("reserved", "prepared"):
            return m, {"ok": False, "error": "stan oferty: " + str(r.get("state"))}
        r = review(*a)
        if "czeka na decyzję" in str(r):  # dodana poprzednim uruchomieniem
            return m, {"ok": True, "already": True}
        return m, r

    with ThreadPoolExecutor(6) as pool:
        done = list(pool.map(run, jobs))
    today, changes = datetime.date.today().isoformat(), opt("zmiany.json")
    for m, r in done:
        print(m["id"], "JUŻ W PANELU" if r.get("already") else "OK" if r.get("ok") else "ODMOWA " + str(r))
        if not r.get("ok"):
            continue
        row, name = sheet[m["id"]][1], cv_name(m["short"])
        cv_table_add(m["id"], row["D"], name)
        notes = re.sub(r"^CV: .+?\.pdf\. ", "", row.get("R") or "")
        changes[m["id"]] = {"L": "Oczekuje na zatwierdzenie", "M": today, "R": f"CV: {name}. " + notes}
    save(folder / "zmiany.json", changes)
    print(sum(bool(r.get("ok")) for _, r in done), "z", len(done), "dodanych; zmiany do arkusza:", folder / "zmiany.json")
    sys.exit(0 if all(r.get("ok") for _, r in done) else 1)
