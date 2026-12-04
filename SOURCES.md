# Źródła, pokrycie i faktyczna weryfikacja

## Zaimplementowane adaptery

| Provider        | Publiczny endpoint                                             | Stan dowodu                                                              |
| --------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Greenhouse      | `/v1/boards/{board}/jobs?content=true`, szczegóły `/jobs/{id}` | LIVE Scandit + fixtures; zapis i deduplikacja w izolowanym repo lokalnym |
| Lever           | `/v0/postings/{board}?mode=json&skip=…&limit=100`              | Fixture schema/paginacja; LIVE konkretnego konta UNVERIFIED              |
| Ashby           | `/posting-api/job-board/{board}?includeCompensation=true`      | Fixtures; LIVE UNVERIFIED                                                |
| SmartRecruiters | `/v1/companies/{company}/postings`, szczegóły posting          | Fixtures; LIVE UNVERIFIED                                                |
| Brave Search    | `/res/v1/web/search`                                           | Recorded fixture, rotacja zapytań i budżet; klucz LIVE UNVERIFIED        |
| Swiss transport | `/v1/connections`                                              | Fixture i integracja; rzeczywista trasa / zgodność zmian UNVERIFIED      |

Oficjalne materiały: [Greenhouse](https://docs.greenhouse.io/job-board.html), [Lever](https://github.com/lever/postings-api), [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api), [SmartRecruiters](https://developers.smartrecruiters.com/docs/posting-api), [Brave](https://api-dashboard.search.brave.com/app/documentation/web-search). Planer: [transport.opendata.ch](https://www.transport.opendata.ch/docs.html), publiczna usługa opendata, nie gwarantowany oficjalny SLA SBB.

Dowód LIVE z datą, liczbą ofert, rzeczywistymi tytułami/URL i wynikiem zapisu jest w [docs/live-source-verification.json](docs/live-source-verification.json). Powtórzenie: `npm run test:live` w lokalnym DEMO. Próba pobiera bezpłatne publiczne dane, zapisuje w odizolowanym workspace lokalnym, sprawdza deduplikację i usuwa jego wiersze. Nie dodaje prawdziwych ofert do fikcyjnego dashboardu. Nie potwierdza produkcyjnego Supabase. Zweryfikowany endpoint nie oznacza, że ma oferty odpowiadające kandydatce.

## Watchlista

Seed zawiera 40 pracodawców: Migros, Coop, Lidl Schweiz, Aldi Suisse, Denner, Volg, OTTO’S, Digitec Galaxus, Lindt & Sprüngli, Confiserie Sprüngli, Swiss Post, Flughafen Zürich, Scandit, Sonova, Tecan, Mettler Toledo, Siemens Schweiz, ABB, Sika, Georg Fischer, Barry Callebaut, Givaudan, Bühler, Kühne + Nagel, DHL Schweiz, Zalando, ZFV, SV Group, ISS Schweiz, Randstad, Adecco, Manpower, Gi Group, Flexsis, Workmanagement, Universal-Job, Tamedia, Ringier, Orell Füssli i V-ZUG.

To **kandydaci do monitoringu**, nie 40 działających integracji. Adresy główne/kariery wymagają kontroli aktualności. Wyłącznie board `scandit` ma dowód LIVE; pozostałych identyfikatorów nie wymyślono. Wszystkie źródła są domyślnie wyłączone. Scandit można włączyć po kontroli panelu. Lever EU jest uwzględniony w ochronie sieci, ale adapter listowania obecnie używa standardowego endpointu US; obsługa regionalnego boardu wymaga jawnego rozszerzenia.

jobs.ch, JobScout24, Indeed Switzerland i Job-Room mają rekordy UNSUPPORTED: brak zatwierdzonego konektora i brak bieżącej weryfikacji uprawnienia do automatycznego pobrania. To nie twierdzenie, że dostawca nie oferuje żadnej umowy/API. Alternatywa: dozwolone odkrywanie przez Brave, ręczny URL albo oficjalna integracja partnerska po uzyskaniu warunków. Nie obchodzimy CAPTCHA, dostępu, bot defenses ani ograniczeń portali.

## Odkrywanie i backfill

Zapytania niemieckie i angielskie rotują przez kategorie i 16 lokalizacji, maks. 60 dziennie. Niedzielny/on-demand backfill zastępuje pierwsze cztery zapytania wyszukiwaniem publicznych tablic ATS. Wyniki Brave zapisują się jako niezweryfikowane kandydatury w „Odkryte strony”; znany hostname/path daje jedynie sugestię provider/board. Admin przegląda wynik, przygotowuje i wykonuje probe publicznego API, a następnie świadomie włącza monitoring. Nie aktywujemy nowego źródła automatycznie.

Freshness Brave to parametr wyszukiwarki, nie data publikacji. Wynik bez pełnej dozwolonej treści nie staje się pewną rekomendacją. Full-text strony wymaga PERMITTED_FETCH_HOSTS, potwierdzenia warunków/uprawnień oraz dostępnego robots.txt i JSON-LD JobPosting. Parser robots jest celowo ograniczony: nie jest pełnym silnikiem RFC/wildcards i może konserwatywnie odmówić pobrania. Sama zgodność robots nie zastępuje zgody/warunków. Dane portalowe nie są scrapowane przez uniwersalny crawler.

## Historia i jakość

Dedup: source ID, canonical URL oraz ostrożne exact employer/title/location/content match. Zmieniony hash tworzy revision. Brak informacji to null/UNKNOWN; Greenhouse updated_at nie jest publication. Wiarygodna publikacja pochodzi ze szczegółów `first_published`, Ashby publishedAt, Smart releasedDate lub JobPosting datePosted.

Linki mają weryfikację HEAD, timeout i SSRF. Tylko 404/410 oznacza EXPIRED. Brak w finalnym feedzie daje UNKNOWN i osobne recheck; awaria nie usuwa historii. HEAD może być blokowany przez prawidłowy serwis: wtedy wynik jest UNVERIFIED. Ponowny run sprawdza niezmienione oferty po 24 h. Nie ma samodzielnego ciągłego recheck bez triggera.

UI pokazuje source health, liczbę znalezisk/duplikatów, aktywne linki i feedback. Feedback obniża ranking konkretnej oferty przy ponownej kontroli; globalne wagi/wykluczenia zmienia admin świadomie. Brak automatycznego fine-tuningu. Benchmark fixtures weryfikuje filtry; nie ma zmierzonego real-world recall/precision względem niezależnego zbioru wszystkich szwajcarskich ofert.
