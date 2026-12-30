# PaperTrail

A Next.js App Router order register backed by PostgreSQL and Prisma. Operators can search by reference or description, filter by the current status, inspect an order, and save status changes with a timestamped history. The six temporary examples in data/demo-orders.json are separate from official records.

## Run locally

Use Node 24 and PostgreSQL. From the repository root:

1. Run `npm ci` and copy `.env.example` to `.env`.
2. Set `DATABASE_URL` and `DIRECT_URL` to your PostgreSQL database URLs. Both may point to the same local database. Set `ORDER_DATASET=demo` to display temporary examples. Choose a private `ORDER_EDITOR_KEY` to enable status updates.
3. Run `npm run db:deploy`, then `npx prisma generate`.
4. Run `npm run import -- data/demo-orders.json --demo`.
5. Run `npm run dev` and open the localhost URL printed in the terminal.

Sign into the staff register and priorities page with username `staff` and the private editor key as the password. A missing key locks staff routes. Customers use `/track` with their reference and email. For the temporary demo, try `DEMO-1001` and `customer1@example.test`.

## Workflow and service targets

Received → Documents checked → Submitted → Issued → Delivered. Staff may put an undelivered order **On hold** with a reason. Resume restores the saved stage. Duplicate submissions at the same revision create one audit event. The migration maps legacy “In review” to “Documents checked”, “Completed” to “Issued”, and “Held” to “On hold”. Historical events retain their original labels.

| Service | Working days from receipt | Due for receipt on Fri 8 Jan 2027 |
| --- | ---: | --- |
| POLICE_CERT | 10 | Fri 22 Jan |
| APOSTILLE | 7 | Tue 19 Jan |
| FINGERPRINT | 3 | Wed 13 Jan |

## Part 2 — Today’s Priorities

An operator opening the queue on 11 January 2027 sees up to ten undelivered orders they can advance. For each order, PaperTrail takes the earlier available service SLA or customer deadline, sorts earliest first, and breaks ties by order reference. Each recommendation names the controlling deadline, its date, its urgency and the next stage. A customer commitment can therefore move an order ahead of one with an earlier receipt date.

Held orders due within two working days or already late appear in a separate blocked list, so staff can follow up without consuming an actionable slot. Delivered orders, orders with unknown stages and orders missing both dates do not enter the queue. The same fixed assessment date and weekday rules drive the register filters and recommendations.

## Assumptions

- Receipt is day zero. Count Monday through Friday in UTC, without a holiday calendar. A hold does not extend a deadline.
- Late means due before 11 January 2027. At risk means due from 11 through 13 January inclusive. Delivered orders are closed.
- A known service and receipt date determine the SLA even if the source includes conflicting SLA fields. When calculation is impossible, retain an explicitly supplied due date. Legacy records without a service can use a supplied working-day count. Missing inputs remain unknown.
- An imported hold needs a valid previous stage to resume. Staff should correct missing source information and reimport.
- Optional mapping keys include `service`, `email`, `receivedDate`, `slaWorkingDays`, `slaDue`, `customerDeadline` and `previousStage`. Use YYYY-MM-DD dates. Reimport the correct source after migration to populate service and receipt fields.

## Import the official file

The importer accepts a JSON array or an object containing an `orders` array. Default paths are `id`, `description` and `status`. Only the identifier is required. Numeric identifiers must be safe integers. Use strings for leading zeros or longer identifiers. For another structure, supply a mapping JSON file. For example:

```json
{
  "root": "data.orders",
  "reference": "order.number",
  "description": "service.name",
  "status": "tracking.status"
}
```

These paths illustrate the mapping format. The official file has yet to be inspected. After checking its actual shape, run:

```sh
npm run import -- /path/to/orders.json --mapping /path/to/mapping.json --dry-run
npm run import -- /path/to/orders.json --mapping /path/to/mapping.json
```

Omit `--mapping` for the default paths. A dry run validates every row without connecting to PostgreSQL. Duplicate references and malformed rows fail the batch. A successful import upserts by dataset and reference in one transaction, retains the source JSON, and preserves operator status changes. Records absent from a later file remain in the register. Use `ORDER_DATASET=official` to display official records. Importing has no effect on which dataset the app displays.

## Verification

```sh
npm run lint
npm test
# Include PostgreSQL integration tests using the development database in .env
RUN_DB_TESTS=1 node --env-file=.env node_modules/vitest/vitest.mjs run
npm run typecheck
npm run build
npm start
```

The readiness endpoint at `/api/health` queries PostgreSQL and returns HTTP 200 on success or 503 when unavailable. Status updates require the editor key, validate all input server-side, and use the observed revision to prevent lost updates. Each update and its history entry commit together.

## Deploy with Neon and Vercel

1. Create or select a Neon project. Configure the pooled runtime URL as `DATABASE_URL` and the direct migration URL as `DIRECT_URL`, retaining the TLS settings supplied by Neon.
2. With the intended production environment variables set in a trusted terminal, run `npm ci`, `npm run db:deploy` and the verified import command. Check the target database before running migrations or imports.
3. Link this project root to Vercel using the Next.js preset and Node 24. Configure the two database URLs, `ORDER_DATASET`, and the editor key in Vercel's environment settings. Use a separate database or Neon branch for preview deployments.
4. Deploy using the default `npm run build` command. It generates Prisma Client and builds Next.js. Migrations and data imports are separate release steps.
5. Run `node scripts/verify-deployment.mjs https://YOUR-DEPLOYMENT.vercel.app` to check PostgreSQL readiness, the customer tracking form and staff access controls. Open a known order and verify it against the source. Protect the deployment appropriately before importing private order details.

## Layout

- `src/domain` contains data mapping, validation and current-status selection.
- `src/server` contains Prisma access, register queries and transactional updates.
- `src/app` contains App Router pages, the status form/action and readiness route.
- `prisma` contains the schema and versioned SQL migration.
- `scripts/import-orders.ts` imports either dataset.


## Submission materials and limitations

The repository contains the application, SQL migrations, temporary demo dataset, tests, [task tracker](TASKS.md) and [four-minute demo script](DEMO.md). The official JSON, a hosted URL and a recorded demo have not been supplied. The script can be recorded against the local project. Share the repository, recording and verified deployment URLs with the submission once available.

Staff use a shared editor credential. The audit records the change, reason and time but does not identify individual employees. Public lookup reveals only the matched reference and stage. It uses reference and email as a lookup pair and has no email ownership challenge or application-level rate limiter.

## AI usage

OpenAI Codex assisted with implementation, migrations, tests, local PostgreSQL verification, build checks and submission documentation. Automated checks exercised the demo data and defined workflow. Official dataset compatibility and a hosted deployment still require verification.
