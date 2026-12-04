# Budżety i koszty

Domyślnie płatne operacje i autoCV są wyłączone. Publiczne ATS nie wymagają klucza w tych adapterach; DEMO nie wykonuje płatnych wywołań. Podłączono istniejący Supabase i utworzono projekt Vercel Hobby; nie aktywowano płatnych subskrypcji.

Aktualnie OPENAI_KEY_MODE=isolated: publiczny projekt ma potwierdzone sharing ON, a prywatny CV sharing OFF. Właściciel potwierdził enrollment. Jeden zatwierdzony test syntetyczny mini zakończył się poprawnie: 17 input + 5 output, szacunek $0.00003525 przy limicie $0.02. Usage Dashboard potwierdził oba składniki testu w Data sharing incentive tier (17 input + 5 output), więc jego rozliczenie jest bezpłatne. Publiczna analiza jest odblokowana; paidEnabled=false, autoCV=false i dailyEnabled=false. Nie gwarantuje to bezpłatnego rozliczenia wszystkich przyszłych wywołań. Drugi, osobno zatwierdzony test publicznej oferty (limit $0.05) zużył 2134 tokeny, szacunek $0.00518175. Wynik odrzucono przez kontrolę cytatów; zużycie zapisano, providerBilledCost pozostaje null. Nie wykonano kolejnego wywołania AI. Klucz Brave zapisano, ale nie wykonano płatnego testu.

## Lokalna kontrola

| Operacja                        | Startowy limit                                             |
| ------------------------------- | ---------------------------------------------------------- |
| Mini — grupa B                  | 2 000 000 tokenów/dzień UTC; zgłoszony allowance 2 500 000 |
| GPT-5.4 — grupa A               | 200 000 tokenów/dzień UTC; zgłoszony allowance 250 000     |
| Nowe oceny pierwszego przejścia | 50/dzień                                                   |
| Szkice CV                       | 5/dzień, łącznie manualne/automatyczne                     |
| Brave                           | 60 zapytań/dzień i $7/miesiąc                              |
| Publiczne AI                    | $10/miesiąc kosztu szacowanego, łącznie A+B                |
| Prywatne AI                     | $3/miesiąc; także 100 000 tokenów/dzień                    |

Allowance jest konfigurowalną informacją zgłoszoną przez użytkownika, **UNVERIFIED** dla jego konta. Budżety A/B zostawiają bufor i agregują użycie modeli w obrębie grupy; reset o 00:00 UTC. Ten ledger obejmuje bazę tej aplikacji. Nie zna innych aplikacji/projektów organizacji. Trzy ręczne potwierdzenia sharing/enrollment/test są wymagane do traktowania publicznych wywołań jako spodziewanego incentive. Brak potwierdzenia nie uruchamia automatycznie płatnego nadmiaru.

W obu publicznych grupach rezerwujemy konserwatywnie koszt według zwykłej ceny, również przy oczekiwanym incentive. Miesięczny limit może zatem zatrzymać bezpłatne wywołania wcześniej; jest to celowy bezpieczny start. Nie mamy automatycznej synchronizacji rzeczywistego billed cost z OpenAI.

Przed wywołaniem atomowy SQL reserve obejmuje tokeny i worst-case koszt. Estymator liczy bajty UTF-8 promptu/payloadu + max output + bufor; nie jest oficjalnym tokenizerem. Po odpowiedzi zapisujemy input/output/reasoning/total, model, klasę projektu, Response ID i szacunek. Reasoning zawiera się w output, bez podwójnego liczenia. Schema failure po odpowiedzi nadal zapisuje usage. Ambiguous timeout zachowuje rezerwację — ręcznie sprawdź dashboard przed ponowieniem. API SDK maxRetries=0. Błąd wywołania AI, rozliczenia, schematu albo walidacji wygenerowanych faktów kończy zadanie bez automatycznego ponowienia. Błędy infrastruktury przed generacją mogą mieć maksymalnie 3 próby. Po błędzie AI sprawdź zużycie i przyczynę przed świadomym ponowieniem.

## Estymacja, nie obietnica rachunku

Cennik zapisany w kodzie na dzień implementacji, USD / milion input oraz output: mini $0.75 / $4.50; GPT-5.4 $2.50 / $15; Luna $0.20 / $1.20. [Mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4), [Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna). Zweryfikuj przed płatnym uruchomieniem; inne modele wymagają jawnego uzupełnienia ceny.

Przykład mini: 4 000 input + 1 000 output ≈ $0.0075; 50/dzień × 30 ≈ $11.25 bez incentive. Przykład review: 4 000 + 1 000 ≈ $0.025; 10/dzień × 30 ≈ $7.50. Prywatny szkic 8 000 + 2 000 ≈ $0.004, pięć/dzień × 30 ≈ $0.60. To ilustracje tokenów, nie zmierzone koszty realnych CV.

Brave ma konfigurowany punkt startowy $0.005/zapytanie; nie uznajemy go za potwierdzony aktualny plan konta. 60/dzień × 30 oznaczałoby $9, więc $7 limit przerwie pracę wcześniej. Wypełnij cenę z własnego planu. Free hosting/DB mają własne limity, pauzy, egress i ograniczenia harmonogramu. GitHub Actions w prywatnym repo również zależy od planu.

Cel $10–20/miesiąc wymaga ustawienia faktycznych limitów, rotacji zapytań i potwierdzonego incentive. Domyślne trzy hard budgets sumują się do $20 szacowanych API; hosting/SMTP/egress są poza nimi. Aplikacja może blokować drogą rezerwację mimo taniego rzeczywistego wywołania. Nie gwarantuje zerowych ani maksymalnych rachunków dostawcy.

Sprawdź provider-side limity i alerty Brave/OpenAI, saldo i aktualne zasady incentive. [OpenAI Usage Dashboard](https://platform.openai.com/usage) jest źródłem potwierdzenia bezpłatnego zużycia i rozliczeń. Pole providerBilledCost pozostaje null do zewnętrznej weryfikacji; test 22 tokenów ma potwierdzone 0 USD. Pozostałe niepotwierdzone rekordy UI oznacza NIEZWERYFIKOWANE.
