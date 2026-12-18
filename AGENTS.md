# AGENTS.md: Standing Rules for the AI Coding Agent

Project: Hyperlocal multi-shop shopping and delivery platform (working title), Shyamsundarpur, Aniya, Chanditala, Hooghly, India.
This is a real business handling real customers, real cash and physical deliveries. It is not a demo. Follow these rules on every task. If a task prompt conflicts with these rules, stop and ask instead of guessing.

## 1. Source of truth

Read these before changing anything (they live in /docs):

1. `PRD.md` (what we build and what is out of scope)
2. `BUSINESS_RULES.md` (exact rules with IDs such as BR-Q6; implement them exactly)
3. `ARCHITECTURE.md` (stack, data model, state machines, concurrency)
4. `ROADMAP.md` and `PROGRESS.md` (current task, completed work, known bugs, decisions)

Cite rule IDs in code comments, tests and pull request descriptions. Do not invent business rules. If a rule is missing or ambiguous, list the question in your final report and implement the safest minimal behaviour, clearly marked with `TODO(owner-decision)`.

## 2. Working method

- Inspect the existing project first: list the relevant files, read them, and state what exists before editing.
- Work only on the task given. Do not rewrite unrelated modules, rename things, or add features that were not requested.
- Reuse existing modules and helpers. Do not create duplicate functionality.
- Make small, reviewable changes on a task branch. Keep commits focused.
- Never claim a task is complete without running the tests and showing the output. Report honestly: what works, what does not, what you did not test.
- At the end of every task, update `PROGRESS.md` and produce a report: files changed, migrations added, tests added and their results, commands run, known gaps, and any owner decisions needed.

## 3. Stack (do not change without approval)

TypeScript everywhere. pnpm workspaces monorepo. NestJS API (modular monolith). PostgreSQL with PostGIS. Prisma for schema and migrations; use raw SQL for geography queries and row locking. pg-boss for background jobs and timers. Zod schemas in `packages/shared`, used by API and clients. Next.js with next-intl for web. Expo (React Native, development builds) for mobile apps. Vitest or Jest, Supertest and Playwright for tests. Do not add Redis, microservices, new frameworks or paid services without approval.

## 4. Money and business logic (non-negotiable)

- All money is integer paise (bigint). Never use floating point for money. INR only.
- The server is the only authority for prices, fees, eligibility, totals, commission and payouts. Never accept prices, totals, fees, roles, shop IDs or rider IDs from a client as truth. Clients send IDs and quantities only.
- No business value may be hardcoded (radius, fees, timeouts, limits, percentages, thresholds, delivery bands, caps). Read them from the settings service (see BUSINESS_RULES.md section 14). Provide a seeded default for each.
- The ledger is append-only. Never update or delete ledger rows. Correct mistakes with reversing entries. Ledger writes happen in the same database transaction as the business change.
- Prices must never exceed MRP, on any path.
- No fake or placeholder data presented as real. Seed data lives only in clearly named seed scripts and is never used in production code paths.

## 5. Concurrency and data integrity

- Use database transactions for every multi-step write.
- Use conditional updates (`UPDATE ... WHERE status = expected ... RETURNING`) for acceptance, rider assignment and any "first valid action wins" step.
- Reserve stock with a guarded update inside the order transaction; lock rows in a consistent order; release reservations on every failure and cancellation path.
- Require idempotency keys for order placement, deposits, payouts and adjustments (unique constraints).
- Timers are persisted jobs. Handlers re-check current state before acting and must be safe to run twice.
- State changes go through a single transition function that checks the allowed-transition table and writes a history row. Never set status fields directly elsewhere.

## 6. Security

- Validate every input with Zod. Return response DTOs; never return internal fields.
- Authorisation on every endpoint: role guard plus ownership check inside the service. Write tests that attempt cross-tenant access (another shop's data, another rider's job, another customer's order) and confirm they fail.
- Parameterised queries only. No string-built SQL with user input.
- No secrets, tokens, keys or real personal data in the repository, logs, error messages or test fixtures. Use environment variables; provide `.env.example` with placeholders.
- Identity documents: private storage, signed URLs, masked numbers only in the database, audit every view.
- Rate limit authentication and sensitive endpoints. Do not log phone numbers, tokens or document data.
- Do not disable security checks, lint rules or type checks to make something pass.
- Add or update dependencies only when necessary; state why; run the audit.

## 7. Quality

- Strict TypeScript, no `any` without a comment explaining why.
- Every business rule you implement gets tests that fail if the rule is broken. Money, assignment, permissions and concurrency code requires unit tests and integration tests against a real test database.
- Migrations must apply cleanly from an empty database and must be reversible or explicitly marked one-way with justification.
- Handle errors explicitly. User-facing errors are clear and translatable; no stack traces to clients.
- Structured logging with request IDs. No `console.log` left in committed code.
- Accessibility and low-end devices: large touch targets, minimal text, fast load on slow mobile data.

## 8. Internationalisation

- No user-visible text in code. All strings live in message files with Bengali (`bn`) and English (`en`) keys. Bengali is the default language.
- Server-generated notifications and emails are templated per language.
- Test long Bengali strings in layouts. Bundle a Bengali-capable font in the apps.

## 9. Maps, email, push and payments

- Call maps, email, push and (later) payment providers only through their interfaces in the matching module. Never call a provider directly from business code.
- Online payment is not implemented in version 1. The checkout shows it disabled as "coming soon" and the server rejects it. Keep the payment-method abstraction ready.
- Rider live location tracking is not implemented in version 1. Do not collect rider location.

## 10. Out of scope for version 1 (do not build unless the task says so)

Online payments, live rider map, medicines and other categories, meat and fish, written reviews, multi-stop rider routes, scheduled orders, item substitution, coupons, subscriptions, wallet, phone OTP login, iOS apps, multiple cities.

## 11. Definition of done

A task is done only when: the acceptance criteria in the prompt are met; tests pass locally and in CI; no hardcoded business values; no secrets or personal data in logs; migrations clean from empty; `PROGRESS.md` updated; and the final report is complete and honest. If any item is not satisfied, say so plainly instead of reporting success.

## 12. Git

The owner performs all git changes. The agent works on `main` and never runs git commands that modify the repository or remote (add, commit, push, pull, checkout, branch, merge, rebase, stash, reset, restore, clean, tag, config, or any gh command). Read-only commands (status, diff, log, check-ignore) are allowed. At the end of each task: list changed files, confirm no secrets are staged-able, and propose a commit message. Do not commit.
