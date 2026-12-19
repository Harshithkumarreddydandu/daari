# Daari identity

A continuous rounded lowercase **d** suggests a route; a lime dot marks the destination. Forest green `#183f35`, soft white `#f3f6f1` and lime `#ddf5a1` match the app UI. The symbol remains separate from the wordmark so launcher icons stay legible at small sizes.

Editable vector master: `daari-mark.svg`. Rounded web export: `icon.svg`. Full-resolution native PNG: `mobile/assets/brand/app-icon.png` (1024 × 1024). Native adaptive foreground and monochrome variants preserve transparency; notification artwork is white with transparency. App/header styling lives in `mobile/src/Brand.tsx`.

Run `npm run build:brand` at the project root to regenerate the seven PNG assets from the vector master. Then run `npm run build` for the website, or rebuild the native APK. Android uses separate legacy, adaptive and themed-icon resources; the native clean-build script includes the assets directory. The splash screen uses the same mark on forest green. iOS icon configuration is included; this branding iteration was built and visually checked on Android only.

The mark was authored directly as SVG and rasterized with resvg. No external image generator or stock artwork was used.

Validation: clean Android 0.2.1 build (versionCode 3), APK signature and 16 KiB alignment passed. Installed over the earlier APK; launcher and header were visually inspected. Cold-launch recording confirmed the matching forest-green splash and transition into the app. TypeScript and four desktop/mobile web install/layout checks passed. Evidence: `mobile/test-results/logo-review/`.
