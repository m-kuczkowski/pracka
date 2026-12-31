# Konta i połączenia krok po kroku

Co trzeba założyć i podłączyć, zanim agent zacznie szukać pracy dla **nowej osoby**. Zajmuje to zwykle ok. godziny. Kroki z oznaczeniem **OSOBA** robi człowiek, bo dotyczą haseł, kodów i regulaminów. Kroki **AGENT** robi Claude albo Codex.

Agent prowadzi przez tę listę po jednym punkcie, sprawdza każdy i dopiero potem przechodzi dalej.

## 1. Nowy Gmail tylko do szukania pracy (OSOBA)

1. Wejdź na [accounts.google.com/signup](https://accounts.google.com/signup) i załóż konto. Adres najlepiej prosty: `imie.nazwisko.praca@gmail.com`. Ten adres zobaczą pracodawcy.
2. Imię i nazwisko wpisz tak, jak na CV: tak podpiszą się Twoje e-maile.
3. Potwierdź numer telefonu i włącz weryfikację dwuetapową. Hasło zapisz w menedżerze haseł. **Nie podawaj go agentowi ani na czacie.**
4. Sprawdzaj tę skrzynkę także w telefonie: tu przyjdą zaproszenia na rozmowy.

Dlaczego osobne konto: agent czyta całą skrzynkę, więc nie powinna to być prywatna poczta, a wszystkie odpowiedzi firm są w jednym miejscu.

## 2. Osobny profil Chrome (OSOBA)

1. Chrome → ikona profilu w prawym górnym rogu → dodaj nowy profil. Nazwij go np. „Praca – Imię”.
2. Zaloguj w nim **tylko** nowego Gmaila. Dzięki temu arkusz i portale zawsze otwierają się na właściwym koncie.
3. Wszystkie dalsze kroki rób w tym profilu.

## 3. Konta na portalach (OSOBA)

| Portal    | Jak założyć                                                                                                       | Po co                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| pracuj.pl | [pracuj.pl](https://www.pracuj.pl) → Konto → logowanie przez Google, nowym Gmailem                                | najwięcej ofert i najszybsza wysyłka         |
| OLX       | [olx.pl](https://www.olx.pl) → Twoje konto → „Kontynuuj przez Google”; OLX może poprosić o potwierdzenie telefonu | oferty lokalne                               |
| pozostałe | niczego nie zakładaj na zapas                                                                                     | RocketJobs i większość firm działa bez konta |

Na każdym koncie:

- wpisz imię, nazwisko i telefon dokładnie tak, jak na CV; na pracuj.pl formularz bierze je z konta,
- regulamin zaakceptuj, a zgody marketingowe, newsletter i widoczność profilu dla pracodawców zostaw wyłączone,
- nie wgrywaj CV: agent doda właściwe do każdej oferty. pracuj.pl mieści tylko 6 plików.

## 4. Claude: aplikacja i konektory (OSOBA, agent sprawdza)

1. Zainstaluj aplikację [Claude](https://claude.com/download) i zaloguj się na płatny plan. Konto Claude może mieć inny adres niż nowy Gmail.
2. Wejdź na [claude.ai/customize/connectors/yours](https://claude.ai/customize/connectors/yours) i podłącz **Gmail** oraz **Google Drive**. W oknie Google wybierz **nowego Gmaila** i zezwól na dostęp.
3. Gdy konektory są już połączone z innym kontem Google: „Disconnect”, a potem połącz ponownie i wybierz nowe konto. Konektor widzi tylko konto, które wybrano przy logowaniu. Dlatego dwie osoby nie powinny prowadzić szukania pracy na jednym koncie Claude w tym samym czasie: za każdym razem trzeba by przełączać konektory.
4. W planie Team lub Enterprise konektory musi najpierw włączyć właściciel organizacji.
5. Otwórz **nową** sesję w folderze repozytorium. W Claude Code `/mcp` pokazuje, czy Gmail i Drive są dostępne. Konektory z claude.ai działają po zalogowaniu kontem Claude, nie kluczem API.

## 5. Claude in Chrome: klikanie i wgrywanie CV (OSOBA)

1. W **nowym profilu Chrome** zainstaluj rozszerzenie [Claude](https://chromewebstore.google.com/detail/claude/fcoeoabgfenejglbffodgkkbkcdhcgfn) i zaloguj się w nim na **to samo** konto Claude co w aplikacji. Przy innym koncie agent widzi komunikat „Browser extension is not connected”.
2. Gdy masz kilka profili Chrome, zostaw otwarty tylko ten do pracy, a rozszerzenie w pozostałych wyłącz. Inaczej agent może trafić na niewłaściwe konto.
3. W terminalowym Claude Code uruchom `claude --chrome` albo wpisz `/chrome`, aby sprawdzić połączenie.
4. Gdy Claude pyta o dostęp do strony, zezwól dla portali, z których korzystasz: pracuj.pl, olx.pl, docs.google.com, rocketjobs.pl, erecruiter.pl.

## 6. Codex zamiast Claude

1. Zainstaluj Codex i zaloguj się. Włącz dostęp do sieci ([docs/agents.md](../agents.md), „Codex i Claude Code”).
2. Settings → Plugins → zainstaluj **Gmail** i **Google Drive**, zaloguj się nowym Gmailem i otwórz nową rozmowę. Gdy Drive jest połączony, a Codex go nie widzi, wybierz go w zadaniu ręcznie: Sources → Use plugins. Nazwy menu mogą się różnić między wersjami.
3. Do wysyłki Codex musi umieć sterować prawdziwym Chrome i **wgrywać pliki**. Wykonaj próbę z punktu 8. Jeśli jej nie przejdzie, Codex może szukać ofert, robić CV i prowadzić panel, a wysyłkę robi Claude z tym samym identyfikatorem agenta.

Pełnej wysyłki w Codexie jeszcze nie sprawdziliśmy, dlatego pierwszą zrób pojedynczo.

## 7. Arkusz na Dysku Google

1. **AGENT:** `python3 scripts/agent/new_person.py create` tworzy `.data/work/arkusz-startowy.xlsx` z gotowymi zakładkami, kolumnami i listami statusów.
2. **OSOBA** (albo agent w jej Chrome): wejdź na [drive.google.com](https://drive.google.com) na nowym Gmailu → Nowy → Prześlij plik → wybierz ten plik.
3. Otwórz go dwuklikiem, potem Plik → **Zapisz jako Arkusze Google**. To ważne: zwykłego pliku .xlsx agent nie wyeksportuje tak samo. Nazwij kopię „Praca – Imię”, a plik .xlsx możesz usunąć.
4. Skopiuj adres arkusza i podaj agentowi. ID to część między `/d/` a `/edit`.
5. **AGENT:** wpisz adres i ID do `.data/candidate-sources.json`, zrób eksport konektorem Drive i odczytaj obie zakładki (rozdział [03](03-arkusz.md)).
6. Arkusza nie udostępniaj publicznie. Jeśli ktoś ma pomagać, dodaj go po adresie e-mail.

## 8. Próba wszystkiego (AGENT)

Wykonaj tabelę „Próba narzędzi” z rozdziału [02](02-konfiguracja.md) i pokaż osobie wynik:

| Sprawdzam                                                       | Musi być                        |
| --------------------------------------------------------------- | ------------------------------- |
| adres, na który przychodzi poczta widoczna w konektorze Gmail   | nowy Gmail                      |
| eksport arkusza konektorem Drive                                | obie zakładki, właściwe kolumny |
| konto w karcie arkusza w Chrome                                 | nowy Gmail, prawo edycji        |
| pracuj.pl i OLX w Chrome                                        | zalogowana ta osoba             |
| próbny plik w polu wgrywania, bez wysyłania                     | nazwa pliku widoczna na stronie |
| `candidate-sources.json`, `form-data.json`, `accounts.md`       | nowy Gmail, bez haseł           |
| jeden subagent `haiku` i jeden `sonnet`, zadanie „tylko odczyt” | oba odpowiadają                 |

Gdy choć jeden punkt pokazuje inne konto, **zatrzymaj się**. Wysłanie CV jednej osoby z konta drugiej to najgorszy możliwy błąd.

Dalej: rozdział [00](00-nowa-osoba.md) od punktu 1 (`create` nie nadpisuje istniejących plików), potem CV, rozmowa i preferencje.
