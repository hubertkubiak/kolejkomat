<div align="center">

<img src="public/favicon.svg" width="88" height="88" alt="Logo Kolejkomatu" />

# Kolejkomat

**Gdzie najszybciej dostanę się do specjalisty na NFZ?**
Spokojna, czytelna aplikacja na Androida z terminami leczenia NFZ.
Wpisz zwykłymi słowami, czego potrzebujesz – zobaczysz jedną dużą liczbę i przycisk „Zadzwoń”.

[![CI](https://github.com/hubertkubiak/kolejkomat/actions/workflows/ci.yml/badge.svg)](https://github.com/hubertkubiak/kolejkomat/actions/workflows/ci.yml)
![Angular 22](https://img.shields.io/badge/Angular-22-dd0031?logo=angular)
![Ionic 9](https://img.shields.io/badge/Ionic-9-3880ff?logo=ionic)
![Capacitor 9](https://img.shields.io/badge/Capacitor-9-119eff?logo=capacitor)
![Android 8+](https://img.shields.io/badge/Android-8.0%2B-3ddc84?logo=android)
![Licencja: MIT](https://img.shields.io/badge/licencja-MIT-blue)

**Za darmo · bez reklam · bez kont · bez analityki** · [Strona projektu i pobieranie](https://hubertkubiak.github.io/kolejkomat/) · Google Play: _wkrótce (testy zamknięte)_

</div>

> [!NOTE]
> Kolejkomat to **nieoficjalna** aplikacja korzystająca z publicznego API NFZ „Terminy leczenia”. Pokazuje
> **prognozy** publikowane przez NFZ, nie umawia wizyt i nie jest poradą medyczną.

---

## Zrzuty ekranu

| Wyszukiwanie | Podpowiedzi | Wyniki | Mapa | Szczegóły placówki |
|:-:|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/light-1-search.png" width="170" alt="Ekran wyszukiwania z popularnymi kafelkami" /> | <img src="docs/screenshots/light-2-suggestions.png" width="170" alt="Podpowiedzi dla „rezonans kol”" /> | <img src="docs/screenshots/light-3-results.png" width="170" alt="Lista wyników z dużą liczbą dni" /> | <img src="docs/screenshots/light-4-map.png" width="170" alt="Mapa z kolorowymi pinezkami i grupowaniem" /> | <img src="docs/screenshots/light-5-details.png" width="170" alt="Szczegóły placówki z prognozą NFZ" /> |
| <img src="docs/screenshots/dark-1-search.png" width="170" alt="Ekran wyszukiwania, motyw ciemny" /> | <img src="docs/screenshots/dark-2-suggestions.png" width="170" alt="Podpowiedzi, motyw ciemny" /> | <img src="docs/screenshots/dark-3-results.png" width="170" alt="Wyniki, motyw ciemny" /> | <img src="docs/screenshots/dark-4-map.png" width="170" alt="Mapa, motyw ciemny" /> | <img src="docs/screenshots/dark-5-details.png" width="170" alt="Szczegóły placówki, motyw ciemny" /> |

<sub>Zrzuty powstają z prawdziwego API NFZ za pomocą `cypress/screens/screens.cy.ts` (412 × 915, motyw jasny i ciemny).</sub>

---

## Po co kolejna aplikacja z terminami NFZ?

Istniejące aplikacje każą wpisywać urzędowe nazwy świadczeń i czytać tabele. Kolejkomat stawia na trzy rzeczy:

1. **Wyszukiwanie zwykłymi słowami.** „rezonans kolana”, „lekarz od oczu”, „kardiologa”, „okulista dla dziecka” –
   zamiast „ŚWIADCZENIA Z ZAKRESU OKULISTYKI”.
2. **Czytelność.** Jedna duża liczba („11 dni”) z kolorem *i* słowem („krótko”, „długo”), duże przyciski,
   prawdziwy tryb ciemny, przełącznik „Większy tekst”. Projektowana z myślą o starszych osobach.
3. **Obserwowanie.** Zapisz wyszukiwanie albo konkretną placówkę – aplikacja raz dziennie sprawdzi terminy
   i powiadomi Cię, gdy czas oczekiwania w okolicy wyraźnie się skróci.

## Funkcje

| | |
|---|---|
| 🔎 **Wyszukiwanie zwykłymi słowami** | 144 ręcznie przygotowane wpisy synonimów + wyszukiwanie przybliżone w pełnym słowniku NFZ; radzi sobie z odmianą, brakiem polskich znaków i literówkami. Najpierw przyjazna nazwa, urzędowa nazwa NFZ drobnym drukiem. |
| 🏥 **Konkretna placówka** | Wpisz nazwę przychodni lub szpitala (np. „Bielański”, „Medicover”), wybierz województwo i zobacz wszystkie jej kolejki od najkrótszej. W jednej placówce zawęzisz listę zwykłym słowem („ortopeda”). Skróty takie jak MSWiA, CZD czy WIM szukamy też pod pełną nazwą z rejestru NFZ. NFZ nie publikuje nazwisk lekarzy, więc lekarza szuka się przez placówkę, w której przyjmuje. |
| 🎤 **Wyszukiwanie głosem** | Mikrofon obok pola wyszukiwania otwiera systemowe okno „Mów teraz” po polsku; powiedziane słowa trafiają do pola razem z podpowiedziami („lekarz od oczu” → Okulista). Aplikacja nie prosi o dostęp do mikrofonu – nagrywa usługa mowy telefonu, a Kolejkomat dostaje tylko tekst. Przycisk pojawia się tylko tam, gdzie rozpoznawanie mowy działa. |
| 👶 **Dla dziecka / pilne** | „Dla dziecka” podmienia świadczenia na dziecięce i filtruje po wieku (`benefitForChildren_*`); „Pilne” przełącza na skierowania pilne (`case=2`) i wyjaśnia, czego to wymaga. |
| 📍 **Twoja okolica** | GPS albo miejscowość ze słownika NFZ; promień 10/25/50/100 km, całe województwo lub cała Polska. |
| 📋 **Wyniki** | Sortowanie: najszybciej / najbliżej / najmniej czekających; filtry: maksymalny czas, winda, podjazd, parking, toaleta dla niepełnosprawnych, tylko z telefonem; oznaczenie „bez skierowania”. |
| 🚗 **Czy warto dojechać?** | Gdy w **innym mieście** jest wyraźnie szybciej (≥ 14 dni i ≥ 25%), nad wynikami pojawia się karta porównująca najszybszą placówkę w Twoim mieście z najszybszą gdzie indziej (i z bliższym kompromisem): „Starachowice: jadąc 37 km dalej, dostaniesz się ok. 7 miesięcy wcześniej”. Dzielnice dużych miast liczą się jako jedno miasto; liczą się tylko aktualne prognozy ze znaną odległością. Gdy w promieniu wszędzie czeka się długo (≥ 2 miesiące) albo nic nie ma, karta „Poszukaj dalej” proponuje większy promień jednym dotknięciem. |
| 🗺️ **Mapa** | Leaflet + OpenStreetMap, pinezki w kolorze czasu oczekiwania z liczbą dni, grupowanie, karta w wysuwanym panelu. |
| 🏥 **Szczegóły placówki** | Prognoza z datą (dane starsze niż 30 dni są wyraźnie oznaczone i trafiają na koniec sortowania „najszybciej”), ściąga **„Zanim zadzwonisz”** (co przygotować, o co zapytać, zasada jednej kolejki), statystyki prostym językiem („W kolejce czeka 230 osób…”), orientacyjny pasek *ile to potrwa*, wszystkie numery telefonów, strona WWW, dojazd, komunikacja miejska, udogodnienia (Tak / Nie / Brak informacji), inne placówki tego samego świadczeniodawcy. |
| 🔔 **Obserwowane i powiadomienia** | Do 10 wyszukiwań i 20 placówek; powiadomienie, gdy najkrótszy termin spadnie o ≥ 20% **i** ≥ 7 dni (do ustawienia) albo pojawi się nowe, szybsze miejsce. Spadek liczymy od terminu z początku obserwowania lub z ostatniego powiadomienia (a gdy kolejka się wydłuży – od dłuższego terminu), więc powolne skracanie też w końcu daje powiadomienie. Obserwowanie włącza dzwonek w nagłówku wyników albo w szczegółach placówki. Sprawdzane przy starcie aplikacji i codziennie w tle. Aplikacja pilnuje, czy system faktycznie uruchamia sprawdzanie w tle, i ostrzega, gdy powiadomienia są zablokowane albo oszczędzanie baterii usypia zadanie. |
| 📈 **Historia i trend kolejki** | Każde sprawdzenie obserwowanego wyszukiwania lub placówki (w aplikacji i w tle) trafia do historii – jeden punkt dziennie, do 90 dni. Przy obserwowanym widać trend słowami („Od 3 tygodni krócej o 28 dni”), mały wykres i rozwijaną tabelę „Historia sprawdzeń”. NFZ pokazuje tylko stan na dziś. |
| 👪 **Tryb opiekuna („Szukam też dla bliskich”)** | W Ustawieniach dodajesz bliskie osoby (np. „Mama”) z ich miejscowością. Na ekranie wyszukiwania wybierasz „Dla kogo” – wyszukiwanie dla Mamy liczy odległości od Radomia, obserwowane i wizyty są podpisane („dla: Mama”), a powiadomienia brzmią „Mama · Neurolog: krótszy termin”. Wszystko zostaje w telefonie. |
| 📅 **„Mam termin”** | Zapisz wizytę umówioną przez telefon, dostań przypomnienie dzień wcześniej, dodaj ją do kalendarza i zobacz, czy obserwowane wyszukiwanie znalazło coś szybciej. Druga wizyta na to samo świadczenie przypomina o zasadzie jednej kolejki i proponuje wypisanie się z poprzedniej. |
| 📲 **Przewodnik po e-Rejestracji** | NFZ przenosi zapisy do Centralnej e-Rejestracji (CeR): poradni kardiologicznej, mammografii i cytologii nie ma już w „Terminach leczenia”, a od 1.08.2026 dochodzą kolejne poradnie. Po wpisaniu np. „kardiolog” aplikacja mówi, gdzie się zapisać; w wynikach karta „Możesz zapisać się przez e-Rejestrację”, a placówki z kolejką w CeR mają znaczek. Ekran „e-Rejestracja” krok po kroku: e-skierowanie, mojeIKP lub pacjent.gov.pl, poczekalnia, zapis bez internetu. Dane w `public/assets/cer.json`, sprawdzane w CI. |
| 💬 **Podpowiedzi przy pierwszym użyciu** | Cztery krótkie dymki przy najważniejszych przyciskach: jak wpisać, czego szukasz, dzwonek do powiadomień, „Zadzwoń” (aplikacja nie umawia wizyt) i „Mam termin”. Każdy pojawia się raz, po jednym naraz; w Ustawieniach można je wyłączyć albo pokazać od nowa. |
| ⭐ **Ulubione** | Ostatnia znana prognoza, odświeżanie przeciągnięciem, dzwonienie jednym dotknięciem. |
| 📱 **Widżet na ekranie głównym** | Natywny widżet (Kotlin + Jetpack Glance) z najkrótszym terminem jednego obserwowanego wyszukiwania. |
| ✈️ **Offline** | Odpowiedzi są zapamiętywane (kolejki 12 h, słowniki 7 dni); bez internetu widać ostatnie wyniki z dopiskiem „dane z pamięci” i datą. |
| 🔒 **Prywatność od podstaw** | Bez kont, reklam, analityki i raportów o błędach. Wszystko zostaje w telefonie, Twoja pozycja nigdy go nie opuszcza. |

## Dostępność

- **Czytniki ekranu (TalkBack):** polskie etykiety na przyciskach i kartach (karta wyniku czyta się jako jedno zdanie),
  dekoracyjne ikony ukryte, stany ładowania i błędów ogłaszane (`role="status"` / `role="alert"`), przełączniki
  ze stanem (`aria-pressed`, `aria-checked`). Angielskie etykiety wbudowane w komponenty Ionic są tłumaczone w locie
  ([`core/platform/ionic-a11y-pl.ts`](src/app/core/platform/ionic-a11y-pl.ts)).
- **Nie tylko kolor:** czas oczekiwania to zawsze liczba + słowo („krótko”, „długo”); pinezki na mapie mają liczbę dni.
- **Kontrast WCAG AA** (≥ 4,5:1 dla zwykłego tekstu) w obu motywach, także na kolorowych odznakach.
- **Duże elementy:** pola dotyku 48 dp, przełącznik „Większy tekst”, widoczna obwódka fokusu.
- **Ograniczone animacje:** przy systemowym „Usuń animacje” (`prefers-reduced-motion`) wyłączone są przejścia
  między ekranami, animacje mapy i migotanie szkieletów ładowania.
- **Lint** z regułami dostępności szablonów Angulara w CI.

## Jak działa wyszukiwanie

```mermaid
flowchart LR
    Q["Użytkownik wpisuje<br/>„rezonans kolana”"] --> N["normalizacja<br/>(małe litery, bez ą/ł…,<br/>obcięcie końcówek)"]
    N --> S["synonyms.json<br/>144 wpisy, frazy"]
    N --> F["Fuse.js po pełnym<br/>słowniku NFZ (~600 nazw)"]
    S --> M["łączenie i ranking<br/>najpierw synonimy,<br/>bez duplikatów"]
    F --> M
    M --> T["Podpowiedź:<br/>„Rezonans magnetyczny (MRI)”<br/><sub>REZONANS MAGNETYCZNY</sub>"]
    T --> P["plan zapytań<br/>świadczenia × województwa<br/>w promieniu"]
    P --> A["API NFZ /queues<br/>≤ 2 równolegle, ponawianie 429/5xx,<br/>limit stron, cache 12 h"]
    A --> R["DTO → model domenowy,<br/>geokodowanie brakujących współrzędnych,<br/>odrzucenie wyników spoza promienia"]
```

- Odmiana z wymianą głosek też jest rozpoznawana: „kardiolodzy” → kardiolog, „okuliście” → okulista.
- Literówki w przyjaznych nazwach („okulsta”, „dermatolgo”) są poprawiane, ale tylko gdy nic nie pasuje dokładnie –
  żeby „urolog” nie podpowiadał neurologa.
- Krótkie zdania działają: „boli mnie kolano” → Ortopeda, „lekarz od skóry” → Dermatolog.
- „…dla dziecka” w zapytaniu nie psuje dopasowania, a po wyborze podpowiedzi aplikacja pyta o wiek dziecka.
- Jedna przyjazna nazwa może odpowiadać **kilku** świadczeniom NFZ (np. *Ginekolog* → dwie poradnie); aplikacja
  odpytuje wszystkie i łączy wyniki.
- API NFZ dopasowuje parametr `benefit` częściowo, dlatego wyniki są filtrowane do dokładnych nazw świadczeń.
- Ok. 90% kolejek ma `latitude/longitude = null`. Pozycje są geokodowane w dwóch etapach – najpierw miejscowości
  (szybko, w przybliżeniu), potem dokładne adresy placówek, które mogą leżeć w promieniu – i zapamiętywane na stałe.
  Do tego czasu wynik trafia na koniec listy z dopiskiem „odległość nieznana”.

## Źródło danych: API NFZ „Terminy leczenia” v1.4

- Adres bazowy `https://apinfz.nfz.gov.pl/app-itl-api-pcus/` (wersja 1.3 jest wycofywana i nieużywana), zawsze
  z `format=json&api-version=1.4`.
- Wersja 1.4 zwraca **PCUS** – *prognozę* typu `"11 dni"` wraz z `date-situation-as-at` – zamiast pierwszego wolnego
  terminu. Aplikacja pokazuje to uczciwie: *„ok. 11 dni (prognoza NFZ z 10.12)”*. Parser PCUS rozumie dni, tygodnie,
  miesiące, lata, przedziały i ułamki; nieznany tekst pokazuje bez zmian i sortuje na końcu.
- Używane endpointy: `/queues`, `/queues/{id}`, `/many-places/{id}`, `/dictionaries/benefits`,
  `/dictionaries/localities`, `/version`.
- Kultura korzystania z API: opóźnienie 300 ms przy wpisywaniu, najwyżej 2 równoległe zapytania, wykładnicze
  ponawianie przy 429/5xx, opisowy `User-Agent` na Androidzie, najwyżej 8 stron na wyszukiwanie (API zwraca
  najkrótsze terminy jako pierwsze).

Wnioski z weryfikacji specyfikacji z prawdziwym API są w [spec.md § 12](spec.md#12-uwagi-z-weryfikacji-api-2026-12-19).

## Architektura

```mermaid
flowchart TB
    subgraph UI["features/ (komponenty standalone, Signals, @if/@for)"]
        search[search] --- results[results] --- map[map] --- details[place-details]
        watches[watches] --- favorites[favorites] --- settings[settings] --- onboarding[onboarding / how-it-works]
    end
    subgraph shared["shared/"]
        badge[WaitBadge] --- card[PlaceCard] --- empty[EmptyState] --- picker[LocationPicker]
    end
    subgraph core["core/ (bez UI)"]
        store[SearchStore] --> svc[SearchService]
        svc --> api[NfzApiService<br/>RequestQueue + cache]
        svc --> geo[GeocodingService]
        engine[SearchEngine<br/>synonimy + Fuse.js]
        repos[(Ulubione · Obserwowane ·<br/>Ostatnie · Wizyty)]
        checker[WatchChecker] --> notif[Notifications]
        checker --> bg[BackgroundSync]
        util[util: parser PCUS,<br/>polski tekst i formatowanie]
    end
    subgraph native["Android (Capacitor)"]
        http[CapacitorHttp]
        runner[Background Runner<br/>background/runner.js]
        geocoder[NativeGeocoderPlugin<br/>android.location.Geocoder]
        widget[Widżet Glance<br/>WaitWidget.kt]
    end
    UI --> shared --> core
    api --> http
    geo --> geocoder
    bg --> runner
    core -- WidgetBridge --> widget
    repos --- idb[(IndexedDB)]
    settingsStore[(Preferences)] --- core
```

- **Stan:** Angular Signals w małych serwisach – przy tej skali bez NgRx. Angular 22 działa **bez zone.js**.
- **DTO → model domenowy w jednym miejscu** (`core/domain/mappers.ts`): nazwy pól z myślnikami i wartości `Y`/`N`/puste
  zamieniają się w czysty `QueueItem`; puste udogodnienie to *brak informacji*, a nie *nie*.
- **Przechowywanie:** `@capacitor/preferences` dla ustawień, IndexedDB (`idb-keyval`) dla wszystkiego większego.
- **Praca w tle:** Background Runner działa w osobnym kontekście JS bez IndexedDB, więc aplikacja przekazuje mu
  zwięzłą kopię obserwowanych (`CapacitorKV`), a przy starcie odczytuje jego migawki, żeby nie wysłać tego samego
  powiadomienia dwa razy. Reguły porównania są takie same jak w `core/notifications/compare.ts`.

### Konwencja językowa

Interfejs, README i CHANGELOG są po polsku. Kod, nazwy funkcji, komentarze i komunikaty commitów – po angielsku.

### Struktura projektu

```
src/app/
  core/
    api/            NfzApiService (typowane DTO v1.4), RequestQueue (współbieżność + ponawianie), cache
    data/           SearchService, SearchStore, repozytoria, ustawienia, pomocnicze funkcje wyników
    domain/         modele domenowe i mapowanie DTO → model
    search/         SearchEngine (synonimy + Fuse.js)
    geo/            haversine, województwa w promieniu, geokodowanie ze stałym cache
    notifications/  reguły spadku, WatchChecker, powiadomienia lokalne, synchronizacja z pracą w tle
    platform/       magazyn KV (IndexedDB), intencje (telefon/trasa/udostępnij/kalendarz), widżet, polskie etykiety Ionic
    util/           parser PCUS, normalizacja polskiego tekstu, formatowanie nazw i telefonów
  features/         onboarding, search, results, map, place-details, watches, favorites, settings, how-it-works
  shared/           WaitBadge, PlaceCard, AmenityIcons, EmptyState, SkeletonCard, LocationPicker
public/assets/      synonyms.json, provinces.json, no-referral.json, benefits-snapshot.json
background/         runner.js – zadanie Background Runnera (codzienne sprawdzanie)
scripts/            validate-synonyms.mjs
android/            projekt Androida (Capacitor) + NativeGeocoder, WidgetBridge, widżet Glance
cypress/            testy E2E (zaślepione API) i generator zrzutów ekranu (prawdziwe API)
docs/               strona projektu (index.html) i privacy.html na GitHub Pages, zrzuty ekranu, ikona do sklepu (store/)
```

## Uruchomienie

**Wymagania:** Node.js 24+, npm 11+. Dla Androida: JDK 21 i Android SDK (platforma 37).

```bash
npm install
npm start            # http://localhost:4200 – serwer deweloperski przekierowuje /nfz-api → API NFZ (brak CORS)
```

API NFZ nie wysyła nagłówków CORS, więc w przeglądarce wszystkie zapytania idą przez proxy serwera deweloperskiego
(`proxy.conf.json`). Na Androidzie aplikacja używa natywnego HTTP (`CapacitorHttp`) i łączy się z API bezpośrednio.

### Android

```bash
npm run android:sync     # produkcyjny build web + cap sync
npm run android:run      # uruchomienie na urządzeniu / emulatorze
npm run android:apk      # APK debug → android/app/build/outputs/apk/debug/
npm run android:aab      # AAB release → android/app/build/outputs/bundle/release/
```

> [!TIP]
> Buduj moduł `:app` (`./gradlew :app:assembleDebug`), a nie główne `assembleDebug`: biblioteka Background Runner
> zawiera lokalny plik `.aar`, którego AGP 9 nie pozwala ponownie spakować do biblioteki AAR.

Podpis wersji release jest czytany ze zmiennych środowiskowych (`KOLEJKOMAT_KEYSTORE_PATH`, `KOLEJKOMAT_KEYSTORE_PASSWORD`,
`KOLEJKOMAT_KEY_ALIAS`, `KOLEJKOMAT_KEY_PASSWORD`); w CI pochodzą z sekretów repozytorium
(`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).

> [!WARNING]
> Lockfile generuj na Linuksie (np. w WSL). npm na Windowsie pomija w `package-lock.json` część zależności
> potrzebnych tylko na Linuksie (`@emnapi/*`), przez co `npm ci` w CI się wywraca.

### Wydania (APK do pobrania)

Gotowe pliki APK są w zakładce [Releases](https://github.com/hubertkubiak/kolejkomat/releases).
Nowe wydanie powstaje automatycznie po wypchnięciu tagu `v*`
([`.github/workflows/release.yml`](.github/workflows/release.yml)):

```bash
# 1. w CHANGELOG.md zmień „[Nieopublikowane]” na „[1.1.0] – RRRR-MM-DD”, zacommituj
git tag v1.1.0
git push origin v1.1.0
```

Workflow uruchamia lint i testy, buduje aplikację z `versionName` z tagu, bierze opis z sekcji CHANGELOG
dla tej wersji i publikuje GitHub Release. Tag z myślnikiem (np. `v1.1.0-beta.1`) oznacza wydanie testowe.

- **Z kluczem podpisu** (sekrety `ANDROID_KEYSTORE_*` ustawione): podpisany APK do instalacji i AAB do Google Play.
  Kolejne wersje instalują się jako aktualizacja.
- **Bez klucza:** APK w wersji debug. Każde wydanie jest podpisane innym kluczem tymczasowym, więc przed
  instalacją nowszej wersji trzeba odinstalować poprzednią.

**Ikona do Google Play:** [`docs/store/play-icon-512.png`](docs/store/play-icon-512.png) (512×512 PNG, 32-bit).
Źródło to [`docs/store/play-icon.svg`](docs/store/play-icon.svg): ten sam rysunek co `public/favicon.svg`, ale na pełnym
kwadracie, bo zaokrąglenie i cień nakłada sam Google Play. Wygenerowanie od nowa (ImageMagick z librsvg):

```bash
magick -background none RSVG:docs/store/play-icon.svg -resize 512x512 -strip PNG32:docs/store/play-icon-512.png
```

### Skrypty

| Skrypt | Co robi |
|---|---|
| `npm start` | serwer deweloperski z proxy do NFZ |
| `npm run build` | produkcyjny build web |
| `npm test` / `npm run test:ci` | testy jednostkowe (Vitest przez `@angular/build:unit-test`) |
| `npm run lint` | ESLint (angular-eslint, w tym reguły dostępności szablonów) |
| `npm run e2e` / `npm run e2e:ci` | Cypress E2E (zaślepione API) na działającym / uruchamianym automatycznie serwerze |
| `npm run validate:synonyms` | sprawdza każdą nazwę NFZ z `synonyms.json` i `no-referral.json` w **prawdziwym** API |
| `npm run validate:synonyms:offline` | to samo na dołączonej kopii słownika |

## Testy

- **Testy jednostkowe (157)** obejmują całą logikę poza UI: parser PCUS, normalizację i obcinanie końcówek, silnik
  wyszukiwania (frazy z kryteriów akceptacji), formatowanie nazw i telefonów, mapowanie DTO, promień i województwa,
  sortowanie i filtry (w tym przesuwanie nieaktualnych prognoz), wyszukiwanie placówki po nazwie (grupowanie, zawężanie, skróty nazw, podpowiedź o polskich literach), kolejkę zapytań (współbieżność, ponawianie), reguły spadku, sprawdzanie obserwowanych
  (w tym punkt odniesienia dla powolnego spadku i debugowe „symuluj spadek”), stan sprawdzania w tle, reguły prośby o ocenę, kolejkę podpowiedzi przy pierwszym użyciu, dopasowanie e-Rejestracji, porównanie „Czy warto dojechać?”, historię i trend kolejki, tryb opiekuna, wyszukiwanie głosem w przeglądarce oraz polskie etykiety komponentów Ionic.
- **E2E (Cypress)** uruchamia prawdziwą aplikację w rozmiarze telefonu z zaślepionym API NFZ: onboarding, podpowiedzi
  dla MRI i odmiany, sortowanie z nieczytelnym PCUS na końcu, oznaczenie starych danych, filtrowanie po promieniu,
  szczegóły ze ściągą „Zanim zadzwonisz”, wyszukiwanie placówki po nazwie, przewodnik po e-Rejestracji, podpowiedzi przy pierwszym użyciu, tryb opiekuna, wyszukiwanie głosem, ulubione,
  obserwowane i stan offline „dane z pamięci”.
- **CI (GitHub Actions)**: lint, testy i build · walidacja synonimów i skrótów nazw placówek na prawdziwym API (także co tydzień, by wyłapać
  zmienione nazwy świadczeń) · Cypress · APK debug i AAB release jako artefakty.
- **Dependabot** ([`.github/dependabot.yml`](.github/dependabot.yml)): co tydzień PR z aktualizacjami npm
  (drobne zgrupowane, główne wersje osobno), co miesiąc Gradle i GitHub Actions.

### Kryteria akceptacji (spec § 10)

| Kryterium | Status |
|---|---|
| „rezonans kolana” / „mri” → *Rezonans magnetyczny* na pierwszym miejscu | ✅ jednostkowe + E2E |
| „kardiologa” znajduje kardiologię | ✅ jednostkowe + E2E |
| Fraza spoza synonimów, ale ze słownika NFZ, też jest znajdowana | ✅ jednostkowe (przybliżone) |
| Sortowanie rosnąco po dniach PCUS, nieczytelny PCUS na końcu | ✅ jednostkowe + E2E |
| Brak współrzędnych → geokodowanie albo „odległość nieznana”, bez awarii | ✅ |
| Offline → ostatnie wyniki z datą i „dane z pamięci” | ✅ E2E |
| Debugowe „symuluj spadek” na obserwowanym wywołuje powiadomienie | ✅ jednostkowe (zaślepiony serwis powiadomień) |
| `validate-synonyms.mjs` przechodzi w CI | ✅ (144 wpisy, 249 nazw) |
| Brak uciętego tekstu na karcie wyniku przy czcionce 200% | 🔍 układ zawija tekst; do sprawdzenia na urządzeniu |
| Lighthouse / Accessibility Scanner bez krytycznych uwag | 🔍 do sprawdzenia na urządzeniu przed wydaniem |

## Prywatność

Aplikacja nie zbiera ani nie udostępnia żadnych danych. Ulubione, obserwowane, wizyty, historia i ustawienia są
tylko w telefonie. Lokalizacja jest opcjonalna i przybliżona, służy w telefonie do liczenia odległości i **nigdy nie
jest nigdzie wysyłana** (pozycja GPS nie jest nawet zamieniana na adres – wyświetla się jako „Moja lokalizacja”).
Geokodowane są tylko adresy placówek i wybrana przez Ciebie miejscowość. Uprawnienia: internet, przybliżona
lokalizacja, powiadomienia (bez mikrofonu: wyszukiwanie głosem nagrywa systemowa usługa mowy, a aplikacja dostaje
tylko tekst). Okno oceny w aplikacji obsługuje Google Play – aplikacja nie wie, czy i jak ją oceniono.
Pełna polityka: [`docs/privacy.html`](docs/privacy.html).

## Znane ograniczenia

- API NFZ v1.4 nie publikuje kolejek na USG, RTG ani EKG – aplikacja to wyjaśnia, zamiast pokazywać pustą listę
  (szczegóły w [spec.md § 12](spec.md#12-uwagi-z-weryfikacji-api-2026-12-19)). Poradni kardiologicznej, mammografii
  i cytologii też tam nie ma, bo zapisy na nie przeszły do e-Rejestracji – aplikacja prowadzi wtedy do mojeIKP.
- W przeglądarce adresy są geokodowane przez OpenStreetMap Nominatim (1 zapytanie na sekundę), więc odległości
  uzupełniają się wolniej niż na Androidzie.
- Wersja web/PWA na serwerze wymagałaby własnego proxy, bo API nie ma nagłówków CORS.
- `no-referral.json` trzeba przed publikacją sprawdzić z nfz.gov.pl.

## Plan rozwoju

- [x] Etap 1 (MVP): wyszukiwanie, wyniki, szczegóły, ulubione, ostatnie wyszukiwania, ustawienia, onboarding,
      „Jak to działa”, motywy, dostępność, cache i offline
- [x] Etap 2: mapa z grupowaniem, obserwowane wyszukiwania i placówki z powiadomieniami w tle, „Mam termin”,
      widżet na ekranie głównym
- [ ] Testy zamknięte w Google Play (12 testerów × 14 dni), potem wydanie produkcyjne
- [ ] Etap 3: porównanie z sąsiednimi województwami, historia prognoz i wykres trendu, PWA

## Podziękowania

- Dane: [Narodowy Fundusz Zdrowia – API Terminy leczenia](https://apinfz.nfz.gov.pl/app-itl-api-pcus/index.html)
- Dane mapy © współtwórcy [OpenStreetMap](https://www.openstreetmap.org/copyright), wyświetlane przez [Leaflet](https://leafletjs.com/)
- Ikony: [Ionicons](https://ionic.io/ionicons) · Czcionka: [Inter](https://rsms.me/inter/) (OFL)
- Ilustracje: ręcznie rysowane SVG

## Licencja

[MIT](LICENSE) © 2026 Hubert Kubiak. Aplikacja nie jest powiązana z NFZ. Nie stanowi porady medycznej.
