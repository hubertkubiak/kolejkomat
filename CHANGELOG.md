# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/) and [Conventional Commits](https://www.conventionalcommits.org/).

## [Unreleased]

## [1.0.0] – 2026-12-19

First feature-complete version (stage 1 MVP + stage 2 of the spec).

### Added

- **Plain-language search**: 144 hand-made synonym entries (validated against the live NFZ API) plus fuzzy search
  (Fuse.js) over the full NFZ benefits dictionary; inflection- and diacritics-tolerant matching
  ("kardiologa" → cardiology, "rezonans kolana" / "mri" → MRI).
- "Dla dziecka" (kids benefits + `benefitForChildren_*`) and "Pilne" (`case=2`) switches.
- Radius search 10/25/50/100 km, whole province or whole Poland; provinces intersecting the radius are queried
  and results outside the circle are dropped.
- Results list with big-number wait badges, sorting (fastest / nearest / fewest waiting), filters bottom sheet,
  skeleton loading, empty/error/offline states.
- Map view (Leaflet + OpenStreetMap) with coloured day pins, clustering and a bottom-sheet card.
- Place details: NFZ forecast with date, statistics in plain Polish, orientational "how long will it take"
  visualisation, all phones, website, mini map, directions, public transport, amenities, children, other places.
- Favourites with pull-to-refresh and quick call.
- Watched searches (max 10) and watched places (max 20) with local notifications on significant drops
  (default ≥ 20 % and ≥ 7 days), checked on app start and daily in the background (Capacitor Background Runner).
- "Mam termin": booked visit date, reminder the day before, calendar intent, hint when a watched search found
  something sooner.
- Android home-screen widget (Kotlin + Jetpack Glance) showing one watched search.
- Native Android geocoder plugin for facilities without coordinates (permanent cache).
- Onboarding, settings (location, notifications thresholds, theme, larger text, clear data), "Jak to działa".
- Light and dark theme, accessibility labels, 48 dp touch targets.
- Unit tests (Vitest), E2E tests (Cypress), GitHub Actions (lint, tests, synonyms validation, APK/AAB).
- Privacy policy page (`docs/privacy.html`).
