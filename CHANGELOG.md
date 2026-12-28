# Historia zmian

Wszystkie istotne zmiany w projekcie są opisane w tym pliku.
Format według [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie według
[Semantic Versioning](https://semver.org/lang/pl/), commity według [Conventional Commits](https://www.conventionalcommits.org/pl/).

## [Nieopublikowane]

## [1.4.1] – 2026-12-29

### Dodane

- **Zniknięta kolejka.** Gdy NFZ przestaje publikować kolejkę obserwowanej placówki (np. placówka zakończyła
  umowę), Obserwowane i szczegóły placówki mówią to wprost: „NFZ nie publikuje już tej kolejki” z przyciskiem
  „Szukaj: …” tego samego świadczenia w okolicy. Wcześniej sprawdzanie po cichu kończyło się błędem każdego
  dnia. Gdy kolejka wróci, oznaczenie znika samo.
- **Jedna kolejka na świadczenie.** Gdy zapisujesz „Mam termin”, a ta sama osoba ma już nadchodzącą wizytę
  na to samo świadczenie w innej placówce, aplikacja przypomina, że NFZ pozwala czekać tylko w jednej
  kolejce. Proponuje telefon do tamtej placówki, żeby się wypisać, i usunięcie tamtej wizyty z aplikacji.
- **„Poszukaj dalej”.** Gdy w wybranym promieniu najkrótszy aktualny termin to co najmniej 2 miesiące (albo nic
  nie znaleziono), nad wynikami pojawiają się przyciski „Szukaj w promieniu 50 km / 100 km”. Karta „Czy warto
  dojechać?” może porównać tylko miasta w promieniu – teraz łatwo ją poszerzyć.

### Zmienione

- Kafelek „Kardiolog” w Popularnych prowadzi do przewodnika po e-Rejestracji, bo do poradni kardiologicznej
  zapisuje się teraz tylko tam. Wcześniej kafelek „Kardiologia (oddział)” pokazywał oddziały szpitalne
  (nadal są w wyszukiwarce).
- Logo aplikacji w lewym górnym rogu ekranu wyszukiwania, obok nazwy.

### Poprawione

- „Mam termin” po północy podpowiadał wczorajszą datę i nie pozwalał wybrać dzisiejszej, a dopisek „dane
  z pamięci (pobrane …)” pokazywał wczorajszą datę. Aplikacja liczyła „dziś” według czasu UTC, który
  w Polsce między północą a 1:00 (latem 2:00) jest jeszcze poprzednim dniem.
- W oknie „Okolica” można zmienić sam promień, bez ponownego wpisywania miejscowości: przycisk
  „Gotowe: Warszawa · 100 km”.
- Przycisk okolicy na ekranie wyszukiwania („Warszawa · 25 km”) czytnik ekranu odczytuje jako przycisk
  „Okolica: Warszawa · 25 km. Zmień”. Można go też otworzyć z klawiatury.
- „Czy warto dojechać?” pokazuje się tylko wtedy, gdy wyraźnie szybciej jest **w innym mieście**. Placówka
  kilometr dalej w tym samym mieście (także w innej dzielnicy Warszawy, Krakowa, Łodzi, Wrocławia czy Poznania)
  nie jest powodem do karty. Porównanie liczy się od najszybszej placówki w Twoim mieście, a nie od
  najbliższej, a przy każdej placówce widać jej miasto. Karta pojawia się zaraz po pobraniu wyników, bez
  czekania na ustalenie wszystkich odległości.

## [1.4.0] – 2026-12-28

### Dodane

- **Wyszukiwanie głosem.** Mikrofon obok pola wyszukiwania otwiera systemowe okno „Mów teraz” po polsku,
  a powiedziane słowa trafiają do pola razem z podpowiedziami. Aplikacja nie prosi o dostęp do mikrofonu:
  nagrywa usługa mowy telefonu, Kolejkomat dostaje tylko tekst.
- **Tryb opiekuna („Szukam też dla bliskich”).** W Ustawieniach dodajesz bliskie osoby, np. „Mama”, z ich
  miejscowością. Na ekranie wyszukiwania wybierasz „Dla kogo”: wyszukiwanie dla Mamy liczy odległości od jej
  miejscowości, obserwowane i zapisane wizyty są podpisane, a powiadomienia brzmią np. „Mama · Neurolog:
  krótszy termin”. Wszystko zostaje w telefonie.
- **Historia i trend kolejki.** Aplikacja zapamiętuje wyniki codziennych sprawdzeń obserwowanych wyszukiwań
  i placówek (do 90 dni) i pokazuje trend: „Od 3 tygodni krócej o 28 dni”, mały wykres oraz rozwijaną
  tabelę „Historia sprawdzeń”. NFZ podaje tylko stan na dziś.
- **„Czy warto dojechać?”** Nad wynikami karta porównuje najbliższą placówkę z najszybszą, a gdy jest,
  także z kompromisem po drodze, np. „Jadąc 43 km dalej, dostaniesz się ok. 4 miesiące wcześniej”.
  Pojawia się tylko wtedy, gdy zysk jest wyraźny, i bierze pod uwagę tylko aktualne prognozy.
- **Przewodnik po e-Rejestracji.** NFZ przenosi zapisy do Centralnej e-Rejestracji: poradni kardiologicznej,
  mammografii i cytologii nie ma już w „Terminach leczenia”, a od 1.08.2026 dochodzą m.in. endokrynolog,
  nefrolog, immunolog i hepatolog. Po wpisaniu „kardiolog” czy „mammografia” aplikacja mówi, że zapiszesz się
  w mojeIKP albo na pacjent.gov.pl. W wynikach tych poradni jest karta e-Rejestracji, placówki zapisujące
  przez e-Rejestrację mają znaczek, a nowy ekran „e-Rejestracja” wyjaśnia zapis krok po kroku.
- **Podpowiedzi przy pierwszym użyciu.** Krótkie dymki przy najważniejszych przyciskach, po jednym naraz:
  jak wpisać, czego szukasz, dzwonek do powiadomień, „Zadzwoń” (aplikacja nie umawia wizyt) i „Mam termin”.
  Każdy pojawia się tylko raz. W Ustawieniach („Podpowiedzi na ekranie”) można je wyłączyć albo pokazać od nowa.
- Dzwonek „Obserwuj to wyszukiwanie” w nagłówku wyników. Dotąd ten przycisk był tylko na samym dole listy.

### Poprawione

- Przełączniki „Pilne” i „Dla dziecka” mają nazwy dla czytnika ekranu.
- Enter wciśnięty zaraz po wpisaniu, np. „dermatolog”, otwiera pierwszą podpowiedź. Wcześniej mógł otworzyć
  wyszukiwanie placówki, bo podpowiedzi liczyły się dopiero po 0,3 s.
- Powiadomienie wysłane z otwartej aplikacji (krótszy termin przy sprawdzaniu po uruchomieniu) i ustawianie
  przypomnienia o wizycie nie otwierają już systemowego ekranu „Alarmy i przypomnienia”. Na Androidzie 13
  i nowszym wtyczka powiadomień żądała tam uprawnienia do dokładnych alarmów, którego aplikacja nie potrzebuje.
- Wyszukiwanie placówki rozumie popularne skróty. NFZ zapisuje placówki pod pełnymi nazwami, więc np. „MSWiA”
  znajdowało tylko szpital w Otwocku, a pomijało Państwowy Instytut Medyczny MSWiA w Warszawie. Teraz skróty
  takie jak MSWiA, CZD, WIM, CSK, UCK, SPSK, USK, IMiD czy ICZMP są wyszukiwane także pod pełną nazwą, a ekran
  pokazuje, pod jaką. Cotygodniowe CI sprawdza, czy pełne nazwy nadal znajdują placówki w NFZ.
- Duże szpitale nie są już ucinane: wyszukiwanie placówki pobiera do 400 kolejek zamiast 200.
- Powiadomienia o kolejce, która skraca się powoli. Dotąd aplikacja porównywała termin tylko z poprzednim
  dniem, więc spadek o kilka dni dziennie nigdy nie przekraczał progu: termin mógł spaść z 90 do 30 dni bez
  powiadomienia. Teraz spadek liczy się od terminu z początku obserwowania albo z ostatniego powiadomienia,
  a gdy kolejka się wydłuży, od dłuższego terminu. Tak samo działa sprawdzanie w tle.

## [1.3.0] – 2026-12-28

### Dodane

- **Wyszukiwanie konkretnej placówki.** Na ekranie głównym jest karta „Konkretna przychodnia lub szpital”,
  a pod podpowiedziami wiersz „Szukaj placówki o nazwie …”. Po wpisaniu fragmentu nazwy i wybraniu
  województwa widać wszystkie kolejki placówki od najkrótszej, z nazwą poradni lub oddziału. Listę można
  zawęzić zwykłym słowem, np. „ortopeda” albo „lekarz od oczu”. Gdy nic nie znaleziono, a nazwa była wpisana
  bez polskich liter, aplikacja podpowiada, żeby je dodać. NFZ nie publikuje nazwisk lekarzy, więc lekarza
  szuka się przez placówkę, w której przyjmuje.

### Zmienione

- Lista specjalistów bez skierowania sprawdzona z pacjent.gov.pl (stan na 12.06.2026). Doszli **psycholog**
  i **lekarz medycyny sportowej**, a ich poradnie mają teraz znaczek „bez skierowania”. Okulista i dermatolog
  nadal wymagają skierowania. Ekran „Jak to działa” podaje datę sprawdzenia, źródło i numer infolinii NFZ.
- Mapa korzysta z nowej wersji biblioteki grupującej pinezki (leaflet.markercluster 2). Czytnik ekranu
  odczytuje grupę po polsku, np. „3 placówki – przybliż mapę, aby zobaczyć”.
- „Zgłoś problem lub pomysł” w Ustawieniach otwiera formularz zgłoszenia po polsku.
- Aktualizacje bibliotek: Capacitor 9.2.1, Ionic 9.1.2, Kotlin i kompilator Compose 2.5, Gradle 9.9.

## [1.2.0] – 2026-12-20

### Dodane

- Ściąga **„Zanim zadzwonisz”** w szczegółach placówki: co przygotować (kod e-skierowania i PESEL, termin
  dostarczenia papierowego skierowania), o co zapytać w rejestracji (najbliższy termin, powiadomienie
  o zwolnionym terminie) i o czym pamiętać (jedna kolejka na świadczenie, odwołanie wizyty).
- Oznaczenie nieaktualnych danych: prognoza starsza niż 30 dni ma na karcie i w szczegółach dopisek
  „dane sprzed …, potwierdź telefonicznie”, a w sortowaniu „najszybciej” trafia za aktualne prognozy.
  Tę samą zasadę stosuje sprawdzanie obserwowanych w tle.
- Kontrola sprawdzania w tle: zakładka Obserwowane pokazuje, kiedy system ostatnio uruchomił codzienne
  sprawdzanie, i ostrzega, gdy powiadomienia są zablokowane albo zadanie nie działa od ponad dwóch dni
  (z przyciskiem do ustawień aplikacji i instrukcjami dla różnych producentów). W Ustawieniach widać stan
  oszczędzania baterii.
- Ocena w Google Play: okno oceny pojawia się tylko w dobrych momentach (po zapisaniu wizyty lub gdy obserwowany
  termin się skrócił), najwcześniej 3 dni od instalacji, najwyżej 3 razy i nie częściej niż co 3 miesiące.
  W Ustawieniach doszły „Oceń w Google Play” i „Zgłoś problem lub pomysł”.

## [1.1.1] – 2026-12-20

### Naprawione

- Właściwa ikona aplikacji zamiast zastępczej ikony z szablonu Capacitora: ikona adaptacyjna (wektorowa, ostra
  w każdym rozmiarze i kształcie maski) na podstawie logo Kolejkomatu, z wersją jednokolorową dla ikon
  tematycznych w Androidzie 13+.
- Ekran startowy w kolorach aplikacji (morskie tło z logo) zamiast domyślnego obrazka z szablonu.

## [1.1.0] – 2026-12-20

### Zmienione

- README i historia zmian po polsku. Konwencja: interfejs i dokumentacja po polsku, kod i komentarze po angielsku.
- Angielskie etykiety dostępności wbudowane w komponenty Ionic (pole wyszukiwania, kalendarz, uchwyt arkusza,
  przycisk „Wstecz”) są tłumaczone na polski, więc TalkBack czyta je po polsku.
- Kontrast małych napisów na odznakach czasu oczekiwania podniesiony do WCAG AA (ciemniejsza zieleń, bez przezroczystości).
- Wyszukiwanie rozpoznaje odmianę z wymianą głosek („kardiolodzy”, „okuliście”), poprawia literówki w przyjaznych
  nazwach i ignoruje „dla dziecka” przy dopasowaniu.

### Dodane

- Obsługa systemowego „Usuń animacje” (`prefers-reduced-motion`): bez przejść Ionic, animacji mapy i migotania szkieletów.
- Pytanie o wiek dziecka, gdy zapytanie zawiera „dla dziecka”, a opcja „Dla dziecka” jest wyłączona.
- Wydania na GitHubie: po wypchnięciu tagu `v*` CI buduje podpisany APK (i AAB do Google Play) i publikuje go
  w zakładce Releases.

### Naprawione

- Panel filtrów i karta placówki na mapie dają się przewijać na każdej wysokości – wcześniej na niskim ekranie
  (np. w przeglądarce na komputerze) przyciski „Wyczyść” i „Pokaż wyniki” były poza zasięgiem.

## [1.0.0] – 2026-12-19

Pierwsza kompletna wersja (etap 1 – MVP i etap 2 ze specyfikacji).

### Dodane

- **Wyszukiwanie zwykłymi słowami**: 144 ręcznie przygotowane wpisy synonimów (sprawdzone w prawdziwym API NFZ) oraz
  wyszukiwanie przybliżone (Fuse.js) w pełnym słowniku świadczeń NFZ; odporne na odmianę i brak polskich znaków
  („kardiologa” → kardiologia, „rezonans kolana” / „mri” → rezonans magnetyczny).
- Przełączniki „Dla dziecka” (świadczenia dziecięce + `benefitForChildren_*`) i „Pilne” (`case=2`).
- Wyszukiwanie w promieniu 10/25/50/100 km, w całym województwie lub całej Polsce; odpytywane są województwa
  przecinające promień, a wyniki spoza okręgu są odrzucane.
- Lista wyników z dużą liczbą dni, sortowanie (najszybciej / najbliżej / najmniej czekających), panel filtrów,
  szkielety podczas ładowania, stany pusty / błąd / offline.
- Mapa (Leaflet + OpenStreetMap) z kolorowymi pinezkami, grupowaniem i kartą w wysuwanym panelu.
- Szczegóły placówki: prognoza NFZ z datą, statystyki prostym językiem, orientacyjny pasek „ile to potrwa”,
  wszystkie telefony, strona WWW, mini mapa, dojazd, komunikacja miejska, udogodnienia, informacje dla dzieci,
  inne placówki świadczeniodawcy.
- Ulubione z odświeżaniem przeciągnięciem i szybkim dzwonieniem.
- Obserwowane wyszukiwania (do 10) i placówki (do 20) z powiadomieniami lokalnymi o wyraźnym spadku
  (domyślnie ≥ 20% i ≥ 7 dni), sprawdzane przy starcie aplikacji i codziennie w tle (Capacitor Background Runner).
- „Mam termin”: data umówionej wizyty, przypomnienie dzień wcześniej, dodanie do kalendarza, podpowiedź, gdy
  obserwowane wyszukiwanie znalazło coś szybciej.
- Widżet na ekran główny Androida (Kotlin + Jetpack Glance) z jednym obserwowanym wyszukiwaniem.
- Natywna wtyczka geokodowania na Androidzie dla placówek bez współrzędnych (stały cache).
- Onboarding, ustawienia (lokalizacja, progi powiadomień, motyw, większy tekst, usuwanie danych), „Jak to działa”.
- Motyw jasny i ciemny, etykiety dostępności, pola dotyku 48 dp.
- Testy jednostkowe (Vitest), testy E2E (Cypress), GitHub Actions (lint, testy, walidacja synonimów, APK/AAB).
- Strona z polityką prywatności (`docs/privacy.html`).
