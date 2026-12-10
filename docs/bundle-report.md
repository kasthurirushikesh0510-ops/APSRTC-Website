# Frontend Bundle Report

Generated from `esbuild` production builds (`npm run build`, `splitting: true`, ESM format, minified).

## Before (Baseline)

`frontend/dist/assets/` JavaScript and CSS entry/chunk sizes before splitting `widgets.jsx`, `Info.jsx`, and `Services.jsx`:

| Output | Raw KB | Raw Bytes | Primary Modules |
|---|---:|---:|---|
| `app-<hash>.js` (main entry) | 222.86 KB | 228,211 | `main.jsx`, `Layout.jsx`, React/ReactDOM runtime |
| `chunks/leaflet-src-<hash>.js` | 146.27 KB | 149,779 | `leaflet` |
| `chunks/chunk-<hash>.js` (`core/ui/icons`) | 54.50 KB | 55,806 | `core.jsx`, `icons.js`, `ui.jsx` |
| `chunks/Admin-<hash>.js` | 49.49 KB | 50,677 | `pages/admin/Admin.jsx` |
| `chunks/Info-<hash>.js` | 33.45 KB | 34,249 | `pages/passenger/Info.jsx` (all 12 info/legal/help/mitra/tourism pages) |
| `chunks/Booking-<hash>.js` | 33.16 KB | 33,951 | `pages/passenger/Booking.jsx` |
| `chunks/Services-<hash>.js` | 27.41 KB | 28,069 | `pages/passenger/Services.jsx` (TicketStatus, Cancel, Track, Timetable) |
| `chunks/Logistics-<hash>.js` | 24.49 KB | 25,073 | `pages/logistics/Logistics.jsx` |
| `chunks/chunk-<hash>.js` (`widgets` + `qr`) | 21.24 KB | 21,750 | `components/widgets.jsx` (`PlaceInput`, `SeatMap`, `QR`, `Ticket`, `MitraChat`, `MitraFab`, `RouteLine`) + `lib/qr.js` |
| `chunks/chunk-<hash>.js` (`Home`) | 20.30 KB | 20,792 | `pages/passenger/Home.jsx` |
| `chunks/Account-<hash>.js` | 11.95 KB | 12,236 | `pages/passenger/Account.jsx` |
| `chunks/chunk-<hash>.js` (`i18n`) | 8.42 KB | 8,627 | `lib/i18n.jsx` |
| `chunks/chunk-<hash>.js` (`Art`) | 8.09 KB | 8,289 | `components/Art.jsx` |
| `chunks/chunk-<hash>.js` (`Charts`) | 5.06 KB | 5,186 | `components/Charts.jsx` |
| `chunks/chunk-<hash>.js` (`MapView`) | 4.80 KB | 4,918 | `components/MapView.jsx` |
| `chunks/chunk-<hash>.js` (small shared) | 0.67 KB | 687 | esbuild shared helper |
| `app-<hash>.css` | 59.10 KB | 60,518 | `styles.css`, `leaflet.css`, `@fontsource/*` |

**Baseline initial `/` static JS graph (`main.jsx` eager imports):** `app` (222.86 KB) + `core/ui/icons` (54.50 KB) + `widgets + qr` (21.24 KB) + `Home` (20.30 KB) + `i18n` (8.42 KB) + `Art` (8.09 KB) + small shared (0.67 KB) = **336.08 KB** (bundled `MitraChat`, voice/TTS, `SeatMap`, `Ticket`, and `qr.js` on every initial page load).

## After (Code-Split Widgets, Info & Services)

| Output | Raw KB | Raw Bytes | Primary Modules |
|---|---:|---:|---|
| `app-<hash>.js` (main entry) | 223.98 KB | 229,359 | `main.jsx`, `Layout.jsx`, `MitraFab.jsx`, React/ReactDOM runtime |
| `chunks/leaflet-src-<hash>.js` | 146.27 KB | 149,779 | `leaflet` (lazy via `MapView` mount) |
| `chunks/Admin-<hash>.js` | 49.52 KB | 50,710 | `pages/admin/Admin.jsx` |
| `chunks/chunk-<hash>.js` (`core/ui/icons`) | 46.27 KB | 47,379 | `core.jsx`, `icons.js`, `ui.jsx` |
| `chunks/Booking-<hash>.js` | 34.38 KB | 35,200 | `pages/passenger/Booking.jsx`, `components/SeatMap.jsx` |
| `chunks/Logistics-<hash>.js` | 24.50 KB | 25,083 | `pages/logistics/Logistics.jsx` |
| `chunks/chunk-<hash>.js` (`Home` + prefetch) | 22.64 KB | 23,180 | `pages/passenger/Home.jsx`, `lib/prefetch.js`, `routes/loaders.js` |
| `chunks/Account-<hash>.js` | 11.98 KB | 12,269 | `pages/passenger/Account.jsx` |
| `chunks/MitraChat-<hash>.js` | 9.11 KB | 9,333 | `components/MitraChat.jsx` (lazy on click / scroll / `/mitra`) |
| `chunks/chunk-<hash>.js` (`TicketQR` + `qr.js`) | 8.99 KB | 9,208 | `components/TicketQR.jsx`, `lib/qr.js` (Booking & BusPass only) |
| `chunks/chunk-<hash>.js` (shared runtime) | 8.76 KB | 8,975 | shared bundle runtime |
| `chunks/chunk-<hash>.js` (`i18n`) | 8.42 KB | 8,627 | `lib/i18n.jsx` |
| `chunks/chunk-<hash>.js` (`Art`) | 8.09 KB | 8,289 | `components/Art.jsx` |
| `chunks/TicketStatus-<hash>.js` | 7.62 KB | 7,800 | `pages/services/TicketStatus.jsx` |
| `chunks/Cancel-<hash>.js` | 7.59 KB | 7,773 | `pages/services/Cancel.jsx` |
| `chunks/Track-<hash>.js` | 6.69 KB | 6,849 | `pages/services/Track.jsx` |
| `chunks/Tourism-<hash>.js` | 6.57 KB | 6,726 | `pages/info/Tourism.jsx` |
| `chunks/Timetable-<hash>.js` | 5.79 KB | 5,927 | `pages/services/Timetable.jsx` |
| `chunks/Grievance-<hash>.js` | 5.15 KB | 5,270 | `pages/info/Grievance.jsx` |
| `chunks/chunk-<hash>.js` (`Charts`) | 5.06 KB | 5,186 | `components/Charts.jsx` |
| `chunks/chunk-<hash>.js` (`MapView`) | 4.81 KB | 4,925 | `components/MapView.jsx` |
| `chunks/About-<hash>.js` | 4.41 KB | 4,514 | `pages/info/About.jsx` |
| `chunks/Wallet-<hash>.js` | 4.15 KB | 4,246 | `pages/info/Wallet.jsx` |
| `chunks/BusPass-<hash>.js` | 2.77 KB | 2,834 | `pages/info/BusPass.jsx` |
| `chunks/Legal-<hash>.js` | 2.69 KB | 2,750 | `pages/info/Legal.jsx` |
| `chunks/Women-<hash>.js` | 2.38 KB | 2,435 | `pages/info/Women.jsx` |
| `chunks/Gallery-<hash>.js` | 2.31 KB | 2,368 | `pages/info/Gallery.jsx` |
| `chunks/Mitra-<hash>.js` | 2.08 KB | 2,126 | `pages/info/Mitra.jsx` |
| `chunks/chunk-<hash>.js` (`PlaceInput`) | 1.98 KB | 2,024 | `components/PlaceInput.jsx` |
| `chunks/Help-<hash>.js` | 1.97 KB | 2,015 | `pages/info/Help.jsx` |
| `chunks/Contact-<hash>.js` | 1.69 KB | 1,726 | `pages/info/Contact.jsx` |
| `chunks/chunk-<hash>.js` (`services/shared`) | 0.79 KB | 812 | `pages/services/shared.jsx` |
| `chunks/chunk-<hash>.js` (small shared) | 0.67 KB | 687 | esbuild shared helper |
| `chunks/MapView-<hash>.js` (re-export stub) | 0.13 KB | 135 | dynamic stub for `TourismDetail` |
| `app-<hash>.css` | 59.10 KB | 60,518 | `styles.css`, `leaflet.css`, `@fontsource/*` |

## Per-Route Comparison (Eager Initial Load + Route Chunks)

- **Initial `/` load (before interacting/scrolling to inline Mitra):** **336.08 KB -> 320.81 KB** (`app` 223.98 + `core/ui/icons` 46.27 + `Home` 22.64 + `shared runtime` 8.76 + `i18n` 8.42 + `Art` 8.09 + `PlaceInput` 1.98 + `esbuild helper` 0.67; excludes `MitraChat` 9.11 KB, `TicketQR + qr.js` 8.99 KB, and `SeatMap`).
- **`/contact`:** route chunk `33.45 KB` (+ `MapView` `4.80 KB`) -> **`1.69 KB`** (`Contact`; total JS **374.33 KB -> 322.50 KB**, `-51.83 KB`).
- **`/timetable`:** route chunk `27.41 KB` (+ `MapView` `4.80 KB`) -> **`5.79 KB`** (`Timetable`; zero `MapView`/`leaflet`; total JS **368.29 KB -> 326.60 KB**, `-41.69 KB`).
- **`/tourism` (list view):** route chunk `33.45 KB` (+ `MapView` `4.80 KB`) -> **`6.57 KB`** (`Tourism`; `MapView` and `leaflet` only load when entering `/tourism/:id`).
- **`/ticket-status` & `/cancel`:** route chunk `27.41 KB` (+ `MapView` `4.80 KB`) -> **`8.41 KB`** / **`8.38 KB`** (own chunk + `0.79 KB` `services/shared.jsx`).
- **Lighthouse (`--only-categories=performance`, headless Chrome):** `/` unused JS waste `27.4 KB` (`unusedJsBytes: 150` ms), `/contact` unused JS waste `25.1 KB` (`unusedJsBytes: 0` ms).

