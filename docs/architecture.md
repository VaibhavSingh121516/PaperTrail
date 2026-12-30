# PaperTrail system design

This document describes the [deployed assignment demo](https://papertrail-zeta-dun.vercel.app/). The [architecture diagram](../README.md#architecture) shows the staff and customer request paths, the readiness check, and the separate migration connection.

## Data and request paths

| Component | Responsibility |
| --- | --- |
| Next.js on Vercel | Staff register, priorities, order edits, JSON import and public tracking. HTTP Basic authentication protects staff routes, and the upload endpoint also checks that requests come from the app's origin. |
| Prisma and Neon PostgreSQL | The application uses a pooled connection for reads and writes. Prisma migrations use a direct connection. Order references are unique within a dataset. |
| Staff status update | Validate the transition on the server, update only the expected order revision, and write the named audit event in the same transaction. A unique database constraint on order ID and revision guards against duplicate events. |
| JSON import | Preview validates the file without writing. Confirmation validates again and upserts the full batch in a transaction. Reimport preserves staff overrides and audit events. The upload accepts at most 100 orders and 512 KB. |
| Customer tracking | Check the tracking budget, then match both the normalized email and the reference. Return the public stage and dated activity. Internal hold reasons and operator names stay in the staff view. |

## Reliability and concurrency

- **Shared rate limiter.** Neon stores the tracking counters. One atomic PostgreSQL statement grants up to 12 attempts per client in a one-minute window, even when requests reach different Vercel instances. Later traffic cleans expired counters. If the counter cannot be checked, the app returns a temporary error before looking up an order. Redis is a possible dedicated counter store if tracking traffic eventually needs isolation from the order database.
- **Database circuit breaker.** Three consecutive connectivity failures open the circuit in the affected app instance for 15 seconds. After the cooldown, one request checks recovery. A successful probe closes the circuit. A failed probe starts another cooldown. Database connection, pool and transaction waits are bounded. The readiness endpoint queries PostgreSQL independently and returns HTTP 503 when it cannot connect.
- **Parallel requests and consistent writes.** Requests can arrive at the same time. For a single order revision, the first valid update wins. An exact retry by the same operator is acknowledged, while a competing update gets a reload message. Bulk imports acquire overlapping order locks in reference order. The register reads totals and page rows from one repeatable-read snapshot.
- **Recovery after an uncertain save.** Status writes use explicit replay handling. The UI asks staff to reload when a save cannot be confirmed. An audit insert failure rolls back the order update.

## Failure paths and how they were checked

| Scenario | Expected behavior | Verification |
| --- | --- | --- |
| Two different updates target the same revision | One wins and one named audit event is stored. The other request asks the operator to reload. | PostgreSQL integration test and local HTTP check |
| The same action is submitted twice concurrently | One audit event is stored and the exact replay is acknowledged. | PostgreSQL integration test |
| A staff member skips a stage, omits a hold reason, or updates a delivered order | The server rejects the change. Resume restores the saved stage. | PostgreSQL integration test |
| The audit insert fails after the status update | Both writes roll back together. | PostgreSQL integration test |
| Concurrent tracking requests exceed the budget | A 16-request test grants exactly 12 attempts. An expired window resets the counter. | PostgreSQL integration test and local HTTP check |
| The database becomes unreachable | Tracking shows a temporary error, the circuit opens, and readiness returns HTTP 503. Only one recovery probe runs after cooldown. | Circuit-breaker unit tests and simulated local HTTP outage |
| Customer details do not match, or an order is on hold | A mismatch gets a generic message. A successful lookup exposes public stages and dates only. | PostgreSQL integration tests and live lookup checks |
| An upload is malformed, unauthenticated, or too large | The request is rejected before any rows are written. A valid preview writes nothing. | Local HTTP checks and live preview checks |
| Staff reimport an order with a saved hold | Source fields update and the staff hold, resume stage and history remain intact. | PostgreSQL integration test |

The deployed implementation passed 48 automated tests, including the PostgreSQL integration suite. Live checks covered readiness, staff access, the 12-order import preview, and customer lookup. A confirmed upload and the outage drill were exercised locally.
