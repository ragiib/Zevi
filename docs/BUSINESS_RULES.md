# Business Rules Specification

**Hyperlocal Multi-Shop Shopping and Delivery Platform (working title)**

Version 1.0 | 17 December 2026 | Status: draft for owner approval

This document turns every agreed decision into exact, testable rules. Every number below is a default stored in the admin settings table (section 14), never hardcoded. Each rule has an ID so that tests and implementation prompts can cite it. Money is always integer paise (₹1 = 100 paise). Times are Asia/Kolkata unless stated.

## 1. Quote and cart pricing (BR-Q)

**BR-Q1 Eligible shop.** A shop may supply a cart only if all are true: status Active; accepting-orders switch on; open now (inside platform hours and its own hours); online (app or dashboard heartbeat within 90 seconds); not suspended or on hold; road distance to the customer address is at most the service radius (default 5.0 km) and the address is inside an active service area.

**BR-Q2 Eligible item.** A listing counts only if it is Live, marked In stock, quantity requested is at most max-per-order (default 10), and, when the shop tracks quantity, quantity requested is at most stock minus reserved.

**BR-Q3 Distance filtering.** Road distance is never shorter than straight-line distance, so shops farther than the radius in a straight line are excluded without any map call. At most the 15 nearest remaining shops get a road-distance lookup, served from cache where possible.

**BR-Q4 Delivery fee.** Each shop’s fee comes from its road-distance band. Defaults: up to 2.0 km ₹15; over 2.0 to 4.0 km ₹25; over 4.0 to 5.0 km ₹35. The fee does not depend on who delivers.

**BR-Q5 Candidate options.** The engine evaluates (a) every single shop that can supply all items, and (b) every pair of shops (maximum shops per quote: 2). For a pair, each item goes to the cheaper of the two that stock it; an item stocked by only one goes to that shop. A pair counts only if both shops receive at least one item (otherwise it equals a single-shop option).

**BR-Q6 Choice rule.** Total of an option = sum of item prices + delivery fee of every shop used. Let S be the lowest single-shop total and P the lowest pair total. A split is chosen only when P < S - min\_split\_saving (default 0, so any saving splits). Otherwise the cheapest single shop wins. If no single shop covers the cart, the cheapest pair is used (a forced split) and the customer is told before placing the order.

**BR-Q7 Ties.** Equal totals: prefer fewer shops; then shorter estimated delivery time; then the shop with the fewest accepted orders in the last 24 hours (fairness); then lowest shop ID. Equal item prices inside a pair go to the nearer shop.

**BR-Q8 Uncoverable items.** If no pair covers the cart, the customer sees which items are unavailable and may remove them. The order cannot be placed with them.

**BR-Q9 Minimum order.** The cart item subtotal must be at least ₹100 (setting). There is no per-shop minimum by default, so a profitable split is never blocked.

**BR-Q10 Price lock.** The quote stores the allocation, listing IDs, price versions, distances, fees and total, and is valid for 10 minutes. Clients send only a quote ID and an idempotency key, never prices.

**BR-Q11 Delivery time estimate.** Estimate = shop preparation time (defaults: grocery and household 15 minutes; bakery and food 30; shop may edit) + road time x buffer (default 1.5) + 5 minutes handling. For a split, show the longest. Display as a range.

**BR-Q12 Worked example.** Cart: 1 Atta, 1 Oil, 2 Soap.

|  | Shop A (1.5 km, fee ₹15) | Shop B (3.0 km, fee ₹25) |
| --- | --- | --- |
| Atta | ₹230 | ₹190 |
| Oil | ₹150 | ₹170 |
| Soap (2) | ₹60 | ₹50 |
| Items | ₹440 | ₹410 |
| Total with fee | ₹455 | ₹435 |

Best single is B at ₹435. Pair: Atta and Soap from B (₹240), Oil from A (₹150) = ₹390 items + ₹40 fees = ₹430. 430 < 435, so the order splits and the customer saves ₹5. If Oil at A were ₹160, the pair would cost ₹440 and B alone would win. These two cases are mandatory unit tests.

## 2. Order placement (BR-O)

**BR-O1 Preconditions.** Signed in; phone number present; account not on hold; address inside the service area; quote valid; COD limits satisfied (BR-F); platform open.

**BR-O2 Revalidation.** Inside one database transaction the server rechecks eligibility, stock and price versions against the quote. If anything changed, no order is created; the customer receives a new quote to confirm.

**BR-O3 Idempotency.** A required idempotency key makes retries return the same order and never create a second one.

**BR-O4 Creation.** One transaction creates the parent order, one sub-order per shop in Pending Shop Acceptance, immutable item snapshots (name, pack, price, quantity), stock reservations (reserved quantity increases only if enough remains), a 4-digit delivery code, status history rows and the response timers.

**BR-O5 Parent status** is derived from its sub-orders and never edited directly.

## 3. Shop acceptance and timeouts (BR-A)

**BR-A1 Response window.** 300 seconds from the moment the sub-order is created. Alerts repeat every 30 seconds; a stronger reminder fires at 120 seconds.

**BR-A2 Acceptance.** An atomic update moves Pending to Accepted only if the sub-order is still Pending and not expired. The first valid change wins; a late accept after reassignment is refused with a clear message.

**BR-A3 On accept** the shop sets preparation minutes (prefilled) and, when its preference is Either, the delivery mode (Self or Platform). The mode is then locked.

**BR-A4 Partial acceptance.** The shop may mark individual items unavailable. Those items are reassigned (BR-R); the rest stay accepted. Marking an item unavailable also sets the listing to Out of stock.

**BR-A5 Rejection** requires a reason code. **Timeout** moves the sub-order to Timed Out. Both are logged against the shop’s reliability record, except timeouts while the shop was offline or closed, which are never counted against it.

**BR-A6 Unreachable shop.** If a push has no device acknowledgement within 60 seconds, the shop is flagged unreachable, excluded from new assignment, and admins are alerted.

## 4. Reassignment and price protection (BR-R)

**BR-R1 Candidates.** Eligible shops (BR-Q1, Q2) excluding any shop that already rejected or timed out on those items for this order. The cheapest single shop that covers the group of items is used; if none, each item goes to its cheapest eligible shop. The 2-shop cap applies at quote time; reassignment may raise the active shop count to a configurable maximum (default 3).

**BR-R2 Customer-payable total.** The customer is shown, and pays, the locked total or less. Customer pays the lower of the locked amount and the actual new amount (items plus delivery fees).

**BR-R3 Absorption.** Let delta be the increase of the new total over the customer-payable total. The platform absorbs delta up to the remaining per-order allowance (default ₹30 per order, cumulative across reassignments). Shops are always paid their actual listed prices. Each absorbed amount is a ledger entry.

**BR-R4 Above the allowance.** The platform absorbs the allowance; the customer must approve the rest within 10 minutes. Approve: order continues. Decline or no answer: the affected items are cancelled, and the customer-payable total drops accordingly.

**BR-R5 Limits.** Maximum 3 reassignment attempts per item group. After that the items are cancelled and the customer is notified. Reservations are released at the old shop and created at the new one inside the same transaction.

## 5. Cancellation (BR-C)

| Sub-order status | Customer may cancel? | Effect |
| --- | --- | --- |
| Pending shop acceptance | Yes, free | Alert withdrawn; reservation released |
| Accepted or Preparing | Yes, reason required (grocery and household); food and bakery only while Accepted | Recorded as a late cancellation; shop notified |
| Ready, rider assigned, before pickup | Yes for non-food, reason required | Late cancellation; rider notified; compensation setting applies (default ₹0) |
| Picked up or out for delivery | No | Refusal at the door is a failed delivery |

The cut-off status is a setting per category. Customers may cancel one sub-order or the whole order; the locked price of the remaining sub-order does not change. Three late cancellations in 30 days place the account on hold for review. A shop may cancel after accepting only with a reason; the items are reassigned under BR-R and the cancellation counts in its reliability record. Admins may cancel any order with a logged reason. Cancelling moves no money (COD).

## 6. Delivery (BR-D)

**BR-D1 Modes.** Shop preference is Self, Platform or Either. The mode is resolved at acceptance and never changes after that, except through the fallback in BR-D4.

**BR-D2 Self-delivery.** The shop marks Out for delivery and Delivered (delivery code required). The shop collects cash and keeps the full delivery fee (shop fee share default 100 percent).

**BR-D3 Rider broadcast.** A delivery job opens when the shop marks Ready (setting per category: on accept or on ready). It is offered to every rider who is online, approved, not suspended, within 6 km (straight line) of the shop, below the active-job limit (default 2) and, for COD, below the cash limit (BR-M7). The first valid accept wins through a conditional update; later taps receive a job-taken message. The offer re-broadcasts every 120 seconds with the same rules.

**BR-D4 Fallback.** If no rider accepts within 10 minutes, the job returns to the shop to deliver itself (5-minute window). If the shop declines or times out, admins are alerted and may assign a rider manually or cancel. The customer is told about any delay.

**BR-D5 Handover.** The shop confirms handover; the rider confirms pickup. Pickup is recorded with a timestamp.

**BR-D6 Delivery code.** The customer shows the 4-digit code. Three wrong entries lock entry; the courier must then choose a failed-delivery reason or call support. Admin override is logged.

**BR-D7 Failed delivery.** Reasons: customer unreachable (after at least two logged call attempts and a 10-minute wait), refused, out-of-area or wrong address, other. Goods are returned to the shop, which confirms the return. No payout for that sub-order; an admin may record a compensation adjustment to the shop. The failure counts against the customer (BR-F).

**BR-D8 Navigation.** Version 1 opens the rider’s installed maps app by deep link; there is no embedded navigation and no live location tracking.

## 7. Fraud and COD limits (BR-F)

| Trust level | Delivered orders needed | Max cart value | Max open orders |
| --- | --- | --- | --- |
| 0 (new) | 0 | ₹500 | 1 |
| 1 | 3 | ₹1,000 | 2 |
| 2 | 8 | ₹2,000 | 2 |
| 3 | 15 | ₹5,000 | 3 |

One failed delivery returns the customer to level 0 limits for 30 days. Two failed deliveries in 30 days put the account on hold. Holds are cleared only by an admin with a logged reason. The same phone number or the same address on multiple accounts raises a fraud flag. Phone numbers must be unique per account. All thresholds are settings.

## 8. Money and ledger (BR-M)

**BR-M1 Representation.** Integer paise, INR only. Percentages use basis points with round-half-up at sub-order level.

**BR-M2 Prices.** Customer prices are tax-inclusive and never above MRP. GST on delivery fee and commission is not calculated in version 1; tax columns are reserved and the treatment awaits the accountant’s advice.

**BR-M3 Commission.** Commission = items total x rate. Rates are effective-dated per category (default 0 basis points). The rate in force is copied onto each sub-order at acceptance.

**BR-M4 Delivery fee split.** Platform delivery: rider share default 100 percent, platform keeps the remainder. Self-delivery: shop share default 100 percent.

**BR-M5 Ledger.** Append-only entries with account (shop, rider, platform), sub-order reference, type, signed amount, actor and timestamp. Entries are never updated or deleted; mistakes are reversed by a new entry. Entry types: ITEM\_SALE, COMMISSION, DELIVERY\_FEE\_RIDER, DELIVERY\_FEE\_SHOP, PLATFORM\_ABSORBED\_COST, CASH\_COLLECTED, RIDER\_DEPOSIT, PAYOUT, ADJUSTMENT, SHOP\_DUE.

**BR-M6 Rider cash.** On delivery the rider collects items plus fee. Rider cash owed increases by the collected amount minus the rider’s fee share (the rider keeps the fee). Cash owed = collections minus confirmed deposits.

**BR-M7 Cash controls.** At or above the limit (default ₹3,000), or when the oldest unconfirmed collection is over 24 hours old, the rider receives no COD offers (prepaid jobs unaffected in future). A warning shows at 80 percent.

**BR-M8 Deposits.** The rider submits amount, method (UPI or cash to team) and reference. It stays Pending until a Cash and finance admin confirms or rejects it. Confirmed deposits are allocated first-in-first-out to the oldest unallocated collections.

**BR-M9 Shop receivable.** For rider-delivered COD, the shop’s net (items minus commission) becomes payable only when its collection is fully covered by confirmed deposits.

**BR-M10 Shop self-delivery cash.** The shop keeps the cash. Commission owed (0 for now) becomes a shop due, deducted from future payables or invoiced. Dues over ₹500 alert admins; unpaid dues may lead to suspension.

**BR-M11 Payout run.** Daily at 06:00. For each shop: payable entries not already in a payout, minus dues, minus holds. If net is at least ₹100 a draft payout is created; smaller amounts carry forward. A finance admin approves; payouts over ₹10,000 need a second approver. The admin then records the transfer reference and the payout becomes Paid. Each ledger entry can belong to only one payout (database uniqueness), so a payout can never be duplicated.

**BR-M12 Adjustments.** Admin credits or debits need a reason code and a note; amounts over ₹500 need a second approver.

**BR-M13 Reporting.** Reports show per-order margin including absorbed costs, so the true cost of the zero-commission period is visible.

## 9. Price and listing approval (BR-P)

**BR-P1 States.** Draft, Pending approval, Live, Suspended, Archived. A price change on a Live listing creates a request and the old price stays live until approved.

**BR-P2 Approval.** The approver may approve, edit then approve, or reject with a reason. The shop is notified of each outcome and may withdraw a pending request.

**BR-P3 Validation.** Price greater than zero and at most MRP; both the proposed and any edited price are checked. Changes over 25 percent show a warning to the approver.

**BR-P4 Service level.** Target 2 hours during platform hours; overdue requests are flagged; there is no auto-approval in version 1.

**BR-P5 Instant changes.** In/out of stock, stock quantity, preparation time and the accepting-orders switch take effect immediately.

**BR-P6 Versioning.** Every approved price increments the listing price version; quotes and orders store the version used.

**BR-P7 New product request.** A shop submits name, brand, pack and photo; the catalog manager creates or rejects the product; the normal listing flow follows.

## 10. Verification (BR-V)

**Shops.** Food and bakery: owner ID and photo, shop photos, map pin placed on site, FSSAI number, bank or UPI details, team visit. Grocery and household: the same except visit optional and a signed declaration accepted instead of a trade licence. Required documents are configured per category.

**Riders.** Government ID (masked number stored), clear photo, phone, vehicle type, licence and vehicle papers for motorised vehicles, and an in-person meeting. Only approved riders can go online. No security deposit at launch (field reserved).

## 11. Ratings and problem reports (BR-G)

After delivery the customer may give one 1 to 5 rating per sub-order within 48 hours; no written text in version 1. Within 24 hours of delivery the customer may report a wrong, missing, damaged or other issue on a sub-order. Support resolves it with one of: no action, credit to the customer (ledger adjustment), shop due, or shop warning. Outcomes are logged and feed the shop reliability record.

## 12. Reliability records (BR-X)

Shops: rejections, timeouts, post-acceptance cancellations, problem reports, acceptance rate. Riders: jobs done, failures, cancellations, deposit punctuality, ratings via complaints. Admins see rolling 30-day figures and can warn, deprioritise or suspend. Automatic suspension is not enabled in version 1.

## 13. Data visibility and notifications (BR-N)

Customer phone and address are visible to a shop only for its active sub-orders and to a rider only for the assigned job, plus 2 hours after the order ends for dispute handling. Notification triggers: order placed, accepted, rejected or reassigned, price approval needed, ready, rider assigned, out for delivery, delivered, cancelled, deposit confirmed, payout paid, price request decided. Shop and rider apps use high-priority push; customers receive in-app and push messages, with email for sign-in codes and receipts.

## 14. Settings catalogue (all admin-editable, versioned, audited)

| Key | Default |
| --- | --- |
| service\_radius\_km | 5.0 |
| fee\_bands (km to paise) | 2.0:1500, 4.0:2500, 5.0:3500 |
| max\_shops\_per\_quote | 2 |
| max\_shops\_after\_reassign | 3 |
| min\_split\_saving\_paise | 0 |
| min\_cart\_value\_paise | 10000 |
| max\_qty\_per\_item | 10 |
| quote\_valid\_seconds | 600 |
| travel\_time\_buffer | 1.5 |
| platform\_hours | 07:00 to 22:00 |
| shop\_response\_seconds | 300 |
| alert\_repeat\_seconds | 30 |
| shop\_reminder\_seconds | 120 |
| heartbeat\_stale\_seconds | 90 |
| push\_ack\_timeout\_seconds | 60 |
| absorb\_cap\_per\_order\_paise | 3000 |
| customer\_approval\_seconds | 600 |
| max\_reassign\_attempts | 3 |
| rider\_offer\_radius\_km | 6 |
| rider\_offer\_rebroadcast\_seconds | 120 |
| rider\_accept\_timeout\_seconds | 600 |
| shop\_fallback\_seconds | 300 |
| rider\_max\_active\_jobs | 2 |
| rider\_cash\_limit\_paise | 300000 |
| rider\_cash\_max\_age\_hours | 24 |
| rider\_fee\_share\_percent | 100 |
| shop\_fee\_share\_percent | 100 |
| commission\_bps\_by\_category | 0 |
| payout\_min\_paise | 10000 |
| payout\_second\_approval\_paise | 1000000 |
| shop\_due\_alert\_paise | 50000 |
| adjustment\_second\_approval\_paise | 50000 |
| price\_change\_warning\_percent | 25 |
| price\_request\_sla\_hours | 2 |
| trust\_levels | as section 7 |
| late\_cancel\_hold\_count and window | 3 in 30 days |
| failed\_delivery\_hold\_count and window | 2 in 30 days |
| rating\_window\_hours | 48 |
| problem\_report\_window\_hours | 24 |
| phone\_visibility\_after\_hours | 2 |
| require\_delivery\_code | true |
| rider\_cancel\_compensation\_paise | 0 |

## 15. Acceptance tests that must exist before launch

1. Both examples in BR-Q12; ties; forced split; uncoverable items; shop offline mid-quote.
2. Two shops accepting or two riders accepting at the same instant: exactly one wins.
3. Stock reserved by concurrent orders never goes below zero; reservations released on every failure path.
4. Reassignment with price increase below the cap, above the cap, with customer approval and with decline.
5. Every cancellation row in section 5, including food cut-offs and split orders.
6. COD limit checks per trust level; failed-delivery downgrade; holds.
7. Rider cash: collection, partial and full deposits, FIFO allocation, limit and age blocks.
8. Payout: minimum carry-forward, dues offset, duplicate run attempt, second approval.
9. Any client-supplied price, role or shop ID is ignored or rejected.
