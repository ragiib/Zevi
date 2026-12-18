# Product Requirements Document (PRD)

**Hyperlocal Multi-Shop Shopping and Delivery Platform (working title)**

Version 1.0 | 17 December 2026 | Prepared for the project owner | Status: draft for owner approval

Companion documents: Business Rules Specification, System Architecture and Database Design, Development Roadmap, and the Antigravity rules file (AGENTS.md).

## 1. Vision and goals

Customers in Shyamsundarpur, Aniya, Chanditala and nearby villages (Hooghly, 712706) order everyday goods from several local shops in one checkout. The platform prices the cart across nearby shops, picks the cheapest combination after delivery fees, and delivers using shop staff or platform riders. Payment at launch is cash on delivery (COD).

**Goals for version 1**

1. Prove that shops, customers and riders will use the service inside a 5 km road-distance area.
2. Make every order auditable: price, delivery fee, cash, commission and payout.
3. Keep fraud, cash-handling and stock risks bounded by enforced rules.
4. Build a base that can add areas, categories and online payments later without redesign.

**Pilot success targets (owner to confirm)**

- At least 90 percent of orders accepted by some shop within 5 minutes of placement.
- At least 85 percent of accepted orders delivered successfully; failed deliveries under 5 percent.
- No unreconciled rider cash balance older than 24 hours.
- Median price-approval turnaround under 2 hours.
- No order alert missed because of an app or device fault (measured through acknowledgements).

## 2. Scope of version 1

| In version 1 | Not in version 1 (planned later) |
| --- | --- |
| Customer website and Android app | Online payments (shown as coming soon) |
| Shop Android app and shop web dashboard | Live rider tracking map (status plus call button instead) |
| Rider Android app | Medicines, electrical and hardware, stationery, personal care |
| Admin web dashboard with roles | Raw meat and fish (perishable, volatile prices, extra licensing) |
| Bengali and English | Written reviews (1 to 5 rating only) |
| Team-managed master catalog, price approval | Multi-stop rider routes, scheduled orders, item substitution |
| Cart pricing across shops with order splitting | Coupons, subscriptions, featured listings |
| COD, shop accept or reject, timeouts, reassignment | Wallet, phone OTP login, iOS apps, multi-city |
| Shop self-delivery and platform riders (broadcast) |  |
| Rider cash ledger, deposits, daily shop payouts |  |
| Cancellation rules, report a problem, fraud limits |  |
| Audit logs, configurable settings, push alerts |  |

## 3. Roles

- **Customer**: browses, orders, cancels within rules, rates, reports problems.
- **Shop owner and shop staff**: manage listings, stock, hours, orders. Owner sees finances; staff do not.
- **Rider**: approved by the team, accepts delivery jobs, collects cash, deposits it.
- **Admin roles**: Super admin; Catalog and price manager; Onboarding and verification; Cash and finance; Support. Each sees only what its role needs. Admin accounts require two-factor authentication.

## 4. Locked decisions

| Area | Decision |
| --- | --- |
| Launch area | Shyamsundarpur, Aniya, Chanditala, Hooghly 712706; 5 km by road, adjustable |
| Categories | Grocery and daily essentials; bakery and food; household essentials |
| Delivery | Shop self-delivery or platform riders. Shop setting: own, platform, or either (chosen per order at acceptance) |
| Payment | COD only; online option visible as coming soon |
| Revenue | 0 percent commission for about 3 months, then commission plus delivery fee, all configurable |
| Delivery fee | Distance bands; rider keeps full fee on platform deliveries; shop keeps it on self-deliveries |
| Catalog | Created by the team; shops pick from it and may request additions |
| Pricing | Shop proposes; team approves or edits; every later change needs approval; never above MRP |
| Order model | One cart, split into per-shop sub-orders when the split lowers the total (items plus delivery fees); minimum saving 0; maximum 2 shops at quote time |
| Rejection after checkout | Next-cheapest shop; platform absorbs the increase up to a cap per order (default ₹30); above it the customer decides |
| Shop response time | 5 minutes, adjustable |
| Rider selection | Broadcast; first valid accept wins; manual assign in admin as backstop |
| Rider cash | Rider deposits to platform; outstanding limit default ₹3,000 |
| Shop payouts | Daily; minimum ₹100; rider-delivered COD paid only after deposit confirmation |
| Customer login | Google sign-in or email code; phone collected but not verified |
| New customer limits | First order about ₹500, one open order; limits rise after 3 successful deliveries |
| Cancellation | Free until shop accepts; then with reason until dispatch (recorded); none after dispatch |
| Rider verification | ID, photo, phone, in-person meeting; licence and papers for motorised vehicles; no deposit |
| Shop verification | Strict for food shops (visit, FSSAI); moderate for grocery and household (declaration accepted); editable per category |
| Languages | Bengali (default) and English |
| Maps | Provider chosen after a real-route test; all map calls go through one swappable layer |
| Build tool | Google Antigravity with Gemini 4 Hydrogen (High; Extra for money and concurrency code) |

## 5. Defaults chosen on the owner’s behalf (please review)

| Item | Default |
| --- | --- |
| Delivery fee bands (road km) | 0 to 2: ₹15; over 2 to 4: ₹25; over 4 to 5: ₹35 |
| Minimum order | ₹100 on the whole cart; per-shop-sub-order minimum 0 so a profitable split is never blocked |
| Platform operating hours | 7:00 to 22:00 IST; shops set their own hours inside this window |
| Delivery confirmation | 4-digit code shown to the customer, entered by the rider or shop at handover |
| Item substitution | None; unavailable items are reassigned or cancelled |
| Loose goods | Sold only as fixed packs (for example 250 g, 500 g, 1 kg) |
| Support | Phone number and hours shown in app (placeholder until the team supplies them) |
| Rider cancellation compensation | ₹0 (setting exists; decide later) |
| Pilot size | 2 to 3 shops and 3 to 5 riders first, then 5 to 10 shops |

## 6. User journeys

### 6.1 Customer

1. Opens the website or app, chooses language, signs in with Google or an emailed code.
2. Adds a phone number (required before the first order) and sets a delivery location: map pin, landmark text, address. Locations outside the service area show a clear not-yet-available message.
3. Browses categories or searches in Bengali or English. Results show each product with the best nearby price.
4. Adds items to the cart. Reviews the quote: which shop supplies which item, delivery fee per shop, total, and a note when splitting saves money. The online payment option appears disabled as coming soon.
5. Places the order. The server revalidates stock, prices and COD limits.
6. Sees live status: waiting for shop, accepted, preparing, ready, rider assigned or shop delivering, out for delivery, delivered. Can call the shop or rider only while the order is active.
7. Pays cash at the door and shares the delivery code.
8. Rates the shop (1 to 5). Can report a wrong, missing or damaged item within 24 hours.

**Failure paths:** shop rejects or times out (reassignment, price rules apply); item unavailable; no shop can fulfil (items cancelled with notice); customer cancels; rider not found (fallback to shop delivery); delivery fails (customer unreachable or refuses).

### 6.2 Shopkeeper

1. Registers, submits documents and pin location; the team visits (mandatory for food shops), approves, and completes the device setup checklist.
2. Sets hours and delivery preference. Picks products from the master catalog and proposes prices and stock; goes live after price approval.
3. Receives a loud repeating order alert; accepts or rejects within 5 minutes; may mark individual items unavailable. Sets preparation time and, if the preference is either, the delivery mode.
4. Marks preparing and ready; hands over to the rider or delivers personally; collects cash if self-delivering.
5. Views orders, payout statements, dues and performance in the dashboard.

### 6.3 Rider

1. Registers, uploads documents, meets the team, is approved.
2. Goes online; receives job offers showing pickup shop, drop area, fee and COD amount; first to accept wins.
3. Opens navigation in an installed maps app, confirms pickup, delivers using the delivery code, collects cash.
4. Sees cash owed, deposits it (UPI or cash to the team), and sees earnings. Blocked from COD jobs at the cash limit.

### 6.4 Admin

Verifies shops and riders; manages catalog; approves or edits price requests; watches live orders and intervenes (manual rider assign, cancel); confirms rider cash deposits; approves and records payouts; resolves problem reports; monitors fraud flags; edits settings; reads reports and audit logs.

## 7. Functional requirements

**Accounts and access (AUTH)**

- AUTH-1 Google sign-in and email one-time code for all user types; Bengali and English templates.
- AUTH-2 Role-based access; every query scoped to the caller’s own shop, rider or customer record.
- AUTH-3 Admin two-factor authentication; session revocation; device registration for push tokens.
- AUTH-4 Account holds and suspensions applied by admins, effective immediately.

**Catalog and listings (CAT)**

- CAT-1 Admin-managed categories, products, pack sizes, bilingual names, brand, MRP, image, search keywords.
- CAT-2 Bulk catalog import from spreadsheet with validation report.
- CAT-3 Shop product requests reviewed by the catalog manager.
- CAT-4 Shop listings: proposed price, stock mode, max per order; states Draft, Pending, Live, Suspended, Archived.
- CAT-5 Price changes create requests; live price stays until approval; MRP ceiling enforced; every change audited.
- CAT-6 Stock and availability toggles are instant and need no approval.

**Shops (SHOP)**

- SHOP-1 Registration, document upload, verification checklist per category, approval, suspension.
- SHOP-2 Location on a map with landmark text; operating hours; accepting-orders switch; delivery preference.
- SHOP-3 Staff logins with limited permissions; owner-only finance view.
- SHOP-4 Heartbeat so offline shops are excluded from assignment.

**Discovery, cart and quote (QUOTE)**

- QUOTE-1 Eligibility filtering by service radius (road distance), hours, stock and online status.
- QUOTE-2 Cheapest-total allocation across single shops and shop pairs including delivery fees (see Business Rules).
- QUOTE-3 Server-side price lock for 10 minutes; the client never supplies prices.
- QUOTE-4 Bilingual search across names, brands and keywords.

**Orders and assignment (ORD)**

- ORD-1 Idempotent order placement with transactional stock reservation.
- ORD-2 Per-shop sub-orders with timers, accept, reject, partial item unavailability, timeout.
- ORD-3 Reassignment with price-absorption cap and customer approval above the cap.
- ORD-4 Cancellation windows, reasons, late-cancellation tracking.
- ORD-5 Full status history for every order and sub-order.

**Delivery and cash (DEL)**

- DEL-1 Delivery mode resolved at acceptance; rider broadcast with atomic first-accept-wins.
- DEL-2 Fallback: no rider in 10 minutes offers self-delivery to the shop, then alerts admin.
- DEL-3 Delivery code, failed-delivery reasons, return-to-shop confirmation.
- DEL-4 Rider cash ledger, deposits with admin confirmation, cash limit and cash age limit.
- DEL-5 Shop dues for commission on shop-collected cash.

**Money and payouts (FIN)**

- FIN-1 Append-only ledger in integer paise; corrections by reversing entries only.
- FIN-2 Commission, delivery fee shares and absorbed costs recorded per sub-order.
- FIN-3 Daily payout runs with approval workflow, minimum amount, carry-forward and duplicate protection.
- FIN-4 Admin adjustments with reasons and second approval above a threshold.

**Trust and support (TRUST)**

- TRUST-1 COD trust levels, open-order limits, failed-delivery and late-cancellation holds.
- TRUST-2 Fraud dashboard: new accounts, shared phones or addresses, repeated failures.
- TRUST-3 Report a problem; admin resolution with credit, dues or no action.
- TRUST-4 Shop and rider reliability records (rejections, timeouts, cancellations, failures).

**Platform (PLAT)**

- PLAT-1 All business values live in admin-editable settings with change history.
- PLAT-2 Notifications: push for shop and rider apps; in-app, push and email for customers.
- PLAT-3 Audit log for every sensitive action; reports for orders, cash, payouts and shop performance.

## 8. Non-functional requirements

- **Security:** target OWASP ASVS level 2; rate limiting; server-side validation of all input; no business logic or prices trusted from clients; secrets outside the repository; private storage with signed URLs for identity documents; dependency scanning.
- **Reliability:** order alerts delivered with acknowledgement tracking; target 99 percent availability in operating hours during the pilot; daily database backups with point-in-time recovery if available, and a tested restore drill before launch; recovery targets of 1 hour data loss and 4 hours downtime.
- **Performance:** quote computed in under 2 seconds at the 95th percentile for a 20-item cart; list endpoints under 500 ms at the 95th percentile.
- **Data integrity:** money as integer paise; database constraints and transactions for stock, assignment and ledger; idempotency keys on every write that creates orders, deposits or payouts.
- **Usability:** large touch targets, minimal text, Bengali first, works on low-end Android phones and slow mobile data; pages and the web app load fast on 3G-class connections.
- **Privacy:** collect only needed data; phone numbers visible to a shop or rider only while an order is active (plus a short dispute window); no rider location collection in version 1; privacy policy and consent screens before launch.
- **Maintainability:** one typed codebase, automated tests on all money and assignment rules, migrations for every schema change, structured logs and error tracking.

## 9. Compliance and legal dependencies (to be confirmed by professionals)

- Business registration, GST registration and GST treatment of delivery fees and commission (chartered accountant).
- Obligations of a marketplace e-commerce entity under the Consumer Protection (E-Commerce) Rules, 2020, including seller information and a grievance officer.
- Digital Personal Data Protection Act, 2023: consent notices, retention and security (lawyer).
- Legal Metrology: prices never above printed MRP (enforced in software).
- FSSAI licence or registration for every food and bakery seller (collected and stored).
- Handling of Aadhaar copies (masked number only, restricted storage) and a privacy policy and terms before the Play Store listing.
- SMS or OTP sender registration only if SMS is added later.

## 10. Key risks

| Risk | Mitigation |
| --- | --- |
| Unverified phone numbers enable fake COD orders | Strict new-customer limits, failure tracking, holds, fraud dashboard |
| Missed order alerts on aggressive Android battery savers | Device checklist, test-alert button, repeated server-side pushes, acknowledgement tracking |
| Rider cash loss | Cash limit, age limit, confirmed deposits, shop payout only after deposit |
| Price approval becomes a bottleneck | Queue with SLA flags and bulk approve; price bands can be added later without redesign |
| Weak village map data | Real-route test before provider choice; pin plus landmark; configurable time buffer |
| Shops unhappy with team-set prices or cheapest-wins | Consistent approval rules, fairness tie-breaks, ranking rules kept configurable |
| Scope growth | Version 1 scope above is frozen; additions go to a numbered backlog |
| Costs while commission is 0 percent | Ledger reports true cost per order; set a firm date for revenue to start |

## 11. Open items and owners

| Item | Owner |
| --- | --- |
| Platform name, logo, domain | Owner |
| Map test results (12 to 15 real routes) | Owner’s team |
| Business registration, GST, legal review, privacy policy, terms | Owner with CA and lawyer |
| FSSAI numbers for food shops | Onboarding team |
| Support phone and hours | Owner |
| Rider cancellation compensation amount | Owner |
| Who performs daily cash reconciliation and where deposits are made | Owner |
| Whether bakery items that differ by shop stay price-comparable (default: generic items yes; a per-product setting to choose the shop is reserved for later) | Owner |
| Hosting, email provider, Firebase project, Play Store developer account | Owner with architect |

## 12. Glossary

**Quote**: server-computed allocation and price valid for 10 minutes. **Sub-order**: the part of an order handled by one shop. **Landed total**: items plus delivery fees. **Absorbed cost**: price increase the platform pays after a reassignment. **Paise**: one hundredth of a rupee; all money is stored as integer paise.
