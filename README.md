# Daari

An India-wide street map and bus journey companion prototype with English and Telugu sample alerts. Hyderabad is only the sample transit route. Maps use locally bundled Leaflet with online OpenStreetMap tiles; no API key is required for this development map.

## Models and datasets

Daari now includes an optional native AI trip assistant backed by a server-side OpenAI Responses integration (default model: gpt-6.1-terra). It is disabled until a private cloud backend and API key are configured; live inference has not been verified. The core alarm engine remains deterministic. Destination alarms use deterministic GPS distance/accuracy rules. Possible-accident monitoring is an experimental foreground motion heuristic, not a validated crash classifier. Native worldwide place search uses Photon/OpenStreetMap. Optional road-routing adapters use Mapbox or self-hosted OSRM when configured.

Web and backend city search now use 3,788 India populated places from GeoNames cities15000, with alternate names and multilingual aliases. The lexical-ranking-v1 model ranks exact, prefix, word-prefix, substring and bounded edit-distance matches, with population as a tie-breaker. It has no learned weights or confidence probabilities. City centres are not addresses, bus stops or verified transit services. The original 37 curated shortcuts remain on the default screen.

Dataset: [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). India filtering, ASCII display names and population sorting are adaptations. Source URL, SHA-256, import time and row count are in `data/india-places.metadata.json`. Refresh using `python3 tools/import_geonames.py /path/to/cities15000.zip`, then `npm run build`. The dataset and ranking model are bundled into the offline web shell; native search is unchanged.

## Native AI and cloud iteration

The React Native app now has AI trip drafts, map confirmation, optional encrypted saved-place backup/restore, cloud-account deletion and in-app privacy information. Store build profiles, a Render Blueprint, CI checks and a failing-until-configured release check are prepared. Supabase email-code accounts and a Postgres backup migration now support cross-device recovery when configured. Private-device invitations remain available for development. Managed services have not been activated. See [managed account setup](docs/MANAGED-ACCOUNTS.md) and [AI/cloud setup and release evidence](docs/AI-CLOUD-RELEASE.md). No cloud resources were provisioned or store submissions made.

## Release resources and diagnostics

The Node companion now serves `/privacy`, `/support` and `/delete-account`, including email-verified managed-account deletion without the app. Unconfigured operator details remain visibly marked as development content. `npm run check:cloud -- https://YOUR-API-HOST` performs read-only deployment checks. See [release hardening](docs/RELEASE-HARDENING.md). No live services are activated.

## Latest product iteration

Native address search using the device geocoder, map destination selection, alert presets, Journey/Places/History/Settings/SOS navigation, journey sharing, external directions and live permission checks. The public website opens the nationwide map and SOS companion; the legacy simulator is hidden from normal navigation. Added city-search, coverage and persisted-feedback APIs. See [current product status](docs/PRODUCT-STATUS.md) for endpoints, validation and remaining release work.

## Run

Requires Node.js 20 or later:

```sh
npm install
npm start
```

Open http://localhost:4173. This rebuilds the browser bundle and offline cache before serving. Opening `index.html` directly also runs the sample, but installation and offline downloads require localhost or HTTPS.

## Included

- India-wide online street map, city shortcuts, coordinate selection and one-time current location.
- Seven sample starting/destination stops, bidirectional planning and stop swapping.
- Saved places, keyboard destination search and same-stop validation.
- Stop-by-stop simulator with early alerts, arrival and missed-stop messaging.
- Active journey restoration after refresh, with a Continue journey button in other views.
- Last 20 ended journeys, including arrival/early-end/missed statuses, replanning and history clearing.
- Persistent English/Telugu voice and alert preferences; optional device vibration.
- Install manifest, normal/maskable icons and an offline app shell.
- Responsive layouts, labelled navigation, visible keyboard focus and reduced-motion support.

Saved journeys and preferences stay in this browser. Map tiles are fetched from OpenStreetMap; viewing a map sends tile requests to that provider. Private browsing or clearing site data may remove it. If storage is blocked, the current session remains usable and saving displays an explanation.

## Offline and installation

Visit using localhost or HTTPS and wait for **Sample app ready offline**. The planner, saved places, history and simulator can then run after an offline reload. The app shows connection status. Voices depend on device support and may require a connection.

Use **Install app** when your browser offers installation, or its **Add to Home Screen** menu. Install prompts vary by browser. Native mobile installation and locked-screen behavior have not been validated.

The service worker precaches only the public sample app files, and the build generates a cache version from their contents. Updates wait for existing app tabs to close; reopening picks up the new version. Development changes may require closing all Daari tabs before reopening. Clearing site data also removes local saved places and history.

## Verification

```sh
npm test
npm install
npx playwright install chromium
npm run test:e2e
```

Browser tests run in desktop Chromium and a mobile Chromium viewport. They cover route direction, saved places, keyboard input, journey recovery, history, offline reloads, storage recovery, viewport overflow and install assets. Native Android/iOS behavior requires separate device testing.

`npm run build` regenerates `bundle.js` from `route.mjs`, `storage.mjs`, `app.js` and `india-map.js`, and `sw.js` from `sw-template.js`. Edit the source files rather than generated outputs.

## Scope

All stop sequences are illustrative and have not been checked against actual bus services. Do not use this prototype for travel. Verified bus numbers, schedules, boarding sides, live transit feeds, map routing, walking routes, automatic vehicle detection and background GPS navigation are not connected. The location button only checks permission/location; it does not track journeys. The Explore India map is geographic OpenStreetMap data; it does not provide verified bus routes, travel navigation or armed destination alarms. Street coverage varies. Tiles require internet and are not bulk downloaded for offline use. The web city search uses bundled GeoNames places, not arbitrary street addresses. Offline sample access does not provide offline travel navigation.

See [PLAN.md](PLAN.md) for remaining route-data, foreground GPS and native mobile milestones.

## Native Android and iPhone requirement

The `mobile/` React Native/Expo development project implements background location tasks and destination notifications for both platforms. An Android ARM64 test APK has been built and signature-verified at `mobile/builds/daari-android-test.apk`. iPhone binaries and physical-device screen-lock behavior remain unverified. A fully powered-off phone cannot run the app. The website does not offer reliable sleep alarms. See [the mobile project](mobile/README.md) and [the native implementation specification](docs/NATIVE-ALERTS.md) for platform permissions, iPhone sound/Focus constraints and physical-device release checks.

## Map provider policy

This development app uses public OSM tiles only for interactive map views, with visible attribution and normal browser caching. There is no tile prefetch, bulk download or service-worker caching of remote tiles. Public tiles have no uptime guarantee; choose an appropriate licensed provider or self-hosting before production scale. Follow the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Leaflet's licence is bundled in `vendor/leaflet-LICENSE.txt`.

## Emergency safety expansion

Multiple trusted contacts, consent-based medical/SOS profiles, cancellable incident countdowns and history are implemented for web/native. Optional encrypted backend contact alerts, expiring journey-sharing links, provider-backed routing/hospital-directory adapters and experimental **foreground-only** native possible-accident monitoring are now in source. Real messaging requires a configured authorized gateway and verified contacts; emergency-agency dispatch is not connected. See [setup, capabilities and release limits](docs/EMERGENCY-SAFETY.md) and [.env.example](.env.example). Native dependencies changed, so install a newly rebuilt native binary.
