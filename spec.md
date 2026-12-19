# Kolejkomat: terminy leczenia NFZ na Androida

> Robocza nazwa: **Kolejkomat** (do zmiany przed publikacją).
> Specyfikacja dla Claude Code. Aplikacja darmowa, bez reklam, bez kont, projekt portfolio.

---

## 1. Cel i założenia

Prosta, czytelna aplikacja na Androida do sprawdzania, **jak długo czeka się na świadczenie finansowane przez NFZ** (wizyta u specjalisty, badanie, zabieg) i **gdzie jest najszybciej**.

Ma wygrać z istniejącymi aplikacjami ("Terminy NFZ" od KawichiDev, "Termin na NFZ: kolejki" od A_S Studio) trzema rzeczami:

1. **Wyszukiwanie zwykłymi słowami.** Użytkownik wpisuje „rezonans kolana”, „USG brzucha”, „kardiolog”, „okulista dla dziecka”, a nie urzędową nazwę świadczenia. To jest główna skarga w recenzjach konkurencji.
2. **Czytelność i estetyka.** Jedna duża liczba („ok. 11 dni”) zamiast tabeli. Spokojny, nowoczesny wygląd, duże cele dotyku, dobra obsługa przez osoby starsze.
3. **Obserwowanie i powiadomienia.** Zapisujesz wyszukiwanie, a aplikacja daje znać, gdy gdzieś w okolicy czas oczekiwania wyraźnie spadnie.

Zasady nadrzędne:
- **Zero reklam, zero kont, zero analityki.** Wszystko (ulubione, obserwowane, ustawienia) zapisane lokalnie na telefonie.
- **Dane wyłącznie z publicznego API NFZ.** Aplikacja nie jest poradą medyczną i nie umawia wizyt, tylko pokazuje dane i ułatwia telefon do rejestracji.
- **Język interfejsu:** polski.

---

## 2. Stos technologiczny

- **Angular** (najnowsza stabilna wersja, standalone components, Signals, zoneless, nowy control flow `@if/@for`).
- **Ionic Framework** (komponenty mobilne, nawigacja, gesty) + **Capacitor** (build na Androida).
- **Zapytania HTTP:** `CapacitorHttp` (natywny HTTP), żeby uniknąć problemów z CORS i ochroną anty-botową (Incapsula) po stronie API NFZ. W trybie przeglądarki (`ionic serve`) można użyć proxy deweloperskiego.
- **Pamięć lokalna:** `@capacitor/preferences` dla ustawień, a dla większych danych (ulubione, obserwowane, cache słownika świadczeń) SQLite (`@capacitor-community/sqlite`) albo IndexedDB. Wybierz jedno i trzymaj się go.
- **Mapa:** Leaflet + kafelki OpenStreetMap (bez klucza API, z wymaganą atrybucją).
- **Geolokalizacja:** `@capacitor/geolocation` (opcjonalna, aplikacja działa też bez niej).
- **Powiadomienia:** `@capacitor/local-notifications`.
- **Praca w tle:** `@capacitor/background-runner` do okresowego sprawdzania obserwowanych wyszukiwań (raz dziennie).
- **Telefon / mapy zewnętrzne:** zwykłe linki `tel:` oraz `geo:` / Google Maps intent.
- **Testy:** unit testy serwisów (Vitest lub Jest), Cypress do E2E w przeglądarce, plus GitHub Actions (lint, testy, build APK/AAB jako artefakt).
- **Widżet na ekranie głównym (etap 2):** natywny Kotlin (Jetpack Glance), czytający dane zapisane przez aplikację. Opisany w sekcji 9.

`minSdk` 26, `targetSdk` zgodny z aktualnym wymogiem Google Play.

---

## 3. Źródło danych: API „Terminy Leczenia” NFZ

**Aktualna wersja: 1.4.x.** Wersja 1.3 (`api.nfz.gov.pl/app-itl-api`) jest oznaczona przez NFZ jako przestarzała, więc **nie używaj jej**.

- Base URL: `https://apinfz.nfz.gov.pl/app-itl-api-pcus/`
- Dokumentacja (Swagger): `https://apinfz.nfz.gov.pl/app-itl-api-pcus/index.html`
- Swagger JSON: `https://apinfz.nfz.gov.pl/app-itl-api-pcus/swagger/v1.4/swagger.json`
- Zawsze dodawaj `format=json&api-version=1.4`.

### 3.1 Najważniejsza zmiana względem v1.3

Zamiast konkretnej daty „pierwszego wolnego terminu” API zwraca teraz **PCUS, czyli prognozowany czas udzielenia świadczenia**, jako tekst, np. `"11 dni"`, razem z datą prognozy:

```json
"dates": {
  "applicable": true,
  "pcus": "11 dni",
  "date-situation-as-at": "2026-12-10"
}
```

W interfejsie pokazuj to uczciwie jako **„ok. 11 dni (prognoza NFZ z 10.12)”**, a nie jako termin wizyty. Parser PCUS musi obsłużyć różne formaty tekstu (dni, tygodnie, miesiące, brak danych, `applicable: false`) i zamienić je na liczbę dni do sortowania. Nieznany format nie może wywracać aplikacji: pokaż wtedy surowy tekst.

### 3.2 Endpointy

| Endpoint | Do czego |
|---|---|
| `GET /queues` | lista kolejek (główne wyszukiwanie), max `limit=25`, stronicowanie `page` |
| `GET /queues/{id}` | szczegóły jednej kolejki |
| `GET /many-places/{id}` | inne miejsca tego samego świadczeniodawcy dla tego świadczenia |
| `GET /dictionaries/benefits?name=` | słownik nazw świadczeń (do podpowiedzi) |
| `GET /dictionaries/localities?name=` | słownik miejscowości |
| `GET /dictionaries/counties` | powiaty |
| `GET /version` | wersja API (do diagnostyki) |

### 3.3 Parametry `/queues`

- `case`: `1` przypadek stabilny (domyślny), `2` pilny
- `province`: kod województwa `01`–`16` (01 dolnośląskie … 16 zachodniopomorskie, pełna lista w Swaggerze)
- `benefit`: nazwa świadczenia (max 250 znaków, dopasowanie częściowe)
- `locality`, `county`, `provider`, `place`, `street`: filtry tekstowe
- `benefitForChildren_0_3`, `_4_9`, `_10_15`, `_16_18`: miejsca przyjmujące dzieci w danym wieku
- `anesthesia`: tylko gastroskopia/kolonoskopia ze znieczuleniem
- `page`, `limit` (max 25), `format`, `api-version`

### 3.4 Pola kolejki, z których korzystamy (`data[].attributes`)

- Świadczenie i miejsce: `benefit`, `provider`, `place`, `address`, `locality`, `county`
- Kontakt: `registration-phone`, `information-phone`, `phone`, `additional-phone`, `website` (wybieraj pierwszy niepusty numer w tej kolejności)
- Czas: `dates.pcus`, `dates.date-situation-as-at`, `dates.applicable`
- Statystyki: `statistics.provider-data.awaiting` (osoby w kolejce), `removed` (osoby przyjęte w miesiącu), `average-period` (średni czas oczekiwania w dniach), `update` (miesiąc danych)
- Lokalizacja: `latitude`, `longitude` (**bywają `null`**, patrz 3.5)
- Udogodnienia (`Y`/`N`/pusty): `toilet`, `ramp`, `car-park`, `elevator`, `ac`, `automatic-door`, `wheelchairs`, `corridors`, `type-building` (1 parterowy, 2 wielokondygnacyjny), `public-transport-lines` (tekst)
- Dzieci: `benefits-for-children`, `age-range`
- `many-places`: `Y`, gdy świadczeniodawca ma więcej miejsc (wtedy pokaż link do `/many-places/{id}`)

### 3.5 Braki i ograniczenia danych

- **Brak współrzędnych:** gdy `latitude`/`longitude` są `null`, użyj natywnego Android Geocodera po adresie (`address` + `locality`), wynik zapisz w cache na stałe. Jeśli i to zawiedzie, placówka nie pojawia się na mapie, ale jest na liście.
- **Puste pola udogodnień** traktuj jako „brak informacji”, a nie jako „nie”.
- **Dane są publikowane okresowo** (prognoza ma datę). Cache odpowiedzi `/queues` na 12 godzin, słownik świadczeń na 7 dni.
- **Uprzejmość wobec API:** debounce podpowiedzi 300 ms, maksymalnie 2 równoległe zapytania, ponawianie z wykładniczym opóźnieniem przy błędach 429/5xx, nagłówek `User-Agent` z nazwą aplikacji.
- Wyszukiwanie w promieniu wymaga pobrania kilku stron, ewentualnie z kilku województw (patrz 5.3). Ogranicz to rozsądnie (np. max 8 stron na wyszukiwanie) i pokazuj postęp.

---

## 4. Funkcja specjalna nr 1: wyszukiwanie zwykłymi słowami

To jest serce aplikacji i jej główna przewaga.

### 4.1 Mechanizm

1. Przy pierwszym uruchomieniu (i potem co 7 dni) pobierz **pełny słownik świadczeń** z `/dictionaries/benefits` (stronicowanie do końca) i zapisz lokalnie.
2. Dołącz do aplikacji **ręcznie przygotowany plik synonimów** `assets/synonyms.json`, który mapuje potoczne frazy na nazwy świadczeń NFZ. Przykład struktury:

```json
[
  {
    "label": "Rezonans magnetyczny (MRI)",
    "phrases": ["rezonans", "mri", "rm", "rezonans kolana", "rezonans głowy", "rezonans kręgosłupa"],
    "benefits": ["REZONANS MAGNETYCZNY"],
    "category": "badanie",
    "icon": "scan"
  },
  {
    "label": "Kardiolog",
    "phrases": ["kardiolog", "serce", "lekarz od serca", "poradnia kardiologiczna"],
    "benefits": ["PORADNIA KARDIOLOGICZNA"],
    "kidsBenefits": ["PORADNIA KARDIOLOGICZNA DLA DZIECI"],
    "category": "specjalista",
    "icon": "heart"
  }
]
```

3. Wyszukiwarka łączy dwa źródła:
   - **synonimy** (dopasowanie po frazach, ignorując wielkość liter, polskie znaki, odmianę: „kardiologa” ma znaleźć „kardiolog”; wystarczy prosty stemming/obcinanie końcówek plus dopasowanie przedrostkowe),
   - **wyszukiwanie rozmyte** w pełnym słowniku NFZ (np. Fuse.js), dla wszystkiego, czego nie ma w synonimach.
4. Podpowiedzi pokazują najpierw przyjazną nazwę („Rezonans magnetyczny”), a pod nią drobnym tekstem urzędową nazwę NFZ, żeby użytkownik się jej uczył.
5. Jedna przyjazna pozycja może odpowiadać **kilku świadczeniom NFZ**. Aplikacja wtedy odpytuje je wszystkie i łączy wyniki.
6. Przełącznik **„Dla dziecka”** (z wyborem wieku) automatycznie podmienia świadczenia na dziecięce (`kidsBenefits`) i ustawia parametr `benefitForChildren_*`.

### 4.2 Zakres pliku synonimów na start

Przygotuj ok. **100–150 pozycji** pokrywających najczęstsze potrzeby: wszystkie popularne poradnie specjalistyczne (kardiolog, endokrynolog, neurolog, okulista, laryngolog, dermatolog, ortopeda, urolog, ginekolog, gastrolog, reumatolog, alergolog, pulmonolog, psychiatra, psycholog, onkolog, chirurg, nefrolog, diabetolog, geriatra, rehabilitacja itd.), badania obrazowe (rezonans, tomografia, USG z podziałem na najczęstsze, RTG, mammografia, densytometria), endoskopię (gastroskopia, kolonoskopia), zabiegi z długimi kolejkami (zaćma, endoprotezoplastyka biodra i kolana, operacja żylaków), rehabilitację, sanatoria (jeśli są w API), stomatologię i ortodoncję.

**Ważne:** nazwy w `benefits` muszą dokładnie odpowiadać nazwom ze słownika NFZ. Napisz skrypt Node (`scripts/validate-synonyms.mjs`), który pobiera słownik z API i zgłasza pozycje synonimów bez dopasowania. Uruchamiaj go w CI.

---

## 5. Ekrany i funkcje

Nawigacja dolnym paskiem z 3 zakładkami: **Szukaj**, **Obserwowane**, **Ulubione**. Ustawienia dostępne z ikony w nagłówku.

### 5.1 Onboarding (tylko przy pierwszym uruchomieniu, max 3 ekrany, można pominąć)

1. Co robi aplikacja („Sprawdź, gdzie najszybciej dostaniesz się do specjalisty na NFZ”).
2. Skąd są dane (publiczne prognozy NFZ, to nie jest rezerwacja wizyty).
3. Twoja okolica: przycisk „Użyj mojej lokalizacji” albo wybór miejscowości ręcznie (zapisywane jako domyślna lokalizacja).

### 5.2 Szukaj (ekran główny)

- Duże pole wyszukiwania na górze: „Czego szukasz? np. kardiolog, rezonans, USG”.
- Pod nim, gdy pole jest puste:
  - **Kafelki popularnych** (8–12 ikon: Kardiolog, Okulista, Ortopeda, Neurolog, Endokrynolog, Rezonans, Tomografia, USG…),
  - **Ostatnie wyszukiwania** (do 5, z możliwością usunięcia).
- Pod polem: chip z lokalizacją („Warszawa · 25 km”), po dotknięciu wybór miejscowości i promienia (10 / 25 / 50 / 100 km / całe województwo / cała Polska).
- Przełączniki-chipy: **Pilne** (case=2, z krótkim wyjaśnieniem, że wymaga oznaczenia pilności na skierowaniu), **Dla dziecka** (+ wiek).

### 5.3 Wyniki

- Nagłówek: przyjazna nazwa świadczenia + liczba miejsc + lokalizacja.
- Przełącznik widoku **Lista / Mapa**.
- Sortowanie: **Najszybciej** (domyślnie) / **Najbliżej** / **Najmniej oczekujących**.
- Filtry w dolnym arkuszu (bottom sheet): maksymalny czas oczekiwania (suwak), udogodnienia (winda, podjazd, parking, toaleta dla niepełnosprawnych), tylko z numerem telefonu.
- **Karta wyniku** (główny element wizualny):
  - po lewej **duża liczba z jednostką**: „11 dni” z kolorowym paskiem (zielony < 30 dni, żółty 30–90, pomarańczowy 90–180, czerwony > 180); kolor zawsze z tekstem, nigdy jako jedyny nośnik informacji,
  - nazwa placówki (czytelnie skrócona: zamiana „SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ” na „sp. z o.o.”, zamiana WERSALIKÓW na zwykłą pisownię),
  - adres + odległość („Modlińska 58, Warszawa · 6,2 km”),
  - małe ikonki udogodnień,
  - przyciski: **Zadzwoń** (główny) i **Trasa**.
- Wyszukiwanie w promieniu: wylicz województwa, które przecina okrąg wokół wybranej lokalizacji (proste bounding boxy województw w `assets/provinces.json`), odpytaj je, odrzuć wyniki poza promieniem. Gdy wyniki nie mają współrzędnych, a geokodowanie jeszcze trwa, pokaż je na końcu listy z adnotacją „odległość nieznana”.
- Stany: ładowanie (skeleton karty, nie spinner), brak wyników (podpowiedź: zwiększ promień / sprawdź podobne świadczenia), brak internetu (pokaż dane z cache z datą), błąd API (przyjazny komunikat + „Spróbuj ponownie”).
- Na dole wyników przycisk **„Obserwuj to wyszukiwanie”**.

### 5.4 Mapa

- Leaflet, pinezki w kolorze odpowiadającym czasowi oczekiwania, z liczbą dni na pinezce.
- Klastrowanie pinezek przy oddaleniu.
- Dotknięcie pinezki otwiera tę samą kartę co na liście (w dolnym arkuszu).
- Przycisk „Moja lokalizacja”.

### 5.5 Szczegóły placówki

- Duży blok: „Prognoza NFZ: ok. 11 dni”, a pod nim „stan na 10.12.2026”.
- **Statystyki w ludzkim języku:** „W kolejce czeka 230 osób. W listopadzie przyjęto 85 osób. Średni czas oczekiwania: 34 dni.”
- **Szacunek „ile to potrwa” (funkcja specjalna nr 3):** gdy są dane `awaiting` i `removed`, pokaż prostą wizualizację: pasek „kolejka” i tempo przyjęć („przyjmują ok. 85 osób miesięcznie”). Oznacz wyraźnie jako orientacyjne.
- Kontakt: wszystkie dostępne numery z etykietami (rejestracja / informacja / inny), każdy klikalny; strona www.
- Adres + mini-mapa + przycisk „Prowadź” (Google Maps intent).
- Dojazd komunikacją: tekst z `public-transport-lines`, jeśli jest.
- Udogodnienia jako czytelna lista z ikonami (Tak / Nie / Brak informacji).
- Przyjmuje dzieci: tak/nie + przedziały wieku.
- Jeśli `many-places = Y`: sekcja „Ten świadczeniodawca ma też inne miejsca” (`/many-places/{id}`).
- Akcje: gwiazdka **Ulubione**, dzwonek **„Powiadom o krótszym terminie”** (obserwowanie tej placówki, patrz 5.6), **Udostępnij** (tekst: nazwa, adres, telefon, prognoza, link do aplikacji w sklepie).
- **„Mam termin” (funkcja specjalna nr 4):** po umówieniu wizyty przez telefon użytkownik może dodać datę wizyty → aplikacja zapisuje ją lokalnie, proponuje dodanie do kalendarza (intent kalendarza) i przypomina dzień wcześniej. Pokazuje też, czy obserwowane wyszukiwanie znalazło coś szybciej (przydatne, bo z kolejki można się wypisać i zapisać gdzie indziej).

### 5.6 Obserwowane (funkcja specjalna nr 2)

- Lista zapisanych wyszukiwań (świadczenie + lokalizacja + promień + filtry).
- Przy każdym: aktualny najkrótszy czas w okolicy, zmiana od ostatniego sprawdzenia (strzałka i liczba dni), data sprawdzenia.
- **Powiadomienie**, gdy najkrótszy czas w obserwowanym wyszukiwaniu spadnie o co najmniej X% lub o Y dni (domyślnie: 20% i co najmniej 7 dni; do ustawienia), albo gdy pojawi się nowe miejsce z krótszą prognozą.
- Sprawdzanie raz dziennie w tle (background runner) + przy każdym otwarciu aplikacji.
- Maksymalnie 10 obserwowanych wyszukiwań (ochrona API i baterii).
- **Obserwowanie pojedynczej placówki:** w szczegółach placówki (5.5) i w Ulubionych (5.7) jest przełącznik „Powiadom o krótszym terminie”. Aplikacja sprawdza wtedy prognozę dla tej konkretnej kolejki (`GET /queues/{id}`) w tym samym codziennym zadaniu w tle i wysyła powiadomienie, gdy prognoza spadnie o ustawiony próg. Przykład treści: „Przychodnia X, kardiolog: teraz ok. 12 dni (było 40)”. Obserwowane placówki widać w tej zakładce w osobnej sekcji „Placówki”, nad wyszukiwaniami. Limit: 20 placówek.
- Treść powiadomienia, np.: „Kardiolog w okolicy Warszawy: teraz ok. 18 dni (było 45) · Przychodnia X”. Dotknięcie otwiera szczegóły.

### 5.7 Ulubione

- Lista zapisanych placówek ze świadczeniem i ostatnią znaną prognozą.
- Odświeżanie gestem pull-to-refresh.
- Szybkie „Zadzwoń”.

### 5.8 Ustawienia

- Domyślna lokalizacja i promień.
- Powiadomienia: włącz/wyłącz, próg spadku.
- Wygląd: jasny / ciemny / systemowy; **większy tekst** (dodatkowy przełącznik poza ustawieniem systemowym).
- Wyczyść dane podręczne.
- O aplikacji: źródło danych (NFZ, link do API), atrybucja OpenStreetMap, wersja API z `/version`, link do polityki prywatności, link do kodu na GitHubie, zastrzeżenie „to nie jest porada medyczna”.

### 5.9 Dodatkowy element edukacyjny: „Jak to działa”

Krótki, czytelny ekran (dostępny z wyników i ustawień), np.:
- czym jest prognoza NFZ i skąd się bierze,
- czym różni się przypadek pilny od stabilnego,
- że można zapisać się na kolejkę w dowolnej placówce w Polsce, a po znalezieniu szybszego terminu warto wypisać się z poprzedniej,
- do których specjalistów nie potrzeba skierowania (lista statyczna w `assets/no-referral.json`; **przed publikacją zweryfikować z aktualnymi informacjami na nfz.gov.pl**). Przy takich świadczeniach w wynikach pokazuj znaczek „bez skierowania”.

---

## 6. Wygląd i UX

- **Charakter:** spokojny, zaufany, „publiczny, ale ładny”. Nie szpitalna zieleń, nie korporacyjny niebieski. Proponowana paleta: głęboki granat lub morski jako kolor główny, ciepła biel tła, akcent koralowy dla głównych przycisków. Ostateczny dobór zrób w Material 3 (dynamic color na Androidzie 12+ jako opcja, domyślnie własna paleta).
- **Typografia:** jedna czytelna rodzina z dobrą obsługą polskich znaków (np. Inter albo Figtree), cyfry tabelaryczne w liczbach dni.
- **Hierarchia:** na karcie wyniku najważniejsza jest liczba dni, potem nazwa placówki, potem reszta. Żadnych tabel.
- **Dostępność (dla starszych użytkowników to kluczowe):**
  - cele dotyku min. 48 dp, kontrast WCAG AA,
  - pełne wsparcie systemowego skalowania czcionek (do 200%) bez rozjeżdżania układu,
  - etykiety dla TalkBack na wszystkich ikonach,
  - kolor nigdy nie jest jedynym nośnikiem informacji.
- **Tekst z API** zawsze normalizuj: WERSALIKI na zwykłą pisownię (z wyjątkami dla skrótów: NZOZ, SPZOZ, SP ZOZ, USG, RTG, MRI, sp. z o.o.), ujednolicone formaty telefonów („+48 22 880 90 80”).
- **Mikrointerakcje:** delikatne animacje przejść (Ionic), haptyka przy dodaniu do ulubionych/obserwowanych, skeletony przy ładowaniu.
- **Tryb ciemny** dopracowany, nie tylko odwrócony.
- **Puste stany** z prostą ilustracją (SVG własnej roboty, bez zewnętrznych grafik o niejasnej licencji).

---

## 7. Architektura kodu

```
src/app/
  core/
    api/            # NfzApiService (typowane DTO z Swaggera), interceptory, retry, cache
    data/           # repozytoria: QueuesRepository, BenefitsRepository, FavoritesRepository, WatchesRepository
    domain/         # modele domenowe (Queue, Place, WaitEstimate), mapery DTO → domena
    search/         # SearchEngine (synonimy + Fuse.js), normalizacja tekstu PL
    geo/            # odległości (haversine), geokodowanie z cache, województwa w promieniu
    notifications/  # logika porównań i wysyłania powiadomień
    util/           # parser PCUS, formatowanie nazw i telefonów
  features/
    onboarding/ search/ results/ map/ place-details/ watches/ favorites/ settings/ how-it-works/
  shared/           # komponenty UI: WaitBadge, PlaceCard, AmenityIcons, EmptyState
assets/
  synonyms.json provinces.json no-referral.json
scripts/
  validate-synonyms.mjs
background/
  runner.js         # zadanie background runnera (sprawdzanie obserwowanych)
```

- Stan: Signals + serwisy (bez NgRx, to zbędne przy tej skali), `resource()`/`httpResource` tam, gdzie pasuje.
- Typy DTO generowane albo ręcznie przepisane ze Swaggera v1.4; mapowanie do czystych modeli domenowych w jednym miejscu (API NFZ ma myślniki w nazwach pól i wartości `Y`/`N`).
- Każda logika bez UI (parser PCUS, normalizacja tekstu, wyszukiwarka, filtr promienia, porównanie dla powiadomień) ma unit testy.

---

## 8. Prywatność i Google Play

- Aplikacja **nie zbiera żadnych danych**: brak kont, analityki, crash-reportingu zewnętrznego, reklam. W formularzu „Bezpieczeństwo danych” w Play Console: brak zbierania i udostępniania danych. Lokalizacja używana tylko na urządzeniu do liczenia odległości i nigdy nie jest wysyłana dalej (do API idą tylko nazwa miejscowości/województwa).
- **Polityka prywatności:** prosta strona (np. GitHub Pages) z tą informacją. Wymagana przez Google Play.
- **Kategoria: Medycyna.** Wypełnić w Play Console deklarację dla aplikacji zdrowotnych. W opisie i w aplikacji jasno: dane pochodzą z NFZ, to prognozy, aplikacja nie jest poradą medyczną ani systemem rejestracji.
- Nie używać logo NFZ ani nazwy sugerującej aplikację oficjalną. W opisie: „Nieoficjalna aplikacja korzystająca z publicznych danych NFZ”.
- Uprawnienia: tylko internet, przybliżona lokalizacja (opcjonalna), powiadomienia. Bez dostępu do kontaktów, plików itp.
- Konto deweloperskie osobiste: przed publikacją produkcyjną **zamknięty test z min. 12 testerami przez 14 dni**. Zaplanować to od pierwszej działającej wersji.

---

## 9. Etapy

**Etap 1, MVP (do publikacji):**
- wyszukiwanie z synonimami i słownikiem NFZ, przełącznik „Dla dziecka”, „Pilne”
- wyniki: lista + sortowanie + filtry + promień
- szczegóły placówki ze statystykami, telefonem, trasą
- ulubione, ostatnie wyszukiwania
- ustawienia, onboarding, „Jak to działa”
- tryb jasny/ciemny, dostępność
- cache i obsługa offline (ostatnie wyniki)

**Etap 2:**
- mapa z pinezkami i klastrowaniem
- obserwowane wyszukiwania i obserwowane placówki + powiadomienia w tle
- „Mam termin” z przypomnieniem
- **widżet na ekranie głównym** (Kotlin + Jetpack Glance): pokazuje najkrótszy czas dla 1 wybranego obserwowanego wyszukiwania; dane zapisuje aplikacja we wspólnych SharedPreferences, widżet tylko je czyta i otwiera aplikację po dotknięciu

**Etap 3 (opcjonalnie):**
- porównanie z sąsiednimi województwami („W łódzkim kardiolog dostępny o 30 dni szybciej, 120 km”)
- historia prognoz dla obserwowanych placówek (zapisywana lokalnie przy każdym sprawdzeniu) i prosty wykres trendu
- wersja przeglądarkowa (PWA) z tego samego kodu

---

## 10. Kryteria akceptacji (wybrane)

- Wpisanie „rezonans kolana” lub „mri” pokazuje „Rezonans magnetyczny” jako pierwszą podpowiedź.
- Wpisanie „kardiologa” (odmiana) znajduje „Kardiolog”.
- Wpisanie frazy spoza synonimów, która jest w słowniku NFZ, nadal ją znajduje (wyszukiwanie rozmyte).
- Wyniki domyślnie posortowane rosnąco po liczbie dni z PCUS; pozycje z nieczytelnym PCUS na końcu.
- Wynik bez współrzędnych jest geokodowany albo widoczny na liście z adnotacją „odległość nieznana”; aplikacja się nie wywraca.
- Bez internetu ostatnie wyniki są widoczne z datą i komunikatem „dane z pamięci”.
- Przy systemowej czcionce 200% żaden tekst na karcie wyniku nie jest ucięty bez możliwości odczytu.
- Dodanie obserwowanego wyszukiwania i ręczna zmiana zapisanej wartości w trybie debug (symulacja spadku) wywołuje powiadomienie.
- `scripts/validate-synonyms.mjs` przechodzi w CI bez błędów.
- Lighthouse / testy dostępności Androida (Accessibility Scanner) bez krytycznych uwag na głównych ekranach.

---

## 11. Repozytorium i portfolio

- Publiczne repo na GitHubie z README po angielsku: zrzuty ekranu (jasny i ciemny), GIF z wyszukiwaniem, lista funkcji, architektura (krótki diagram), link do Google Play, informacja o źródle danych.
- GitHub Actions: lint, unit testy, Cypress (przeglądarka), build podpisanego AAB jako artefakt (klucz w sekretach).
- Konwencja commitów (Conventional Commits) i CHANGELOG.

---

## 12. Uwagi z weryfikacji API (2026-12-19)

Spec zweryfikowano z produkcyjnym API v1.4.3 (`/version`: `1.4.3`, `deprecated: false`). Rozbieżności i decyzje:

- **Słownik świadczeń wymaga `name` (min. 3 znaki).** Nie da się pobrać „pełnego słownika” jednym stronicowanym zapytaniem. Aplikacja pobiera go po zestawie fragmentów (`DICTIONARY_SEEDS` w `benefits.repository.ts`, ok. 600 nazw) co 7 dni, a do paczki dołączona jest migawka `assets/benefits-snapshot.json`, więc wyszukiwanie rozmyte działa od pierwszego uruchomienia, także offline.
- **Nazwy świadczeń różnią się od przykładów w sekcji 4.1.** W v1.4 **nie ma** `PORADNIA KARDIOLOGICZNA` (ani wersji dla dzieci). Wiele poradni AOS występuje jako `ŚWIADCZENIA Z ZAKRESU …` (okulistyki, neurologii, endokrynologii, ortopedii i traumatologii narządu ruchu, otolaryngologii, urologii, gastroenterologii, nefrologii, diabetologii, onkologii, gruźlicy i chorób płuc). „Kardiolog” prowadzi więc do `ODDZIAŁ KARDIOLOGICZNY` (pozycja nazwana „Kardiologia (oddział)”), a rehabilitacja kardiologiczna ma osobną pozycję.
- **Brak badań USG, RTG, EKG, mammografii, densytometrii i sanatoriów** w słowniku v1.4. Nie dodano ich do `synonyms.json` (walidacja w CI by nie przeszła). Gdy użytkownik wpisze takie słowo, aplikacja wyjaśnia, że NFZ tych kolejek nie publikuje, i podpowiada poradnie (np. „Profilaktyka chorób piersi”, „Bioderka niemowląt”, „Osteoporoza”, „Balneoterapia”). Placeholder pola wyszukiwania zmieniono na „np. okulista, rezonans, ortopeda”.
- **Synonimy:** 144 pozycje, 249 różnych nazw NFZ, `scripts/validate-synonyms.mjs` sprawdza każdą nazwę dokładnym zapytaniem do API (także co tydzień w CI). Warianty `kidsBenefits` są uzupełniane automatycznie tylko wtedy, gdy w słowniku istnieje nazwa `… DLA DZIECI`.
- **`/queues` dopasowuje `benefit` częściowo** (np. „OKULISTYKI” zwraca też inne świadczenia) — wyniki są filtrowane do dokładnych nazw.
- **Współrzędne:** w próbce dla Warszawy ok. 90% kolejek miało `latitude/longitude = null`, więc geokodowanie jest kluczowe. Na Androidzie działa natywny `android.location.Geocoder` (lokalny plugin `NativeGeocoderPlugin`), w przeglądarce OpenStreetMap Nominatim (1 zapytanie/s). Geokodowanie idzie dwufazowo: najpierw miejscowości (szybko, przybliżenie oznaczone „(ok.)”), potem dokładne adresy placówek mogących leżeć w promieniu. Wynik zapisywany jest na stałe.
- **Brak nagłówków CORS** (oraz Incapsula) — w `ng serve` działa proxy `/nfz-api`, na Androidzie `CapacitorHttp`. Wersja PWA (etap 3) będzie potrzebowała własnego proxy.
- **Zapytanie bez `province`** działa i zwraca kolejki z całej Polski (opcja „cała Polska”).
- **Parametr `benefitForChildren_*`** przyjmuje `true`.
- **Pole `age-range`** ma format `"---,---,---,16-18"` (cztery przedziały, `---` = nie przyjmuje).
- **`/queues/{id}`** zwraca `data` jako obiekt (nie tablicę); `/many-places/{id}` zwraca listę w `data.attributes.places`.

Decyzje implementacyjne:

- **Prywatność lokalizacji:** pozycja GPS nie jest geokodowana wstecz (to wysłałoby ją na zewnątrz). Pokazujemy „Moja lokalizacja”, a województwo ustalamy lokalnie z `assets/provinces.json`.
- **Pamięć lokalna:** wybrano IndexedDB (`idb-keyval`) dla większych danych, `@capacitor/preferences` dla ustawień.
- **Background Runner** działa w osobnym kontekście JS bez IndexedDB: aplikacja przekazuje mu kompaktową kopię obserwowanych (`CapacitorKV`), a po starcie odczytuje jego migawki, żeby nie dublować powiadomień.
- **Widżet** (Kotlin + Jetpack Glance) korzysta z wbudowanej obsługi Kotlina w AGP 9; dane zapisuje `WidgetBridgePlugin` we wspólnych SharedPreferences.
- **Do zrobienia przed publikacją:** weryfikacja `assets/no-referral.json` z nfz.gov.pl, test czcionki 200% i Accessibility Scanner na urządzeniu, zamknięty test w Play Console (12 testerów × 14 dni).
