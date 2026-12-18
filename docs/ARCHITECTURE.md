# System Architecture and Database Design

**Hyperlocal Multi-Shop Shopping and Delivery Platform (working title)**

Version 1.0 | 17 December 2026 | Status: draft for owner approval

This document fixes the technology choices, system structure, data model, state machines and safety mechanisms. Version numbers, hosting prices and free-tier limits change often; items marked VERIFY must be checked against current provider documentation during Phase 0 before any commitment.

## 1. Design principles

1. **One backend owns all rules.** Web and mobile apps are thin clients; they never compute prices, fees, eligibility or money.
2. **Boring, well-known technology.** Chosen for reliability, large communities and AI-agent familiarity.
3. **PostgreSQL is the source of truth.** Constraints, transactions and row locks protect stock, assignment and the ledger.
4. **Everything that can change is a setting;** every sensitive action is audited.
5. **Swappable edges:** maps, email, push and (later) payments sit behind interfaces.
6. **Small first, scalable later:** a modular monolith, not microservices.

## 2. Technology decisions

| Layer | Choice | Reason | Alternatives rejected |
| --- | --- | --- | --- |
| Language | TypeScript everywhere | One language across API, web and mobile; shared types and validation | Mixed stacks double the review burden |
| Backend | NestJS (Node.js LTS) modular monolith | Enforced module structure, guards and dependency injection keep agent-written code consistent | Express alone (structure drifts); microservices (needless complexity) |
| Database | PostgreSQL with PostGIS | Transactions, row locking, geography queries, mature backups | MongoDB (weak for ledger and constraints) |
| ORM and migrations | Prisma; raw SQL for geo queries and locking | Widest tooling, typed queries, versioned migrations | Hand-written SQL only (slower to build) |
| Background jobs | pg-boss (queue stored in Postgres) | No extra server such as Redis at launch; transactional with the data | Redis and BullMQ (add later if load demands) |
| Validation | Zod schemas shared between API and clients | One definition of every payload | Duplicated validation |
| Web apps | Next.js (React) with next-intl | Customer site, shop dashboard and admin in one framework; Bengali and English routing; installable web app for customers | Separate SPAs |
| Mobile apps | React Native with Expo (development builds), three apps: customer, shop, rider | Shares logic with web; native notification channels and background tasks; one Android build pipeline | Native Kotlin (slower, two skill sets); PWA only for shops (unreliable alerts) |
| Realtime | Firebase Cloud Messaging push plus short polling or server-sent events | Free push; simple; reliable enough for status updates | WebSocket cluster (later) |
| Auth | Backend-managed: Google ID token verification, email one-time codes, short-lived JWT access tokens, rotating refresh tokens | No SMS cost; full control of roles, holds and device records | Third-party auth lock-in |
| Email | Transactional provider behind an interface (candidates: Amazon SES in Mumbai, Brevo, Resend) VERIFY free tiers and sender requirements | Sign-in codes and receipts; deliverability needs a proper sender domain | Sending from a personal Gmail account (limits, spam) |
| Maps | Interface with geocode, reverse geocode, route distance and time; provider chosen after the route test (Google Maps Platform, or OpenStreetMap data through a routing engine such as OSRM, GraphHopper or openrouteservice) | See section 10 | Hard-wiring one provider |
| Files | S3-compatible private object storage, signed URLs | Identity documents and product images; no public buckets for documents | Files on the app server |
| Monorepo | pnpm workspaces and Turborepo | Shared packages, one CI pipeline | Separate repositories |
| Testing | Vitest or Jest, Supertest, Playwright (web end to end), Maestro or Detox (mobile smoke) | Covers rules, API and screens | Manual testing only |
| Observability | Structured JSON logs, Sentry-class error tracking, uptime checks, database metrics VERIFY provider and cost | Find faults before customers do | Console logs only |
| Hosting | One India region (AWS Mumbai or DigitalOcean Bangalore are the starting candidates; VERIFY price and free credits). Docker containers, managed PostgreSQL with point-in-time recovery if budget allows, otherwise a VPS with automated dumps to storage at a different provider | Low latency for users; simple operations | Multi-region (not needed) |
| CI and source | GitHub with Actions: lint, type check, tests, migration check, dependency audit on every pull request | Automated gatekeeping | Unchecked merges |

## 3. System overview

```
Customer web (Next.js)   Shop dashboard (Next.js)   Admin (Next.js)
Customer app   Shop app   Rider app  (Expo / React Native)
              |   HTTPS + JWT   |
        NestJS API (modules, guards, validation)
   |        |         |           |            |
 Postgres  pg-boss   Object     Maps layer    Push (FCM) and
 + PostGIS  jobs     storage    (swappable)   Email layer
```

The API and the job worker are the same codebase started in two modes (web server and worker), so timers, reassignment and payout runs survive restarts because their state lives in the database.

## 4. Repository layout

```
/apps/api            NestJS API and worker
/apps/web            Next.js: customer site, /shop dashboard, /admin
/apps/customer-app   Expo app
/apps/shop-app       Expo app
/apps/rider-app      Expo app
/packages/shared     Zod schemas, types, enums, status machines
/packages/api-client Typed API client
/packages/i18n       Bengali and English message files
/docs                PRD, rules, architecture, decision log, progress record
```

## 5. Backend modules

auth, users, devices, customers, addresses, shops, shop-documents, riders, catalog, listings, price-requests, maps, quotes, orders, assignment, delivery, cash, ledger, payouts, adjustments, reports (problem reports), ratings, fraud, notifications, settings, audit, admin-queues, health. Each module owns its tables and exposes services; other modules call services, never each other’s tables.

## 6. Data model

All tables have id (UUID), created\_at, updated\_at. Money columns end in \_paise (bigint). Timestamps are UTC. Enums are database enums or checked text. Foreign keys everywhere.

**Identity and access**

- users(id, email unique, phone, name, language, status Active/Held/Suspended, hold\_reason)
- auth\_identities(user\_id, provider google/email, provider\_subject)
- user\_roles(user\_id, role CUSTOMER/SHOP\_OWNER/SHOP\_STAFF/RIDER/ADMIN, admin\_role nullable, shop\_id nullable)
- sessions(user\_id, device\_id, refresh\_hash, expires\_at, revoked\_at)
- devices(user\_id, platform, push\_token, app, last\_seen\_at)
- email\_codes(email, code\_hash, expires\_at, attempts, consumed\_at)
- admin\_totp(user\_id, secret\_encrypted, enabled\_at)

**Customers**

- customer\_profiles(user\_id, phone\_unique, trust\_level, delivered\_count, failed\_count\_30d, late\_cancel\_count\_30d, hold\_until)
- addresses(id, user\_id, label, location geography(Point), landmark, line1, is\_default, soft-deleted)

**Shops**

- shops(id, name\_bn, name\_en, category\_set, location geography(Point), landmark, address, status Draft/Pending/Active/Suspended, delivery\_pref SELF/PLATFORM/EITHER, accepting\_orders, last\_heartbeat\_at, fssai\_no, payout\_method, payout\_ref)
- shop\_documents(shop\_id, type, storage\_key, number\_masked, verified\_by, verified\_at)
- shop\_hours(shop\_id, weekday, open\_time, close\_time)
- shop\_staff(shop\_id, user\_id, permissions)
- shop\_reliability\_events(shop\_id, type, order\_id, at)

**Catalog and listings**

- categories(id, parent\_id, name\_bn, name\_en, rules JSON: verification set, cancel cut-off, dispatch trigger, prep default)
- catalog\_products(id, category\_id, name\_bn, name\_en, brand, keywords, image\_key, status)
- catalog\_variants(id, product\_id, pack\_label\_bn, pack\_label\_en, unit, mrp\_paise, barcode nullable)
- shop\_listings(id, shop\_id, variant\_id, price\_paise, price\_version, status, in\_stock, stock\_qty nullable, reserved\_qty, max\_per\_order) unique(shop\_id, variant\_id)
- price\_requests(id, listing\_id, proposed\_paise, final\_paise, status, requested\_by, decided\_by, reason, decided\_at)
- product\_requests(shop\_id, details JSON, status, decided\_by)

**Quotes and orders**

- quotes(id, user\_id, address\_id, total\_paise, expires\_at, status) with quote\_lines and quote\_allocations(shop\_id, listing\_id, price\_paise, price\_version, qty, fee\_paise, distance\_m)
- orders(id, user\_id, address\_snapshot JSON, items\_total\_paise, fees\_total\_paise, payable\_total\_paise, absorbed\_paise, payment\_method COD, idempotency\_key unique, delivery\_code\_hash, status derived)
- sub\_orders(id, order\_id, shop\_id, status, expires\_at, delivery\_mode, prep\_minutes, items\_total\_paise, delivery\_fee\_paise, commission\_bps, replaced\_by\_id, reject\_reason, accepted\_at, delivered\_at)
- sub\_order\_items(id, sub\_order\_id, listing\_id, variant\_id, name\_snapshot, pack\_snapshot, price\_paise, qty, status)
- order\_status\_history(entity, entity\_id, from\_status, to\_status, actor, reason, at)
- customer\_approvals(order\_id, delta\_paise, expires\_at, decision)

**Delivery and cash**

- riders(user\_id, status, vehicle\_type, online, active\_jobs, cash\_balance\_paise cached, suspended)
- rider\_documents(rider\_id, type, storage\_key, number\_masked, verified\_by)
- delivery\_jobs(id, sub\_order\_id unique, status OPEN/ASSIGNED/PICKED\_UP/DELIVERED/FAILED/CANCELLED/RETURNED, rider\_id, opened\_at, assigned\_at, fail\_reason)
- job\_offers(job\_id, rider\_id, offered\_at, seen\_at, outcome)
- cash\_collections(id, rider\_id or shop\_id, sub\_order\_id, amount\_paise, owed\_paise, allocated\_paise, collected\_at)
- rider\_deposits(id, rider\_id, amount\_paise, method, reference, status, confirmed\_by) and deposit\_allocations(deposit\_id, collection\_id, amount\_paise)

**Money**

- ledger\_entries(id, account\_type SHOP/RIDER/PLATFORM, account\_id, sub\_order\_id nullable, type, amount\_paise signed, ref\_type, ref\_id, actor, created\_at) append-only enforced by database permissions and a trigger that blocks update and delete
- shop\_dues(shop\_id, sub\_order\_id, amount\_paise, settled\_by\_payout\_id)
- payouts(id, shop\_id, run\_date, gross, dues, net, status Draft/Approved/Paid, approved\_by, second\_approved\_by, transfer\_ref) and payout\_lines(payout\_id, ledger\_entry\_id unique)
- adjustments(id, target, amount\_paise, reason\_code, note, created\_by, approved\_by)

**Trust and platform**

- problem\_reports(sub\_order\_id, type, status, resolution, resolved\_by)
- ratings(sub\_order\_id unique, stars)
- fraud\_flags(subject\_type, subject\_id, rule, detail, resolved\_by)
- service\_areas(id, name, polygon geography, active)
- distance\_cache(origin\_cell, shop\_id, provider, road\_m, road\_s, expires\_at)
- settings(key, scope\_type, scope\_id, value JSON, version) and settings\_history
- audit\_logs(actor\_id, action, entity, entity\_id, before JSON, after JSON, ip, at)
- notifications(user\_id, kind, payload, channel, sent\_at, acked\_at)

**Key indexes and constraints:** GIST index on shop and address locations; unique(shop\_id, variant\_id); partial indexes on open sub\_orders by expires\_at and open delivery jobs; check constraints that reserved\_qty >= 0 and price\_paise <= variant mrp\_paise (enforced at approval in code and by trigger); unique(order idempotency\_key); unique payout line per ledger entry.

## 7. State machines

**Sub-order:** PENDING\_SHOP\_ACCEPTANCE -> ACCEPTED -> PREPARING -> READY -> (AWAITING\_RIDER -> RIDER\_ASSIGNED ->) OUT\_FOR\_DELIVERY -> DELIVERED. Side exits: REJECTED, TIMED\_OUT (both create a replacement via replaced\_by\_id), CANCELLED\_BY\_CUSTOMER, CANCELLED\_BY\_SHOP, CANCELLED\_BY\_ADMIN, DELIVERY\_FAILED, UNFULFILLABLE.

**Delivery job:** OPEN -> ASSIGNED -> PICKED\_UP -> DELIVERED, or FAILED -> RETURNED, or CANCELLED. OPEN may return to the shop as a fallback.

Transitions are defined once in packages/shared as a table of allowed moves, enforced in one service function, and every move writes a history row. Illegal moves throw. Tests assert every allowed and every forbidden transition.

## 8. Concurrency, idempotency and timers

- **Acceptance:** `UPDATE sub_orders SET status='ACCEPTED' WHERE id=$1 AND status='PENDING_SHOP_ACCEPTANCE' AND expires_at > now() RETURNING *`. Zero rows means someone else won or time ran out.
- **Rider first-accept:** the same pattern on delivery\_jobs where status is OPEN.
- **Stock reservation:** `UPDATE shop_listings SET reserved_qty = reserved_qty + $q WHERE id=$1 AND in_stock AND (stock_qty IS NULL OR stock_qty - reserved_qty >= $q)` inside the order transaction.
- **Ordering of locks:** lock listings in ID order to avoid deadlocks.
- **Timers:** each timeout is a pg-boss job scheduled in the same transaction as the state change. Job handlers re-check the current state before acting, so duplicates and restarts are harmless. A sweeper job every minute catches any expired item that was missed.
- **Idempotency:** order placement, deposits, payouts and adjustments require an idempotency key stored with a unique constraint.
- **Payouts:** a run takes an advisory lock and uses the unique payout-line constraint, so two runs cannot pay the same entry.
- **Ledger writes** happen inside the same transaction as the business change that causes them.

## 9. Notifications and order alerts

- Shop and rider apps use FCM data messages with high priority and a dedicated Android channel (maximum importance, custom loud sound). Use Expo development builds, not Expo Go.
- The server, not the phone, repeats the alert every 30 seconds until the sub-order is answered, because a killed app cannot run its own timers.
- The app acknowledges each push; unacknowledged alerts after 60 seconds raise an unreachable flag and an admin alert.
- The shop app sends a heartbeat every 30 seconds while open; the server marks it offline after 90 seconds. The app guides the owner through battery-optimisation and notification settings and has a test-alert button.
- Customers get in-app status (polling every 10 to 15 seconds while the order screen is open, or server-sent events), plus push and email.

## 10. Maps layer

Interface: geocode(text), reverseGeocode(point), routeMatrix(origin, destinations) returning metres and seconds, and a deep-link builder for navigation apps. Rules: straight-line filter first (lossless, because road distance is never shorter); at most 15 lookups per quote; cache results by a roughly 50-metre origin cell and shop for 90 days; record provider and latency on every call; on provider failure fall back to straight-line distance multiplied by a configurable detour factor and flag the quote as estimated; never expose provider keys to clients (server proxy for geocoding, restricted keys for map tiles). Map display in apps uses a tile source chosen with the provider; the free public OpenStreetMap tile servers must not be used for production traffic.

## 11. Security

- JWT access tokens of 15 minutes; refresh tokens rotated and stored hashed per device; instant revocation on hold or suspension.
- Email codes: 6 digits, hashed, 10-minute expiry, 5 attempts, per-email and per-IP rate limits.
- Authorisation: role guards plus ownership checks inside services (a shop owner can only touch rows with their shop\_id; a rider only their jobs). Tests try cross-tenant access on every endpoint.
- All input validated by Zod; output filtered through response DTOs so internal fields never leak.
- Rate limiting, secure headers, CORS allow-list, CSRF protection for cookie sessions, parameterised queries only.
- Secrets in environment variables or a secrets manager; none in the repository; separate keys for development, staging and production.
- Identity documents: private bucket, server-side encryption, short-lived signed URLs, masked numbers only in the database, every view audit-logged.
- Admin: mandatory TOTP, least-privilege admin roles, second approver on large payouts and adjustments, no shared accounts.
- Logs exclude phone numbers, tokens and document data. Dependency and container scanning in CI. An independent review of auth, ledger, payout and assignment code before launch.

## 12. Internationalisation

No user-visible text in code; message files per language with ICU-style plurals; Bengali font bundled with the apps; longer Bengali strings tested in every layout; server-generated notifications and emails templated per language; search handles Bengali script and common transliterations; numerals shown in Western digits by default.

## 13. Environments, backups and release

- Environments: local, staging (mirror of production with test data), production. Production data is never copied to local machines.
- Migrations run automatically in CI against a scratch database; destructive migrations need a two-step release.
- Backups: daily full backup plus continuous log archive if the host supports it; offsite copy at a second provider; monthly restore drill with the result recorded. Targets: 1 hour data loss, 4 hours downtime.
- Release: staging first, smoke tests, then production; Android builds through the Play Console internal and closed testing tracks before public release; web releases can be rolled back by redeploying the previous image.

## 14. Quality gates

A task is done only when: code reviewed against the acceptance criteria; unit and integration tests pass in CI; money, assignment and permission rules have tests that fail when the rule is broken; migrations apply cleanly from an empty database; no secrets, console logs of personal data or hardcoded business values; the progress record is updated. Load tests (for example 50 concurrent quotes and 20 concurrent orders on the pilot hardware) run before the pilot.

## 15. Capacity and cost approach

Pilot load is small: tens of orders per day. One modest application server and one small database instance are enough; the design avoids paid components that are not needed yet (no Redis, no SMS, no payment gateway, no embedded navigation). Expected recurring costs to verify and budget: hosting and database, domain, email sending, error tracking, object storage, and map calls. One-time: Google Play developer registration. The ledger reports the real cost per order so the budget can be adjusted from data.
