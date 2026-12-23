# CafeOS (billing-web) — Performance Report

**Date:** 2026-12-23. Related: `QA_TEST_REPORT.md` (test environment), `PRODUCTION_RUNBOOK.md`
§1 (topology) and §3.3–3.4 (indexes, timeouts).

> **None of these numbers is a production capacity figure.** They were measured on one Windows
> machine running the production build, a local PostgreSQL 17 container and the load generator
> together, with the default pool of 5 connections. They show where time goes and that nothing
> breaks under concurrency. Capacity must be measured in-region on staging (runbook §1, §8).

## 1. What was changed

| Area | Change | Effect |
|---|---|---|
| Online orders (M11) | Order placement and kitchen completion load all products in **one** query instead of one per line | removes an N+1 on the two busiest write paths |
| Auto-refill cron | One `UPDATE … WHERE inventoryMode='AUTO_REFILL'` instead of a read-then-update loop per product | one round trip regardless of catalog size; no lost updates against concurrent sales |
| Settings → Billing page | 7 independent queries run in parallel (`Promise.all`); tenant row reduced to 5 fields | page time ≈ the slowest query instead of the sum |
| Settings, Branding, Team, Transactions, Audit log, Dashboard "recent sales" | `select` only the fields the page renders, not whole rows (also a security fix: H11, M13) | smaller RSC payloads; no password hashes or document URLs serialized |
| Missing FK indexes | Migration `20261223100200`: `OrderRequestItem(orderRequestId)`, `ProductVariant(productId)`, `ProductBatch(productId)` | the `.env` database shows **95 873 sequential scans and 0 index scans** on `OrderRequestItem` — every order lookup scanned the table. Locally a single-order lookup now uses the index (0.79 ms) |
| Images (U6) | Cloudinary URLs rewritten to `f_auto,q_auto,c_limit,w_N` thumbnails and `loading="lazy"` in 8 files (storefront sections, shop, customer app, cafe POS) | a 300-item shop page previously downloaded full-size originals (642 KB measured for the page payload, plus every original image) |
| Fonts (U5) | Inter via `next/font` (self-hosted, `display: swap`) | no external font request; no layout shift from late font swap |
| Re-renders (L9) | `NavbarShell` declared its cart button inside render, so React remounted it on every render; hoisted to module level | storefront navbar no longer remounts its button subtree |
| POS cart badges | per-product quantity map computed once per cart change (`useMemo`) instead of searching the cart per card | O(cart) per render instead of O(cards × cart) |

## 2. Query plans (`scripts/loadtest/explain.cjs`, local dataset)

31 high-frequency queries; all finished in ≤ 11.2 ms. "SEQ" = the plan contains a sequential scan.

| Query | ms | Plan |
|---|---|---|
| Dashboard: best/worst products (90 d) | 10.8 | SEQ `TransactionItem` |
| Transactions page: deep page (offset 50 000) | 11.2 | index |
| Dashboard: category chart (90 d) | 6.6 | SEQ `TransactionItem` |
| Website stats: top paths | 6.4 | SEQ `WebsiteVisit` |
| Dashboard: profit trend 30 d | 5.1 | SEQ `TransactionItem` |
| Dashboard: top customers (all time) | 4.7 | SEQ `Transaction`, `Customer` |
| Website stats: 30 d visits | 4.5 | index |
| Dashboard: all-time sales sum | 3.5 | SEQ `Transaction` |
| Dashboard: payment summary 30 d | 2.9 | SEQ `TransactionPayment` |
| Transactions page: count | 2.2 | SEQ `Transaction` |
| Customers: search by name / Transactions: search customer | 1.0–1.3 | SEQ (small table) |
| All POS, kitchen, order-queue, customer-app and storefront lookups (19 queries) | 0–0.9 | index |

Reading this: every request-path query used by the POS, kitchen and customer app is index-only
and sub-millisecond. The sequential scans are **tenant-wide aggregates** (dashboard, reports,
website stats). They are cheap at today's size but grow linearly with a tenant's history.

## 3. Load test (`scripts/loadtest/load.cjs`, 20 s per stage)

| Stage | VUs | Requests | RPS | p50 | p95 | p99 | Errors | Max DB connections |
|---|---|---|---|---|---|---|---|---|
| normal | 10 | 918 | 45.4 | 177 ms | 672 ms | 1 138 ms | 0.00 % | 5 |
| peak | 40 | 650 | 29.6 | 549 ms | 4 657 ms | 5 621 ms | 0.00 % | 6 |

Per endpoint, p50 at peak: POS checkout 4.1 s, place order 4.5 s, staff dashboard 2.0 s, kitchen
poll 0.9 s, storefront 0.4 s. (The storefront/menu 404s in the raw output are random tenant slugs
that don't exist at the reduced seed scale; they are not errors.)

**Interpretation.** At 40 users the database pool (5) is the queue: writes wait for a connection,
which is why checkout latency jumps while error rate stays 0 and DB connections never exceed 6.
That is the intended failure mode (slow, not wrong): the concurrency suite confirms no duplicate
or lost sales under the same pressure, and the orphan burst (40 simultaneous checkouts) left 0
orphaned rows and 0 idle-in-transaction sessions after 3 s.

## 4. Observations from the `.env` database (read-only, 2026-12-23)

| Observation | Meaning |
|---|---|
| Round trip from this machine (India) to Neon `ap-southeast-1`: 86–104 ms per `SELECT 1` | A POS checkout makes several sequential round trips (transaction, stock checks, inserts, commit), so every 100 ms of distance is multiplied. **The app must run in `ap-southeast-1`** (runbook §1) |
| ~250 MB of the 274 MB database is empty index pages left by the October load test | Hurts cache efficiency and counts against Neon storage. Fix: `REINDEX TABLE CONCURRENTLY` on the 8 affected tables — needs approval (it writes) |
| `pg_stat_statements` not installed | No per-query timing exists for the real workload. Recommended on production: `CREATE EXTENSION pg_stat_statements;` (needs approval) |
| `max_connections` 901 behind the Neon pooler | Connection limits come from the pooler and `DB_POOL_MAX × instances`, not Postgres |

## 5. Settings that matter (as implemented in `lib/prisma.ts`)

| Variable | Default | Guidance |
|---|---|---|
| `DATABASE_URL` | — | Neon **pooler** host (`-pooler` in the name); the `.env` URL is a pooler URL |
| `DB_POOL_MAX` | 5 | Per app instance. Serverless (one request per instance): keep 5 or lower. A long-running server: raise it while `DB_POOL_MAX × instances` stays well under the pooler's limit |
| `DB_CONNECT_TIMEOUT_MS` | 10 000 | |
| `DB_TX_MAX_WAIT_MS` | connect timeout + 5 000 | Must stay greater than `DB_CONNECT_TIMEOUT_MS`, or interactive transactions fail before a connection can be made |
| `DB_TX_TIMEOUT_MS` | 15 000 | Upper bound on any interactive transaction; keep it |

## 6. Remaining bottlenecks (not fixed)

| Item | Risk | Recommendation |
|---|---|---|
| Dashboard and report aggregates scan a tenant's whole history | Dashboard slows as history grows (largest local query 10.8 ms today) | Daily summary table or materialized view per tenant, refreshed by cron |
| Rate limiter and public-page cache are per instance (in memory) | Limits are per instance on serverless | Shared store (e.g. Redis/Upstash) when scaling out |
| No server-side `statement_timeout` through the pooler | A runaway query holds a connection | Set per role in Neon (`ALTER ROLE … SET statement_timeout`) — needs approval |
| Money stored as `Float` | Rounding is handled in code (paise), but the type allows drift | Long-term migration to `Decimal` |
| 26 raw `<img>` elements | No responsive `srcset` | `next/image` with a Cloudinary loader |
| Production capacity | Unknown | In-region staging load test (runbook §8) |
