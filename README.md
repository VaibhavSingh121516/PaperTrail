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

## Assignment rules

The assessment date is 11 January 2027. SLA working days run Monday through Friday, starting after receipt. A supplied SLA date takes precedence. Active orders due before the assessment date are late. Today through the next two working days (13 January inclusive) counts as at risk. Missing dates remain unknown. Priorities use the earlier available SLA or customer deadline, break ties by reference, and require a known actionable stage. Urgent held orders appear separately.

The provisional sequence follows the demo stages: Received → In review → Completed → Delivered. A hold requires a reason and remembers its previous stage. An imported hold can resume when its previous stage is supplied. Repeating the same change for the same revision produces one audit event.

Optional import mapping keys are `email`, `receivedDate`, `slaWorkingDays`, `slaDue`, `customerDeadline` and `previousStage`. Calendar dates use YYYY-MM-DD. After migrating an existing database, rerun the import with the correct mappings to populate the new fields.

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
5. Check `/api/health`, open a known order, and verify it against the source. Protect the deployment appropriately before importing private order details.

## Layout

- `src/domain` contains data mapping, validation and current-status selection.
- `src/server` contains Prisma access, register queries and transactional updates.
- `src/app` contains App Router pages, the status form/action and readiness route.
- `prisma` contains the schema and versioned SQL migration.
- `scripts/import-orders.ts` imports either dataset.
