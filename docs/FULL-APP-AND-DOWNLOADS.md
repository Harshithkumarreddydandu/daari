# Daari full app: build plan and downloads

Updated December 14, 2026. Target: Android and iPhone, India-wide destination alarms plus verified transit routes and schedules wherever licensed current operator data is available. This document is a plan, not a claim of nationwide transit coverage.

## What you need to download now

You do not need an AI model or training dataset for destination alarms. The current alarm uses GPS coordinates, location accuracy and a distance threshold. No model weights should be downloaded for that feature.

1. **Install the Android test APK on a physical ARM64 phone.** File: `mobile/builds/daari-android-test.apk`. Android SDK, Java and emulator tooling are already installed on this Mac. Test alerts before real journeys using `docs/NATIVE-ALERTS.md`.
2. **Get a current operator GTFS Schedule ZIP for each area you want bus guidance to cover.** Keep original ZIP files in `data/incoming/`. Start with any available licensed feeds; the architecture must support multiple states/operators, not a hardcoded single city. Record original source URL, operator name, retrieval date, coverage, licence/permission and service date range alongside each feed. Do not rename an old timetable as current or extend its dates to make it look fresh.
3. **Choose a production map and place-search provider.** A hosted provider avoids downloading and operating a nationwide map database at the beginning. MapTiler offers maps and geocoding: https://www.maptiler.com/cloud/. Review current pricing, India coverage, attribution and offline rights before subscribing. A restricted client map key is different from a private server credential; do not paste private keys into chat. No subscription or provider connection has been created.

The Delhi OTD URL currently redirects to https://delhi.transportstack.in/. Use its current operator/data access process; old download links and historical feeds must be rechecked. Transitland's feed catalogue can help find sources, but discovery does not prove freshness or grant redistribution rights: https://www.transit.land/documentation/concepts/source-feeds/.

## Optional download for self-hosted mapping

Only if we choose to run our own map/search/routing infrastructure:

- Open https://download.geofabrik.de/asia/india.html and download **india-latest.osm.pbf**, or a smaller relevant regional extract. The India page listed roughly 1.6 GB when checked; the size changes. Put it in `data/incoming/`. Raw PBF is server input, not a phone-ready offline map.
- OSM-derived data requires attribution and compliance with ODbL. Read https://www.geofabrik.de/en/data/download.html.
- Processing requires a separate routing engine, tile generation/hosting and a geocoder, with substantially more storage than the compressed download. Benchmark a regional extract before sizing an India deployment. Do not bundle the whole PBF into the APK.
- Offline phone regions need a provider/licence permitting download, storage and updates. Public OSM tile servers are not a source for bulk offline downloads.

A hosted map route does not require this PBF download. Downloading every dataset now would not automatically connect them to the app.

## What the transit datasets must contain

GTFS Schedule is a ZIP of text tables describing agencies, stops, routes, trips, stop times and service calendars. Useful optional tables include route shapes, frequencies, transfers and translations. Reference: https://gtfs.org/documentation/schedule/reference/.

For live buses and delay predictions we additionally need licensed, current **GTFS Realtime** feeds or an equivalent operator API, matched to the static feed IDs. Vehicle positions, trip updates and service alerts are separate data types: https://gtfs.org/documentation/realtime/reference/. Static schedule downloads do not provide live tracking.

Use the new inventory tool from the project root:

```sh
python3 tools/inspect_gtfs.py data/incoming/operator-gtfs.zip --output data/incoming/operator-report.json
```

It reads the ZIP without extracting files, calculates a checksum, lists tables/columns/counts, reports invalid stop coordinates and observed service-date ranges. It is NOT a complete GTFS validator or licence review. It always reports `ready_for_production: false`. Full schema, references, service-calendar exceptions, route direction, timezone, stop boarding side and operator freshness checks are still required before publishing. No production dataset has been imported yet.

## App work completed in this iteration

- Native saved places: save, choose and remove destinations; up to 50 on the device; repeat saves at identical coordinates update the saved place.
- Native journey history: up to 50 ended journeys with time, destination and notification-delivery outcome; replan without automatically arming, plus clear-history confirmation.
- The notification acknowledgement path archives the journey too. “Alert delivered” means notification delivery, not proof that a passenger woke up or arrived safely.
- Library data stays in local app storage and is validated on read. There is no cloud sync or account system yet. Uninstalling/clearing app data removes it.

## Implementation sequence for the full product

1. **Native map and search:** MapLibre map-based picking, city shortcuts, coordinate handoff, one-time location request and basic load/error messaging are now implemented. Street-address geocoding, successful physical-device current-location checks and production provider configuration remain. Connect chosen provider through configuration, with rate limits and request cancellation. Never use the public Nominatim API for autocomplete; see https://operations.osmfoundation.org/policies/nominatim/.
2. **Transit data service:** PostgreSQL/PostGIS, operator/feed registry, per-operator ID namespaces, staged validation/import jobs, versioned feeds and coverage/freshness API. Keep unknown coverage explicit. Import only verified licensed datasets; retain original checksums and rollback versions.
3. **Routing:** road/walking routing and a transit journey planner using GTFS service calendars, transfers and direction. Present road/transit distance separately from the existing straight-line alarm distance. Add schedule-based times before realtime predictions.
4. **Reliability:** physical Android and iPhone tests, battery usage measurements, notification and audio behavior, interrupted tracking recovery, permission handling and test evidence. A repeating Android alarm requires further native work; ordinary iPhone notifications still obey Silent/Focus.
5. **Product polish:** navigation between map, active journey, places, history and settings; English/Telugu initially; large text, screen-reader support, voice settings and destination search usability. Add other languages with reviewed translations.
6. **Optional accounts:** only if sync is needed, add authentication, explicit backup/retention controls and deletion. Add crash reporting with location redaction and basic service monitoring. Secret credentials belong on a server.
7. **Release:** production signing, store listings, privacy disclosures, support process and release testing. Android store publication and iPhone distribution need the appropriate developer accounts; none have been purchased or submitted.

## AI models, if added later

No AI component is currently required. Optional future features could use device speech recognition/text-to-speech or a hosted assistant for explaining already-verified routes. Choose models only after defining the feature and device constraints. A language model should never invent bus routes, schedules or decide whether to trigger a destination alarm. ETA prediction would require properly licensed historical GPS/trip data, evaluation and a deterministic fallback; no such training dataset is present.

## What to send back

Place downloaded GTFS ZIP files and source/licence notes in `data/incoming/`, then tell me the filenames. For map hosting, tell me whether you prefer a hosted provider or self-hosting. We can continue development without a transit feed, but cannot honestly label bus routes/schedules as verified nationwide until that source work is complete.
