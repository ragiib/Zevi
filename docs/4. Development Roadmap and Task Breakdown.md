# Development Roadmap and Task Breakdown

**Hyperlocal Multi-Shop Shopping and Delivery Platform (working title)**

Version 1.0 | 17 December 2026 | Status: draft for owner approval

## 1. How the build works

- **Roles.** The architect (Claude) writes self-contained implementation prompts and reviews results. Antigravity builds. The owner runs prompts, pastes back diffs, test output and screenshots, and approves each task.
- **Unit of work.** One task = one prompt = one branch = one pull request. Tasks are small enough to review in under an hour.
- **Prompt contents (every time).** Objective; project context and relevant files; user experience; business rules cited by ID; validation, error handling and security requirements; what must not change; measurable acceptance criteria; required tests; an instruction to inspect the existing project before editing.
- **Model setting.** Gemini 4 Hydrogen at High for screens, CRUD and wiring. Switch to Extra for quote engine, order placement, assignment, ledger, cash and payouts, authentication and permissions.
- **Review loop.** Agent finishes -> owner pastes test output and diff summary -> architect checks against acceptance criteria and business rules -> accept, or a corrective prompt is issued. A task is never accepted on the agent’s word alone.
- **Definition of done.** Acceptance criteria met; tests pass in CI; no hardcoded business values; no secrets or personal data in logs; migrations clean from empty; the progress record updated; owner checklist walked through.
- **Progress record.** A file in /docs listing completed tasks, pending tasks, known bugs, decisions and constraints, updated after every task.
- **Effort estimate (planning figure, not a promise).** About 14 to 22 weeks to a pilot-ready system if the owner can review most days. The riskiest phases are 4, 5 and 6; they should not be rushed.

## 2. Phase 0: Preparation (non-code, runs alongside Phase 1)

| ID | Task | Owner |
| --- | --- | --- |
| 0.1 | Install Antigravity, Node.js LTS, pnpm, Git; create GitHub account and private repository | Owner |
| 0.2 | Place AGENTS.md in the project in the location Antigravity uses for workspace rules (check Antigravity docs) | Owner |
| 0.3 | Create Google Cloud and Firebase projects (Google sign-in, push) | Owner |
| 0.4 | Run the map route test (12 to 15 routes); send results table | Owner’s team |
| 0.5 | Choose domain name and email-sending provider; verify free tiers and sender requirements | Owner and architect |
| 0.6 | Choose hosting region and plan; verify current prices | Owner and architect |
| 0.7 | Start business registration, GST advice, privacy policy and terms | Owner with CA and lawyer |
| 0.8 | Prepare starter catalog spreadsheet: 300 to 500 products, Bengali and English names, brand, pack, unit, MRP, category | Onboarding team |
| 0.9 | Draft shop and rider onboarding checklists and the Android device setup checklist | Architect and team |
| 0.10 | Google Play developer account | Owner (before Phase 7) |

## 3. Phase 1: Foundation

| ID | Task | Depends on | Acceptance summary |
| --- | --- | --- | --- |
| 1.1 | Monorepo, TypeScript, lint, formatting, CI pipeline, environment config, health endpoint | 0.1 | Clean install; CI runs lint, types, tests; health endpoint returns ok |
| 1.2 | Database, Prisma, PostGIS, base migration, settings table with history, audit log, seed script | 1.1 | Migrates from empty; settings read through one service with caching; audit entries written on change |
| 1.3 | Authentication: Google token verification, email code login, JWT and refresh rotation, devices, logout, rate limits | 1.2 | Codes expire and lock after 5 attempts; refresh rotation detects reuse; tests for abuse cases |
| 1.4 | Roles, guards and ownership checks; admin TOTP two-factor; admin role matrix | 1.3 | Cross-tenant access tests fail closed on every endpoint; admin cannot log in without TOTP |
| 1.5 | Shared package: Zod schemas, enums, status-machine tables; i18n package with Bengali and English skeleton | 1.1 | Types shared by API and clients; language switch works in a sample page |
| 1.6 | Web shell: Next.js app with layouts for customer, shop and admin; login screens; language switch | 1.3, 1.5 | Login works end to end for each role |

**Gate A:** owner logs in as each role on staging; authentication and permission tests reviewed by the architect; independent look at the auth code recommended.

## 4. Phase 2: Shops and catalog

| ID | Task | Depends on | Acceptance summary |
| --- | --- | --- | --- |
| 2.1 | Categories with per-category rules; catalog products and variants CRUD; bilingual fields; image upload to private storage with processed public thumbnails | 1.4 | Admin can create and edit; validation of MRP and units |
| 2.2 | Catalog spreadsheet import with validation report and dry run | 2.1 | Bad rows reported by line; no partial corruption |
| 2.3 | Shop registration, document upload, verification checklist, approval and suspension, audit | 1.4 | Required documents follow category rules; restricted storage; document views audited |
| 2.4 | Shop profile: map pin and landmark, hours, accepting-orders switch, delivery preference, staff accounts | 2.3 | Owner-only finance permission enforced |
| 2.5 | Listings: picking from catalog, price proposal, stock toggles, max per order | 2.1, 2.4 | Stock changes instant; price needs approval |
| 2.6 | Price request queue: approve, edit, reject, bulk approve, SLA flags, MRP ceiling, price versioning | 2.5 | No price above MRP via any path; live price unchanged while pending |
| 2.7 | Product request flow for missing catalog items | 2.1 | Request to approval to listing works |
| 2.8 | Shop web dashboard screens for the above (Bengali and English) | 2.4 to 2.7 | Usable on a phone browser |

**Gate B:** owner and onboarding team onboard one real shop on staging with real catalog data.

## 5. Phase 3: Customer discovery and quote

| ID | Task | Depends on | Acceptance summary |
| --- | --- | --- | --- |
| 3.1 | Maps layer with chosen provider, cache, fallback, tests with recorded fixtures | 0.4 | Provider swap needs no change outside the layer |
| 3.2 | Customer profile, phone capture, addresses with pin and landmark, service-area check | 1.4, 3.1 | Out-of-area addresses rejected with a clear message |
| 3.3 | Product search across names, brands and keywords in Bengali and English; best nearby price display | 2.5, 3.1 | Returns only eligible shops and items |
| 3.4 | Quote engine implementing BR-Q1 to Q12 | 3.1, 3.3 | Both worked examples, ties, forced split, uncoverable items, price lock; property tests compare against brute force |
| 3.5 | Cart and checkout screens on the customer website, quote display with per-shop breakdown, online payment shown as coming soon | 3.4 | Totals shown always come from the server |

**Gate C:** the architect re-computes at least 10 hand-built carts and compares them with engine output.

## 6. Phase 4: Orders and shop alerts

| ID | Task | Depends on | Acceptance summary |
| --- | --- | --- | --- |
| 4.1 | Order placement: revalidation, idempotency, snapshots, reservations, delivery code, COD limits and trust levels | 3.4 | Concurrent orders never oversell; duplicate submits return one order |
| 4.2 | Sub-order state machine, history, timers with pg-boss, sweeper | 4.1 | Illegal transitions rejected; restart-safe timers |
| 4.3 | Shop app (Expo): login, order alerts, accept, reject, item unavailable, prep time, status buttons, stock toggles, hours, test alert, heartbeat | 4.2 | Alerts repeat until answered; acknowledgement tracked; works on at least three real low-end phones |
| 4.4 | Acceptance, rejection, timeout and reassignment with absorption cap and customer approval | 4.2 | BR-A and BR-R tests, including races |
| 4.5 | Cancellation rules and late-cancellation tracking | 4.2 | Every row of the BR-C table tested |
| 4.6 | Customer order tracking and notifications in web | 4.2 | Status changes visible within 15 seconds |

**Gate D:** a full test order from website to shop app on real devices, including a deliberate rejection, a timeout and a split order.

## 7. Phase 5: Delivery and cash

| ID | Task | Depends on | Acceptance summary |
| --- | --- | --- | --- |
| 5.1 | Rider registration, documents, approval, suspension; admin screens | 1.4 | Unapproved riders cannot go online |
| 5.2 | Rider app: online switch, offers, accept, navigation deep link, pickup, delivery code, failure reasons | 5.1, 4.2 | Two riders tapping together: exactly one wins |
| 5.3 | Delivery job lifecycle, broadcast, rebroadcast, fallback to shop, admin manual assign | 5.2 | BR-D3 and D4 timing tests |
| 5.4 | Shop self-delivery flow | 4.3 | Fee and cash rules per BR-D2 |
| 5.5 | Cash collections, rider balance, limits, deposits, admin confirmation, FIFO allocation | 5.3 | BR-M6 to M9 tests; cannot offer COD above limit or age |
| 5.6 | Failed delivery, return confirmation, customer penalties | 5.3 | BR-D7 and BR-F tests |

**Gate E:** a day of simulated cash handling with at least three riders and reconciliation by the finance role.

## 8. Phase 6: Money operations, trust and admin completion

| ID | Task | Depends on | Acceptance summary |
| --- | --- | --- | --- |
| 6.1 | Ledger service, immutability trigger, entry types, reports per order | 4.1 | Update and delete blocked at database level |
| 6.2 | Shop dues and daily payout run with approvals, carry-forward and uniqueness | 5.5, 6.1 | Duplicate run pays nothing twice |
| 6.3 | Adjustments with second approval | 6.1 | Threshold enforced |
| 6.4 | Problem reports, ratings, reliability records | 4.2 | BR-G tests |
| 6.5 | Fraud dashboard and flags; holds and unholds | 4.1 | Shared phone and address flags appear |
| 6.6 | Admin screens: live orders, manual intervention, settings editor, reports, audit viewer | most above | Every setting edit audited |
| 6.7 | Admin role matrix completed and tested | 6.6 | Each role sees only permitted screens |

**Gate F:** end-to-end review of money flows by the architect and an independent reviewer.

## 9. Phase 7: Customer Android app

Customer app (Expo) reusing the API client and screens’ logic: login, location, search, cart, quote, order tracking, ratings and problem reports, language switch, push. Acceptance: same server rules and tests as web; install size and speed checked on low-end phones; Play Store internal and closed testing; privacy policy and data-safety form complete.

## 10. Phase 8: Hardening

- Security review of authentication, authorisation, ledger, payouts, assignment and file access; fix findings.
- Load tests: 50 concurrent quotes and 20 concurrent orders; timers under load.
- Backup and restore drill; monitoring and alerts; error tracking; uptime checks.
- Bengali translation review by a native speaker; accessibility check (contrast, touch targets, font scaling).
- Playwright end-to-end suite and mobile smoke tests in CI.
- Legal items confirmed: registration, privacy policy, terms, grievance contact, FSSAI records.

## 11. Phase 9: Pilot and expansion

1. Soft launch with 2 to 3 shops and 3 to 5 riders, strict COD limits, daily review of every order for the first two weeks.
2. Weekly review of the pilot targets in the PRD; settings tuned from real data.
3. Expand to 5 to 10 shops; open the full 5 km area; start the commission date agreed with the owner.
4. Backlog candidates after stability: live rider map, online payments (after registration and gateway approval), price bands, phone OTP, written reviews, medicines (after legal advice), more areas.

## 12. First prompts (in order)

1. Prompt 1.1: repository, tooling, CI, health check.
2. Prompt 1.2: database, settings, audit log.
3. Prompt 1.3: authentication.
4. Prompt 1.4: roles, guards, admin two-factor.

Each prompt will be delivered one at a time with its review checklist after the previous one is accepted.
