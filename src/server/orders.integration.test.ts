import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { database } from "./database";
import {
  changeStatus,
  customerTracking,
  dataset,
  querySchema,
  register,
} from "./orders";

// Opt in with an explicitly configured development database.
describe.skipIf(process.env.RUN_DB_TESTS !== "1")(
  "PostgreSQL tracking workflow",
  () => {
    const prefix = "TEST-" + randomUUID();
    let id: string;
    beforeAll(async () => {
      const row = await database().order.create({
        data: {
          reference: prefix,
          dataset: dataset(),
          sourceStatus: "Received",
          slaDue: "2027-01-08",
          email: "test@example.test",
          raw: { employee: "Private" },
          description: "Internal note",
        },
      });
      id = row.id;
    });
    afterAll(async () => {
      await database().order.deleteMany({
        where: { dataset: dataset(), reference: { startsWith: prefix } },
      });
    });
    it("checks both credentials and returns only public fields", async () => {
      for (const input of [
        { reference: prefix, email: "wrong@example.test" },
        { reference: prefix + "?", email: "test@example.test" },
        { reference: prefix },
      ])
        expect(await customerTracking(input)).toBeNull();
      expect(
        await customerTracking({
          reference: prefix,
          email: "TEST@example.test",
        }),
      ).toEqual({ reference: prefix, status: "Received" });
    });
    it("enforces holds, exact replays, stale versions and sequential delivery", async () => {
      expect(await changeStatus(id, 0, "Delivered")).toContain("sequential");
      expect(await changeStatus(id, 0, "On hold", " ")).toContain("reason");
      const results = await Promise.all([
        changeStatus(id, 0, "On hold", "Waiting for review"),
        changeStatus(id, 0, "On hold", "Waiting for review"),
      ]);
      expect(results.sort()).toEqual(
        ["Status already saved.", "Status saved."].sort(),
      );
      expect(
        await customerTracking({
          reference: prefix,
          email: "test@example.test",
        }),
      ).toEqual({ reference: prefix, status: "On hold" });
      expect(await changeStatus(id, 0, "On hold", "Different")).toContain(
        "changed",
      );
      expect(await changeStatus(id, 1, "Documents checked")).toContain("Resume");
      for (const [index, stage] of [
        "Resume",
        "Documents checked",
        "Submitted",
        "Issued",
        "Delivered",
      ].entries())
        expect(await changeStatus(id, index + 1, stage)).toBe("Status saved.");
      expect(await changeStatus(id, 6, "Received")).toContain("no available");
      const events = await database().statusEvent.findMany({
        where: { orderId: id },
        orderBy: { id: "asc" },
      });
      expect(events.map((e) => e.status)).toEqual([
        "On hold",
        "Received",
        "Documents checked",
        "Submitted",
        "Issued",
        "Delivered",
      ]);
      expect(events[0].reason).toBe("Waiting for review");
    });
    it("rolls back the stage change when the audit insert fails", async () => {
      const row = await database().order.create({
        data: {
          dataset: dataset(),
          reference: prefix + "-rollback",
          sourceStatus: "Received",
          raw: {},
          events: { create: { revision: 0, status: "Received" } },
        },
      });
      await expect(changeStatus(row.id, 0, "Documents checked")).rejects.toThrow();
      expect(
        await database().order.findUniqueOrThrow({ where: { id: row.id } }),
      ).toMatchObject({ override: null, revision: 0 });
    });
    it("filters by SLA before pagination and excludes delivered and undated orders", async () => {
      for (const [suffix, due] of [
        ["late", "2027-01-10"],
        ["risk", "2027-01-13"],
        ["later", "2027-01-14"],
        ["unknown", null],
      ] as const)
        await database().order.create({
          data: {
            dataset: dataset(),
            reference: prefix + "-filter-" + suffix,
            sourceStatus: "Received",
            slaDue: due,
            raw: {},
          },
        });
      await database().order.create({
        data: {
          dataset: dataset(),
          reference: prefix + "-filter-closed",
          sourceStatus: "Delivered",
          slaDue: "2027-01-08",
          raw: {},
        },
      });
      for (const [risk, suffix] of [
        ["Late", "late"],
        ["At risk", "risk"],
      ]) {
        const result = await register(
          querySchema.parse({ q: prefix + "-filter-", risk }),
        );
        expect(result.orders.map((o) => o.reference)).toEqual([
          prefix + "-filter-" + suffix,
        ]);
      }
    });
  },
);
