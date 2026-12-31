#!/usr/bin/env python3
"""Nowa osoba szukająca pracy.

  new_person.py create   tworzy pusty katalog .data/ z wzorów (nic nie nadpisuje) i startowy arkusz .xlsx
  new_person.py bank     zapisuje odpowiedzi osoby z .data/pytania.json w banku odpowiedzi panelu
  new_person.py check    sprawdza, czego jeszcze brakuje, zanim zaczniesz szukać ofert i pisać CV

Jedna kopia repozytorium = jedna osoba. Jeśli w .data/ są już dane kogoś innego, użyj osobnej kopii repozytorium."""
import json, re, shutil, subprocess, sys, zipfile
from xml.sax.saxutils import escape
from common import DATA, ROOT, WORK, form_data, load
from cvgen import CHROME, FACTS
from pathlib import Path

SRC = ROOT / "docs/handover/szablony/nowa-osoba"
PLACE = {"cv.json": "candidate/cv.json"}
TODO = "UZUPELNIJ"
TABS = {
    "Znalezione oferty": ["ID oferty", "Data znalezienia", "Stanowisko", "Firma", "Miasto", "Lokalizacja", "Link do oferty", "Wynagrodzenie",
                          "Rodzaj umowy", "Ocena dopasowania", "Uzasadnienie oceny", "Status", "Data ostatniej weryfikacji", "Kategoria stanowiska",
                          "Aktualność", "Termin oferty", "Inne źródła", "Wymagania i uwagi"],
    "Aplikacje": ["ID", "Stanowisko", "Firma", "Miasto", "Lokalizacja", "Data aplikacji", "CV", "Link do CV", "Link do oferty", "Źródło",
                  "Rodzaj umowy", "Wynagrodzenie", "Dopasowanie", "Status", "Data ostatniego kontaktu", "Data follow-up", "Notatki",
                  "Kategoria stanowiska", "ID oferty", "Data pierwszej odpowiedzi", "Data pierwszego zaproszenia", "Data oferty zatrudnienia", "Dowód wysyłki"],
}


def workbook(path):
    """Minimalny .xlsx z nagłówkami; Google Sheets otwiera go po wgraniu na Dysk."""
    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    pkg = "http://schemas.openxmlformats.org/package/2006"
    head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", f'{head}<Types xmlns="{pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
                   + "".join(f'<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' for i in range(1, len(TABS) + 1)) + "</Types>")
        z.writestr("_rels/.rels", f'{head}<Relationships xmlns="{pkg}/relationships"><Relationship Id="r1" Type="{office}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        z.writestr("xl/workbook.xml", f'{head}<workbook {ns} xmlns:r="{office}"><sheets>' + "".join(f'<sheet name="{n}" sheetId="{i}" r:id="r{i}"/>' for i, n in enumerate(TABS, 1)) + "</sheets></workbook>")
        z.writestr("xl/_rels/workbook.xml.rels", f'{head}<Relationships xmlns="{pkg}/relationships">' + "".join(f'<Relationship Id="r{i}" Type="{office}/worksheet" Target="worksheets/sheet{i}.xml"/>' for i in range(1, len(TABS) + 1)) + "</Relationships>")
        for i, cols in enumerate(TABS.values(), 1):
            cells = "".join(f'<c r="{chr(64 + k)}1" t="inlineStr"><is><t>{escape(c)}</t></is></c>' for k, c in enumerate(cols, 1))
            z.writestr(f"xl/worksheets/sheet{i}.xml", f'{head}<worksheet {ns}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData><row r="1">{cells}</row></sheetData></worksheet>')


def create():
    used = [p for p in ("candidate", "cv", "sent-applications.md", "form-data.json") if (DATA / p).exists()]
    if used:
        sys.exit(f"W {DATA} są już dane ({', '.join(used)}). Nic nie zmieniono. Dla innej osoby użyj osobnej kopii repozytorium.")
    for d in ("candidate", "cv", "work"):
        (DATA / d).mkdir(parents=True, exist_ok=True)
    for f in sorted(SRC.iterdir()):
        shutil.copyfile(f, DATA / PLACE.get(f.name, f.name))
    workbook(WORK / "arkusz-startowy.xlsx")
    print(f"Utworzono {DATA}. Teraz: oryginalne CV do candidate/, uzupełnij pola {TODO}, wgraj work/arkusz-startowy.xlsx na Dysk (rozdział 00).")


def review(*args):
    r = subprocess.run(["npm", "run", "-s", "review", "--", "answer", *args], cwd=ROOT, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"npm run review -- answer {args[0]}: {(r.stderr or r.stdout).strip()[-300:]}")
    return r.stdout


def questions():
    """Pytania z odpowiedzią; null oznacza „nie dotyczy albo pytać za każdym razem”."""
    return {q: a for q, a in load(DATA / "pytania.json").items() if q != "_opis" and a is not None}


def in_bank():
    out = review("list")
    return {a["question"]: a["answer"] for a in json.loads(out[out.index("["):])}


def bank():
    todo = [q for q, a in questions().items() if TODO in str(a)]
    if todo:
        sys.exit("Najpierw zapytaj osobę o:\n– " + "\n– ".join(todo))
    old, new = in_bank(), questions()
    diff = [q for q in new if old.get(q) and old[q] != str(new[q])]
    if diff:
        sys.exit("W banku jest już inna odpowiedź. Ustal z osobą, która jest aktualna, i popraw ją w panelu albo w pytania.json:\n– " + "\n– ".join(diff))
    for q, a in new.items():
        if not old.get(q):
            review("set", q, str(a))
    print(f"Bank odpowiedzi: {len(new)} z {len(new)} pytań.")


def cv_problems():
    d, out = load(FACTS), []
    langs = d.get("languages") or {}
    if not langs:
        return ["cv.json: brak wersji językowych"]
    first, base = next(iter(langs.items()))
    shape = [(j["id"], len(j["bullets"])) for j in base["jobs"]]
    ids = [i for i, _ in shape]
    if len(set(ids)) != len(ids) or any(not re.fullmatch("[a-z]", i) for i in ids):
        out.append("cv.json: id prac muszą być różnymi pojedynczymi literami a–z")
    out += [f"cv.json: praca {i} ma {n} punktów, najwięcej może być 16" for i, n in shape if n > 16]
    out += [f"cv.json: wersja {l} ma inne prace albo inną liczbę punktów niż {first}" for l, x in langs.items()
            if [(j["id"], len(j["bullets"])) for j in x["jobs"]] != shape]
    if d.get("photo") and not (DATA / "candidate" / d["photo"]).exists():
        out.append(f"brak zdjęcia candidate/{d['photo']}")
    f = form_data()
    if d["name"] != f"{f['firstName']} {f['lastName']}":
        out.append("imię i nazwisko w cv.json i form-data.json się różnią")
    if d["email"] != f["email"]:
        out.append("e-mail w cv.json i form-data.json się różni")
    if re.sub(r"\D", "", d["phone"]) != re.sub(r"\D", "", f["phoneNumber"]):
        out.append("telefon w cv.json i form-data.json się różni")
    return out


def check():
    bad = []
    for f in sorted(SRC.iterdir()):
        p = DATA / PLACE.get(f.name, f.name)
        if not p.exists():
            bad.append(f"brak pliku {p.relative_to(DATA)}")
        elif p.suffix == ".json":
            try:
                n = json.dumps({k: v for k, v in load(p).items() if k != "_opis"}, ensure_ascii=False).count(TODO)
            except ValueError as err:
                bad.append(f"{p.relative_to(DATA)}: błąd JSON, {err}")
                continue
            if n:
                bad.append(f"{p.relative_to(DATA)}: {n} pól {TODO}")
        elif (n := p.read_text(encoding="utf8").count(TODO)):
            bad.append(f"{p.relative_to(DATA)}: {n} pól {TODO}")
    if not [x for x in (DATA / "candidate").glob("*") if x.suffix.lower() in (".pdf", ".docx")]:
        bad.append("brak oryginalnego CV (PDF lub DOCX) w candidate/")
    if not any("cv.json" in b or "form-data" in b for b in bad):
        bad += cv_problems()
    if not any("pytania.json" in b for b in bad):
        saved = in_bank()
        lost = [q for q in questions() if not saved.get(q)]
        if lost:
            bad.append(f"bank odpowiedzi: brakuje {len(lost)} odpowiedzi z pytania.json; uruchom new_person.py bank")
    if not Path(CHROME).exists():
        bad.append("brak Google Chrome (potrzebny do PDF)")
    if bad:
        print("\n".join("– " + b for b in bad))
        sys.exit(f"NIEGOTOWE: {len(bad)}")
    print("GOTOWE: można szukać ofert i tworzyć CV.")


if __name__ == "__main__":
    {"create": create, "bank": bank, "check": check}.get(sys.argv[1] if len(sys.argv) == 2 else "", lambda: sys.exit(__doc__))()
