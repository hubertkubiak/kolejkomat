<div align="center">

<img src="public/favicon.svg" width="88" height="88" alt="Kolejkomat logo" />

# Kolejkomat

**Where can I see an NFZ specialist the soonest?**
A calm, readable Android app for Polish public healthcare (NFZ) waiting times.
Type what you need in plain words, get one big number and a phone button.

[![CI](https://github.com/hubertkubiak/kolejkomat/actions/workflows/ci.yml/badge.svg)](https://github.com/hubertkubiak/kolejkomat/actions/workflows/ci.yml)
![Angular 22](https://img.shields.io/badge/Angular-22-dd0031?logo=angular)
![Ionic 9](https://img.shields.io/badge/Ionic-9-3880ff?logo=ionic)
![Capacitor 9](https://img.shields.io/badge/Capacitor-9-119eff?logo=capacitor)
![Android 8+](https://img.shields.io/badge/Android-8.0%2B-3ddc84?logo=android)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

**Free · no ads · no accounts · no analytics** · Google Play: _coming soon (closed testing)_

</div>

> [!NOTE]
> Kolejkomat is an **unofficial** app built on the public NFZ "Terminy leczenia" API. It shows **forecasts**
> published by NFZ, it does not book visits and it is not medical advice. The UI is in Polish.

---

## Screenshots

| Search | Plain-language suggestions | Results | Map | Place details |
|:-:|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/light-1-search.png" width="170" alt="Search screen with popular tiles" /> | <img src="docs/screenshots/light-2-suggestions.png" width="170" alt="Suggestions for 'rezonans kol'" /> | <img src="docs/screenshots/light-3-results.png" width="170" alt="Results list with big day numbers" /> | <img src="docs/screenshots/light-4-map.png" width="170" alt="Map with coloured day pins and clusters" /> | <img src="docs/screenshots/light-5-details.png" width="170" alt="Place details with NFZ forecast" /> |
| <img src="docs/screenshots/dark-1-search.png" width="170" alt="Search screen, dark theme" /> | <img src="docs/screenshots/dark-2-suggestions.png" width="170" alt="Suggestions, dark theme" /> | <img src="docs/screenshots/dark-3-results.png" width="170" alt="Results, dark theme" /> | <img src="docs/screenshots/dark-4-map.png" width="170" alt="Map, dark theme" /> | <img src="docs/screenshots/dark-5-details.png" width="170" alt="Place details, dark theme" /> |

<sub>Screenshots are generated from the live NFZ API by `cypress/screens/screens.cy.ts` (412 × 915, light and dark).</sub>

---

## Why another NFZ app?

Existing apps make people type official benefit names and read tables. Kolejkomat competes on three things:

1. **Search in plain words.** "rezonans kolana", "lekarz od oczu", "kardiologa", "okulista dla dziecka" — not
   "ŚWIADCZENIA Z ZAKRESU OKULISTYKI".
2. **Readability.** One big number ("11 dni") with a colour band *and* a word ("krótko", "długo"), large touch
   targets, real dark mode, a "larger text" switch. Designed with older users in mind.
3. **Watching.** Save a search or a single facility; the app checks once a day and notifies you when the wait in
   your area drops noticeably.

## Features

| | |
|---|---|
| 🔎 **Plain-language search** | 144 hand-made synonym entries + fuzzy search over the full NFZ dictionary; tolerant to Polish inflection, diacritics and typos. Friendly name first, official NFZ name in small print. |
| 👶 **For a child / urgent** | "Dla dziecka" swaps in paediatric benefits and filters by age (`benefitForChildren_*`); "Pilne" switches to urgent referrals (`case=2`) and explains what that requires. |
| 📍 **Your area** | GPS or a town from the NFZ localities dictionary; radius 10/25/50/100 km, whole province or all of Poland. |
| 📋 **Results** | Sort by fastest / nearest / fewest waiting; filters for max wait, lift, ramp, parking, accessible toilet, phone only; "no referral needed" badge. |
| 🗺️ **Map** | Leaflet + OpenStreetMap, pins coloured by wait with the number of days, clustering, card in a bottom sheet. |
| 🏥 **Place details** | Forecast with its date, statistics in plain Polish ("W kolejce czeka 230 osób…"), an orientational *how long will it take* bar, every phone number, website, directions, public transport, amenities (Yes / No / No information), other places of the same provider. |
| 🔔 **Watches & notifications** | Up to 10 searches and 20 facilities; notification when the best wait drops by ≥ 20 % **and** ≥ 7 days (configurable) or a new, shorter place appears. Checked on app start and daily in the background. |
| 📅 **"Mam termin"** | Save the visit you booked by phone, get a reminder the day before, add it to the calendar, see if a watched search found something sooner. |
| ⭐ **Favourites** | Last known forecast, pull-to-refresh, one-tap call. |
| 📱 **Home-screen widget** | Native Kotlin + Jetpack Glance widget with the shortest wait of one watched search. |
| ✈️ **Offline** | Responses are cached (queues 12 h, dictionaries 7 days); without internet the last results are shown with "dane z pamięci" and their date. |
| 🔒 **Private by design** | No accounts, ads, analytics or crash reporting. Everything stays on the phone; your position never leaves it. |

## How the search works

```mermaid
flowchart LR
    Q["User types<br/>'rezonans kolana'"] --> N["normalise<br/>(lower-case, strip ą/ł…,<br/>stem endings)"]
    N --> S["synonyms.json<br/>144 entries, phrases"]
    N --> F["Fuse.js over full<br/>NFZ dictionary (~600 names)"]
    S --> M["merge & rank<br/>synonyms first,<br/>no duplicates"]
    F --> M
    M --> T["Suggestion:<br/>'Rezonans magnetyczny (MRI)'<br/><sub>REZONANS MAGNETYCZNY</sub>"]
    T --> P["plan requests<br/>benefits × provinces<br/>in the radius"]
    P --> A["NFZ API /queues<br/>≤ 2 parallel, retry 429/5xx,<br/>page budget, 12 h cache"]
    A --> R["map DTO → domain,<br/>geocode missing coords,<br/>drop results outside radius"]
```

- One friendly entry can map to **several** NFZ benefits (e.g. *Ginekolog* → two clinics); they are queried and merged.
- The NFZ API matches `benefit` partially, so results are filtered to the exact benefit names.
- ~90 % of queues have `latitude/longitude = null`. Positions are geocoded in two phases — towns first (fast,
  approximate), then exact addresses of places that may be inside the radius — and cached permanently. Until then a
  result is shown at the end of the list with "odległość nieznana".

## Data source: NFZ "Terminy leczenia" API v1.4

- Base URL `https://apinfz.nfz.gov.pl/app-itl-api-pcus/` (v1.3 is deprecated and not used), always with
  `format=json&api-version=1.4`.
- v1.4 returns **PCUS** — a *forecast* such as `"11 dni"` with `date-situation-as-at` — instead of a first free date.
  The app shows it honestly as *"ok. 11 dni (prognoza NFZ z 10.12)"*. The PCUS parser understands days, weeks,
  months, years, ranges and decimals; unknown text is shown raw and sorted last.
- Endpoints used: `/queues`, `/queues/{id}`, `/many-places/{id}`, `/dictionaries/benefits`,
  `/dictionaries/localities`, `/version`.
- Politeness: 300 ms debounce, at most 2 parallel requests, exponential back-off on 429/5xx, a descriptive
  `User-Agent` on Android, at most 8 pages per search (the API returns the soonest first).

Findings from verifying the spec against the live API are recorded in [spec.md § 12](spec.md#12-uwagi-z-weryfikacji-api-2026-12-19).

## Architecture

```mermaid
flowchart TB
    subgraph UI["features/ (standalone components, Signals, @if/@for)"]
        search[search] --- results[results] --- map[map] --- details[place-details]
        watches[watches] --- favorites[favorites] --- settings[settings] --- onboarding[onboarding / how-it-works]
    end
    subgraph shared["shared/"]
        badge[WaitBadge] --- card[PlaceCard] --- empty[EmptyState] --- picker[LocationPicker]
    end
    subgraph core["core/ (no UI)"]
        store[SearchStore] --> svc[SearchService]
        svc --> api[NfzApiService<br/>RequestQueue + cache]
        svc --> geo[GeocodingService]
        engine[SearchEngine<br/>synonyms + Fuse.js]
        repos[(Favorites · Watches ·<br/>Recent · Appointments)]
        checker[WatchChecker] --> notif[Notifications]
        checker --> bg[BackgroundSync]
        util[util: PCUS parser,<br/>PL text & formatting]
    end
    subgraph native["Android (Capacitor)"]
        http[CapacitorHttp]
        runner[Background Runner<br/>background/runner.js]
        geocoder[NativeGeocoderPlugin<br/>android.location.Geocoder]
        widget[Glance widget<br/>WaitWidget.kt]
    end
    UI --> shared --> core
    api --> http
    geo --> geocoder
    bg --> runner
    core -- WidgetBridge --> widget
    repos --- idb[(IndexedDB)]
    settingsStore[(Preferences)] --- core
```

- **State:** Angular Signals in small services — no NgRx at this scale. Angular 22 runs **zoneless**.
- **DTO → domain in one place** (`core/domain/mappers.ts`): dashed field names and `Y`/`N`/empty values become a clean
  `QueueItem`; empty amenities are *no information*, not *no*.
- **Storage:** `@capacitor/preferences` for settings, IndexedDB (`idb-keyval`) for everything larger.
- **Background:** the Background Runner runs in a separate JS context without IndexedDB, so the app pushes a compact
  copy of the watches to it (`CapacitorKV`) and reads the runner's snapshots back on start to avoid double
  notifications. The comparison rules are the same as in `core/notifications/compare.ts`.

### Project structure

```
src/app/
  core/
    api/            NfzApiService (typed v1.4 DTOs), RequestQueue (concurrency + retry), cache
    data/           SearchService, SearchStore, repositories, settings, results helpers
    domain/         domain models and DTO → domain mappers
    search/         SearchEngine (synonyms + Fuse.js)
    geo/            haversine, provinces in radius, geocoding with permanent cache
    notifications/  drop rules, WatchChecker, local notifications, background sync
    platform/       KV store (IndexedDB), intents (call/route/share/calendar), widget bridge
    util/           PCUS parser, Polish text normalisation, name/phone formatting
  features/         onboarding, search, results, map, place-details, watches, favorites, settings, how-it-works
  shared/           WaitBadge, PlaceCard, AmenityIcons, EmptyState, SkeletonCard, LocationPicker
public/assets/      synonyms.json, provinces.json, no-referral.json, benefits-snapshot.json
background/         runner.js — Background Runner task (daily check)
scripts/            validate-synonyms.mjs
android/            Capacitor Android project (+ NativeGeocoder, WidgetBridge, Glance widget)
cypress/            E2E tests (stubbed API) and screenshot generator (live API)
docs/               privacy.html (GitHub Pages), screenshots
```

## Getting started

**Requirements:** Node.js 24+, npm 11+. For Android: JDK 21 and the Android SDK (platform 37).

```bash
npm install
npm start            # http://localhost:4200 — the dev server proxies /nfz-api → NFZ API (no CORS there)
```

The NFZ API sends no CORS headers, so in the browser all calls go through the dev proxy (`proxy.conf.json`).
On Android the app uses native HTTP (`CapacitorHttp`) and talks to the API directly.

### Android

```bash
npm run android:sync     # production web build + cap sync
npm run android:run      # run on a device / emulator
npm run android:apk      # debug APK → android/app/build/outputs/apk/debug/
npm run android:aab      # release AAB → android/app/build/outputs/bundle/release/
```

> [!TIP]
> Build the `:app` module (`./gradlew :app:assembleDebug`), not the root `assembleDebug`: the Background Runner
> library ships a local `.aar`, which AGP 9 refuses to re-bundle as a library AAR.

Release signing is read from environment variables (`KOLEJKOMAT_KEYSTORE_PATH`, `KOLEJKOMAT_KEYSTORE_PASSWORD`,
`KOLEJKOMAT_KEY_ALIAS`, `KOLEJKOMAT_KEY_PASSWORD`); in CI they come from repository secrets
(`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).

### Scripts

| Script | What it does |
|---|---|
| `npm start` | dev server with the NFZ proxy |
| `npm run build` | production web build |
| `npm test` / `npm run test:ci` | unit tests (Vitest via `@angular/build:unit-test`) |
| `npm run lint` | ESLint (angular-eslint, incl. template accessibility rules) |
| `npm run e2e` / `npm run e2e:ci` | Cypress E2E (stubbed API) against a running / auto-started dev server |
| `npm run validate:synonyms` | checks every NFZ name in `synonyms.json` and `no-referral.json` against the **live** API |
| `npm run validate:synonyms:offline` | the same against the bundled dictionary snapshot |

## Testing

- **Unit tests (81)** cover all non-UI logic: PCUS parser, Polish normalisation and stemming, the search engine
  (acceptance phrases), name/phone formatting, DTO mapping, radius/provinces, sorting and filters, the request
  queue (concurrency, retry), drop rules and the watch checker (incl. the debug "simulate drop" path).
- **E2E (Cypress)** runs the real app in a phone-sized viewport with the NFZ API stubbed: onboarding, MRI and
  inflection suggestions, sorting with unreadable PCUS last, radius filtering, details, favourites, watches and the
  offline "dane z pamięci" state.
- **CI (GitHub Actions)**: lint, unit tests and build · live synonyms validation (also weekly, to catch renamed
  benefits) · Cypress · Android debug APK and release AAB uploaded as artifacts.

### Acceptance criteria (spec § 10)

| Criterion | Status |
|---|---|
| "rezonans kolana" / "mri" → *Rezonans magnetyczny* first | ✅ unit + E2E |
| "kardiologa" finds cardiology | ✅ unit + E2E |
| Phrase outside synonyms but in the NFZ dictionary is still found | ✅ unit (fuzzy) |
| Sorted ascending by PCUS days, unreadable PCUS last | ✅ unit + E2E |
| No coordinates → geocoded or listed with "odległość nieznana", no crash | ✅ |
| Offline → last results with date and "dane z pamięci" | ✅ E2E |
| Debug "simulate drop" on a watch triggers a notification | ✅ unit (notification service mocked) |
| `validate-synonyms.mjs` passes in CI | ✅ (144 entries, 249 names) |
| No truncated text on the result card at 200 % font size | 🔍 layout wraps by design; verify on a device |
| Lighthouse / Accessibility Scanner without critical issues | 🔍 to be checked on a device before release |

## Privacy

No data is collected or shared. Favourites, watches, appointments, history and settings live only on the device.
Location is optional, coarse, used on the device to compute distances and **never sent anywhere** (the GPS position
is not even reverse-geocoded — it is shown as "Moja lokalizacja"). Only facility addresses and the town you pick are
geocoded. Permissions: internet, approximate location, notifications.
Full policy: [`docs/privacy.html`](docs/privacy.html).

## Known limitations

- NFZ v1.4 does not publish ultrasound (USG), X-ray, ECG or mammography queues, nor an outpatient cardiology clinic —
  the app explains this instead of returning nothing (details in [spec.md § 12](spec.md#12-uwagi-z-weryfikacji-api-2026-12-19)).
- In the browser, addresses are geocoded with OpenStreetMap Nominatim (1 request/second), so distances settle more
  slowly than on Android.
- A hosted web/PWA version would need its own proxy because the API has no CORS headers.
- `no-referral.json` must be verified against nfz.gov.pl before publishing.

## Roadmap

- [x] Stage 1 (MVP): search, results, details, favourites, recent searches, settings, onboarding, "Jak to działa",
      themes, accessibility, cache & offline
- [x] Stage 2: map with clustering, watched searches and places with background notifications, "Mam termin",
      home-screen widget
- [ ] Closed testing on Google Play (12 testers × 14 days), then production release
- [ ] Stage 3: comparison with neighbouring provinces, forecast history and trend chart, PWA

## Credits

- Data: [Narodowy Fundusz Zdrowia — Terminy leczenia API](https://apinfz.nfz.gov.pl/app-itl-api-pcus/index.html)
- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, rendered with [Leaflet](https://leafletjs.com/)
- Icons: [Ionicons](https://ionic.io/ionicons) · Font: [Inter](https://rsms.me/inter/) (OFL)
- Illustrations: hand-made SVG

## License

[MIT](LICENSE) © 2026 Hubert Kubiak. Not affiliated with NFZ. Not medical advice.
