# APSRTC 2.0 — Project Report

Student prototype · SRM University – AP · December 2026
Not an official APSRTC system. No APSRTC approval, partnership or live integration is claimed.

---

## 1. Inspection findings (Phase 1)

| Input | Finding |
|---|---|
| `apsrtc-main.zip` | Not an application codebase — it is the **reclaim.city community GTFS dataset** of the APSRTC network (ODbL 1.0): 11,132 stops, 54,426 services, 5,095 corridors, 11,631 road shapes, one week of GPS punctuality, depot fleet counts, GTFS-Realtime samples, Python build tools. No existing web code to preserve, so the platform was built from scratch on top of this data. |
| Data quality | 76 services had no published start/end time (skipped), 322 intermediate stop times were missing (linearly interpolated, reported in `import_report.json`), 2 stops fall outside the AP bounding box, 592 corridors have service type "OTHER" (shown honestly as "Category not specified"). No passenger, Aadhaar or confidential data is present; the dataset states that no driver data is included. |
| Reference screenshots | Used for structure only (search-results layout, seat panel, digital ticket, chat widget, tourism imagery). No layouts, logos or photos were copied; the APSRTC emblem was **not** reproduced — an original "wheel" brand mark is used. |
| Official sites | apsrtconline.in FAQ (Digital PwD Bus Pass, contacts 149 / 0866-2570005, online.support@apsrtconline.in, Mana Mitra 9552300009) and apsrtc.ap.gov.in "How to Cancel" (cancellation slabs) were consulted and cited in the UI. The logistics portal could not be fetched automatically; its navigation list from the brief was used. |

### Theme decision
Deep red **#B71C2C** (primary actions, brand) + navy **#183153** (structure, headers) on **#F5F7FA**, with the emblem's gold **#F2B705** used sparingly for highlights. Red is APSRTC's recognisable identity for officials; navy gives a calm public-sector feel and keeps red from overwhelming passengers. Contrast of all text/background pairs meets WCAG AA.

## 2. Feature completion

| # | Area | Status | Notes |
|---|---|---|---|
| 1 | Homepage (16 sections) | Done | Hero with real network artwork, search card, quick tiles, announcements, round-trip band, popular routes (dataset), women's info, bus pass, timetable/tracking, Mitra, cargo, tourism, services, gallery, FAQ, app info, contact, footer |
| 2 | Navigation & language | Done | Grouped header + mobile drawer, EN / తెలుగు / हिन्दी for navigation and key headings |
| 3 | Search & results | Done | Real services between any two of 8,495 places; filters (type, time bucket, AC, reservable, seats), sorting, ±3-day date strip, typical delay badges |
| 4 | Seat selection | Done | 2+2 / 2+3 layouts, booked/selected/available, boarding & dropping point choice re-prices the leg |
| 5 | Guest & registered booking | Done | Guest needs only mobile; signed-in bookings go to history and can use the wallet |
| 6 | Round trip & discount | Done | Onward → return → passengers → payment; 10% return-base-fare rule, admin-configurable, shown with conditions |
| 7 | Payment simulation | Done | UPI, credit, debit, net banking, e-Wallet (full or partial); simulated failure; never collects CVV/PIN/passwords |
| 8 | Demo ticket | Done | PNR, ticket no., legs, passengers, seats, fare, verified-decodable QR, "DEMO ONLY – NOT VALID FOR TRAVEL", print/PDF |
| 9 | Ticket / transaction / service status | Done | Confirmed, waiting list, cancelled, partial, failed transaction, invalid enquiry |
| 10 | Cancellation & refund | Done | Partial/full, published slabs, refund to source or wallet, refund status; no guaranteed timelines |
| 11 | Track service | Done | By number or route; road-geometry map (OSM/Leaflet online, offline schematic fallback), stop list, playback slider, "DEMO TRACKING – SIMULATED LOCATION" |
| 12 | Timetable | Done | City / long-distance / all, origin, destination, category, time window, service no., paginated, stop-list modal |
| 13 | Gallery | Done | Categories, grid, lightbox, captions; dataset visualisations + original illustrations; admin upload of authorised photos |
| 14 | e-Wallet | Done | Balance, add money, history, wallet & split payments, refund credit, configurable cashback |
| 15 | Women's Travel Information | Done | Exactly five categories, Aadhaar note, homepage banner, FAQs, EN/TE/HI via Mitra; no booking, deductions, Aadhaar collection or admin benefit module |
| 16 | Digital Bus Pass Information | Done | Separate page from verified FAQ facts, QR concept illustration, no SADAREM collection or integration |
| 17 | Logistics portal | Done | Home, Business Booking, Track AWB, Business Tracking, Business Login, Forgot Password, Cargo Enquiry, Help |
| 18 | Grievance | Done | Official-style form, validation, GRV reference, status timeline; admin status/notes/public response/reports |
| 19 | APSRTC Mitra | Done | EN/TE/HI, suggestions, typing indicator, voice input (Web Speech), read-aloud, floating + full page; dataset route answers, PNR/AWB lookups, KB fallback, optional grounded AI provider |
| 20 | Tourism Explorer | Done | 8 destinations, search & tag filters, detail pages with attractions, nearest dataset stops and real dataset connections from hub towns |
| 21 | My Account | Done | Register, login, forgot/reset (demo code), profile, bookings, cancellations, wallet, notifications, password change |
| 22 | FAQ, Contact, About, Privacy, Terms | Done | Contacts carry sources; unverified ones are marked placeholders; app links marked "pending verification" |
| 23 | Admin dashboard | Done | 31 modules, RBAC, search/filter/sort/pagination, CRUD, CSV export, charts, audit log |
| 24 | Security | Done | See §6 |

## 3. Architecture & folder structure

```
apsrtc2/
├─ server/                  Node.js API (zero runtime dependencies)
│  ├─ index.js              bootstrap: env, DB, dataset, middleware, routes, static hosting
│  ├─ lib/                  app.js (Express-style router), auth.js, security.js, db.js, validate.js, util.js
│  ├─ services/             network.js (dataset engine), booking.js, pricing.js, cargo.js, mitra.js
│  ├─ routes/               public.js, passenger.js, logistics.js, admin.js
│  ├─ seed.js               demo accounts, content and sample records
│  └─ data/                 content.js (editable seed content), network/ (imported dataset), media/, runtime/ (db.json, uploads – generated)
├─ frontend/
│  ├─ src/                  React 19 app: lib/, components/, pages/{passenger,logistics,admin}, styles.css
│  ├─ public/               favicon, network artwork
│  └─ dist/                 pre-built bundle served by the API server
├─ prisma/schema.prisma     PostgreSQL production schema
├─ tools/                   build_network.py (dataset import), render_network_art.py, build-frontend.mjs
├─ tests/                   api.test.mjs (node:test), ui-e2e.cjs (Playwright walkthrough)
└─ docs/PROJECT_REPORT.md
```

**Stack choices.** The brief recommends React + Vite + Tailwind + Express + Prisma/PostgreSQL. To make the official demonstration run on any laptop with nothing but Node.js (no package install, no database server, no internet), the build uses: React 19 (bundled by esbuild instead of Vite), a hand-written CSS design system instead of Tailwind, Lucide icons via react-icons, hand-built SVG charts instead of Recharts, an Express-compatible micro-router on `node:http`, and an embedded JSON document store whose collections mirror `prisma/schema.prisma`. The Prisma schema is the migration path to PostgreSQL for a pilot.

## 4. Database schema (summary)

Full definitions: `prisma/schema.prisma`. Entities and key relations:

- **User** 1–1 **Wallet** 1–n **WalletTransaction**; User 1–n **Booking**, **Notification**
- **Staff** (role: super_admin · operations · support · logistics · content)
- **BusCategory** 1–n **Bus** 1–n **Schedule** n–1 **Trip**
- **Route** 1–n **Trip** 1–n **TripStop** n–1 **BusStop** (imported from the dataset)
- **Booking** 1–n **BookingLeg**, 1–n **BookingPassenger** 1–n **Seat** (unique on trip + date + seat number to prevent double booking), 1–n **PaymentTransaction**, 1–1 **DemoTicket**, 1–n **Cancellation** 1–1 **Refund**
- **Grievance** (notes + status history), **CargoBusiness** 1–n **CargoShipment** 1–n **CargoPackage**, **AWBTrackingEvent**
- **TourismDestination**, **GalleryImage**, **AIKnowledgeEntry** (EN/TE/HI), **AuditLog**
- Indexes on mobile numbers, PNR/AWB/reference numbers, trip + journey date, status fields and timestamps.

## 5. API reference

All responses are JSON. State-changing calls need the `X-CSRF-Token` header (value of the `csrf_token` cookie). Errors: `{ error, details }` with 4xx/5xx codes; validation errors are 422 with per-field `details`.

**Public / passenger**

| Method & path | Purpose |
|---|---|
| GET `/api/health` | Status, dataset summary, Mitra provider |
| GET `/api/places?q=` | Place autocomplete (dataset) |
| GET `/api/search?from&to&date` | Services between places with demo fare and seat availability |
| GET `/api/seatmap?serviceId&date&fromSeq&toSeq` | Seat layout, booked seats, boarding/dropping points |
| POST `/api/bookings/quote` | Fare breakdown for 1–2 legs (return discount) |
| POST `/api/bookings` | Create pending booking (seat hold) — guest or signed-in |
| GET `/api/bookings/:pnr?key=|mobile=` | Booking details (owner, access key or mobile) |
| POST `/api/bookings/:pnr/pay` | Simulated payment (method, walletAmount, simulateFailure) |
| GET `/api/status/ticket?pnr&mobile` · `/api/status/transaction?txn&mobile` · `/api/status/service?number&date` | Status enquiries |
| POST `/api/cancel/lookup` · `/api/cancel/preview` · `/api/cancel/confirm`; GET `/api/refunds/status` | Cancellation & refunds |
| GET `/api/timetable?kind&from&to&type&after&before&q&page` | Timetable search |
| GET `/api/track/find?number=` · `/api/track/service/:id?at=` | Tracking (simulated position) |
| GET `/api/grievances/types`; POST `/api/grievances`; GET `/api/grievances/status?ref&mobile` | Grievances |
| GET `/api/content/home` · `/api/content/list/:faqs|gallery|categories|announcements` · `/api/content/page/:women|buspass|contacts` · `/api/settings/public` | Content |
| GET `/api/tourism` · `/api/tourism/:id` | Tourism with dataset connections |
| POST `/api/mitra/chat`; GET `/api/mitra/suggestions?lang=` | APSRTC Mitra |
| POST `/api/auth/register|login|logout|forgot|reset`; GET `/api/auth/me` | Passenger auth |
| PUT `/api/account/profile|password`; GET `/api/account/bookings|cancellations|notifications` | Account |
| GET `/api/wallet`; POST `/api/wallet/topup` | Wallet (demo) |
| GET `/api/demo/showcase` | Sample PNRs/AWBs for demonstrations (disable with `DEMO_MODE=false`) |

**Logistics**

| Method & path | Purpose |
|---|---|
| POST `/api/logistics/auth/login|logout|forgot|reset`; GET `/api/logistics/auth/me` | Business auth |
| POST `/api/logistics/quote` | Sample-rate quotation (chargeable weight, distance slab) |
| POST `/api/logistics/bookings` | Book consignment, generate AWB (business) |
| GET `/api/logistics/shipments?status&q&from&to&page&format=csv` · `/api/logistics/shipments/:awb` | Business dashboard & reports |
| GET `/api/logistics/track/:awb` | Public tracking (no personal data) |
| POST `/api/logistics/enquiries` | Cargo enquiry |

**Admin** (staff session; permissions enforced server-side per module)

| Method & path | Purpose |
|---|---|
| POST `/api/admin/auth/login|logout`; GET `/api/admin/auth/me` · `/api/admin/meta` | Auth and module list for the role |
| GET `/api/admin/r/:module?q&f_<field>&sort&dir&page&format=csv` · `/api/admin/r/:module/:id` | Generic list / detail / export |
| POST · PUT · DELETE `/api/admin/r/:module[/:id]` | Generic CRUD (writable modules) |
| GET `/api/admin/dashboard` · `/api/admin/insights` · `/api/admin/reports/:type?from&to&format=csv` | Analytics & reports |
| POST `/api/admin/grievances/:id/status` · `/api/admin/shipments` · `/api/admin/shipments/:id/event` · `/api/admin/refunds/:id/process` · `/api/admin/businesses/:id/reset-password` · `/api/admin/notifications/broadcast` · `/api/admin/gallery/upload` | Workflow actions |
| GET · PUT `/api/admin/pages/:women|buspass`; GET · PUT `/api/admin/settings`; POST `/api/admin/settings/reset` | Content pages & settings |

**Admin modules vs. brief (28 required → 31 delivered):** Dashboard · Passenger management · Buses (sample fleet) · Bus categories · Routes · Bus stops · Trips/services · Schedules · Bookings · Ticket status · Cancellations · Refunds · Wallet · Gallery · Timetable · Grievances · Shipments & AWB (cargo + AWB tracking) · Business accounts · Customer enquiries · Tourism · Digital Bus Pass content · Women's Travel content · Mitra knowledge base · FAQs · Announcements & notifications · Reports & analytics · Users & roles · Audit logs · System settings · plus Network insights and Service status alerts.

## 6. Security & privacy

- Passwords: scrypt (N=16384) with per-user salt; timing-safe comparison; strength rules.
- Sessions: HMAC-SHA256 signed tokens in HttpOnly, SameSite cookies, separate cookie per portal; 4-hour admin sessions; `COOKIE_SECURE` for HTTPS.
- CSRF: double-submit token on every POST/PUT/PATCH/DELETE.
- Authorisation: role → module access map enforced on every admin endpoint; logistics data scoped to the signed-in business; bookings visible only to owner, access key or matching mobile.
- Validation: schema validation of every body/query; HTML stripped; enum/regex checks; upload type checked by magic bytes and size.
- No SQL is used (no injection surface); the Prisma target uses parameterised queries.
- Rate limiting on auth, status lookups, booking, payment, cancellation, grievance, Mitra and globally.
- Headers: CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy.
- Data minimisation & masking: no CVV/PIN/bank passwords, no Aadhaar or SADAREM data ever requested; mobile/email masked for admin roles that don't need them; public AWB tracking shows no names or numbers; every admin view of personal records, export, update and login is audit-logged.
- Secrets only from environment / `.env` (`.env` and runtime data are git-ignored).

## 7. Testing results

**Automated API suite** — `npm test` (node:test, starts an isolated server with a temp data directory): **10 / 10 passed**

1. Health & dataset load (54,350 services) 2. CSRF rejection 3. Search with demo fares 4. Guest booking → seat-hold conflict (409) → payment → ticket status → wrong-mobile rejection → partial cancellation & refund 5. Round trip with return discount + wallet payment + cashback arithmetic 6. Simulated failed transaction status 7. Grievance submit/track 8. Logistics auth, booking, AWB format, public tracking hides personal data 9. Mitra Telugu route answer from dataset + Hindi FAQ match 10. RBAC (logistics cannot read bookings, operations sees masked mobiles and cannot open settings), CSV report, audit trail

**UI walkthrough** — `tests/ui-e2e.cjs` (Playwright, Chromium, 1366×900 and iPhone 13): full guest booking through seat selection, passenger form, payment and ticket; status samples; Mitra in Telugu; passenger login, wallet, cancellation preview; logistics login, dashboard, booking form, AWB tracking; admin login and **every one of the 31 admin modules**; mobile pages checked for horizontal overflow. Result: **all steps passed, no JavaScript errors** (only blocked external font/map requests in the offline test sandbox).

**Other checks** — QR codes verified by decoding with OpenCV (versions 1–13, incl. Telugu text); frontend bundle 194 KB entry + lazy chunks.

## 8. Known limitations

- Timetables are from a community dataset (Nov 2026) built from the public Live Track app; one "daily" calendar — non-daily services are not distinguished. Not an official timetable.
- Fares, seat occupancy, payment, wallet, cashback, refunds, cargo rates and GPS positions are simulations. 592 corridors lack a service category in the dataset.
- Vennela, Dolphin Cruise, Night Rider and Star Liner do not appear in the imported dataset; their pages say so.
- Embedded JSON storage is single-process and suited to demonstrations; use the PostgreSQL schema for any pilot.
- Map tiles and web fonts need internet; offline, the app falls back to a schematic map and system fonts (Nirmala UI on Windows for Telugu/Hindi).
- Voice input depends on browser support (Chrome/Edge); Telugu speech recognition quality varies.
- UI translation covers navigation, hero and Mitra; long-form pages are English with Telugu/Hindi answers available through Mitra.
- Official mobile-app store links and a cargo helpline number are left as clearly marked placeholders pending verification.
- Gallery uses dataset visualisations and original illustrations; authorised APSRTC photographs should be uploaded via Admin → Gallery.

## 9. Integrations that require APSRTC authorisation

| Integration | Replaces |
|---|---|
| OPRS reservation & inventory APIs | Dataset search + simulated seats/fares |
| Official tariff tables & concessions | Demo per-km fare rules |
| Payment gateway (PCI-DSS hosted page) & refund APIs | Payment/refund simulation |
| Official APSRTC e-Wallet | Demo wallet |
| Live GPS / Live Track feed (GTFS-RT) | Timetable-based simulated position |
| Official timetable service | Community GTFS dataset |
| APSRTC Logistics booking/tracking network | Demo cargo records and sample rates |
| SADAREM / Divyanga Shakthi pass system | Information page only (intentionally not integrated) |
| SMS / email gateway, DLT templates | In-app notifications, demo reset codes |
| Grievance redressal system | Prototype grievance records |
| Authorised branding and photographs | Original brand mark and illustrations |

## 10. Demonstration walkthrough (≈15 minutes)

Before the meeting: `node server/index.js --reseed --seed-only`, then `node server/index.js`; open `http://localhost:4000` in Chrome; keep a second tab on `/admin`. Internet is optional (adds map tiles and web fonts).

1. **Positioning (Home)** — point out the prototype banner, red/navy identity, the hero artwork drawn from 54,350 real services, and language switch to తెలుగు.
2. **Modernised booking** — From *Vijayawada* to *Tirupati*, tomorrow, 2 passengers → filters (Super Luxury, after 6 PM) and sorting → *Select seats* → change boarding point to show re-pricing → choose two seats.
3. **Guest booking** — continue without login, fill passengers, show validation, pay by UPI → QR e-ticket marked "DEMO ONLY – NOT VALID FOR TRAVEL" → print preview.
4. **Round trip** — Round trip Visakhapatnam ⇄ Vijayawada → onward then return selection → summary shows separate legs and the 10% return discount line with its conditions.
5. **Ticket enquiry** — Ticket Status → click the *Waiting list*, *Failed*, *Cancelled* samples; Transaction and Service tabs.
6. **Cancellation** — Cancel Ticket → *Confirmed* sample → select one passenger → refund preview from the published slabs → confirm → refund status.
7. **Timetable & tracking** — TimeTable (city vs long-distance) → open a service → Track → move the playback slider; note the "DEMO TRACKING – SIMULATED LOCATION" label and typical-delay data.
8. **Wallet** — sign in as `ravi@apsrtc2.demo` → add ₹500 → history → pay a booking with the wallet to show cashback.
9. **Cargo & logistics** — `/logistics` → Business Login (demo) → Business Booking with two package lines → Calculate (volumetric weight) → AWB → Track AWB → Business Tracking with filters and CSV report.
10. **Grievance** — submit a grievance → reference number → (admin) update status with a public response → back on the passenger side, the timeline shows the update.
11. **Information pages** — Gallery categories & lightbox; About → bus categories with dataset counts.
12. **Women's Travel Information** — exactly five categories, Aadhaar note, advisory; stress that no booking/Aadhaar collection exists.
13. **Digital Bus Pass** — separate page, SADAREM/QR explanation from the official FAQ, no data collection.
14. **APSRTC Mitra** — ask "విజయవాడ నుండి తిరుపతి బస్సులు" (answered from the dataset), switch to हिन्दी and ask about the bus pass, try the microphone and read-aloud.
15. **Tourism** — Tourism Explorer → Araku Valley → real services from Visakhapatnam to Araku stops.
16. **Admin & backend** — log in as Super admin: dashboard, Network insights (punctuality by type and depot — useful for operations), Reports CSV, Settings (change return discount live), Audit logs. Log in as *Logistics* to show role-based access denying Bookings. Close with the architecture, security list and §9 integrations.

Clearly distinguish during the talk: **existing APSRTC services represented** (booking, status, cancellation, timetable, tracking, wallet, gallery, grievance, logistics, passes), **new proposals** (round-trip planner, Mitra, tourism explorer, punctuality insights, unified admin), **simulated features** (payments, fares, seats, GPS, refunds, cargo), and **integrations needing authorisation** (§9).

---

**Sources consulted:** apsrtconline.in FAQ (https://www.apsrtconline.in/oprs-web/home/faq.do); APSRTC "How to Cancel" (https://apsrtc.ap.gov.in/How_to_Cancel.php); reclaim.city APSRTC dataset (https://github.com/reclaimchennai/apsrtc, ODbL 1.0); Wikipedia — Andhra Pradesh State Road Transport Corporation (fleet/depot figures, March 2025); © OpenStreetMap contributors (map tiles).
