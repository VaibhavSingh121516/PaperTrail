import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { PrismaClient, type Prisma } from "@prisma/client";
import { parseOrders } from "../src/domain/import-orders.ts";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      mapping: { type: "string" },
      demo: { type: "boolean" },
      "dry-run": { type: "boolean" },
    },
  });
  if (positionals.length !== 1)
    throw new Error(
      "Usage: npm run import -- FILE [--mapping FILE] [--dry-run] [--demo]",
    );
  const json = async (file: string): Promise<unknown> =>
    JSON.parse(await readFile(file, "utf8"));
  const rows = parseOrders(
    await json(positionals[0]),
    values.mapping ? await json(values.mapping) : {},
  );
  const dataset = values.demo ? "demo" : "official";
  if (!values["dry-run"]) {
    const db = new PrismaClient();
    try {
      await db.$transaction(
        async (tx) => {
          for (const row of rows) {
            const data = { ...row, raw: row.raw as Prisma.InputJsonObject };
            const { resumeStage, ...source } = data;
            await tx.order.upsert({
              where: {
                dataset_reference: { dataset, reference: row.reference },
              },
              create: { dataset, ...source, resumeStage },
              update: { ...source, revision: { increment: 1 } },
            });
            await tx.order.updateMany({
              where: { dataset, reference: row.reference, override: null },
              data: { resumeStage },
            });
          }
        },
        { timeout: 120000 },
      );
    } finally {
      await db.$disconnect();
    }
  }
  console.log(
    `${values["dry-run"] ? "Validated" : "Imported"} ${rows.length} ${dataset} orders.`,
  );
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Import failed.");
  process.exitCode = 1;
});
