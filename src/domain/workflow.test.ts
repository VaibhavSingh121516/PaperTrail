import { describe, it, expect } from "vitest";
import { addWorkingDays, priorities, transition, urgency } from "./workflow";
import { parseOrders } from "./import-orders";

describe("11 January 2027 assessment", () => {
  it("excludes the receipt day and skips weekends", () => {
    expect(addWorkingDays("2027-01-08", 1)).toBe("2027-01-11");
    expect(addWorkingDays("2027-01-09", 2)).toBe("2027-01-12");
    expect(addWorkingDays("2026-12-31", 0)).toBe("2026-12-31");
  });
  it.each([
    ["2027-01-08", "Late"],
    ["2027-01-11", "At risk"],
    ["2027-01-13", "At risk"],
    ["2027-01-14", "On track"],
    [null, "Unknown"],
  ])("classifies %s", (due, expected) => expect(urgency(due)).toBe(expected));
  it.each([
    ["POLICE_CERT", "2027-01-22"],
    ["APOSTILLE", "2027-01-19"],
    ["FINGERPRINT", "2027-01-13"],
  ])(
    "derives the %s target from Friday receipt despite conflicting legacy inputs",
    (service, due) => {
      const [row] = parseOrders([
        {
          id: 1,
          service,
          receivedDate: "2027-01-08",
          slaWorkingDays: 1,
          slaDue: "2027-01-09",
        },
      ]);
      expect(row.slaDue).toBe(due);
    },
  );
  it.each(["Received", "Documents checked", "Submitted", "Issued"])(
    "restores %s exactly after a hold",
    (stage) => {
      const held = transition(stage, "On hold", "Awaiting signature", null);
      expect(transition(held.status, "Resume", "", held.resumeStage)).toEqual({
        status: stage,
        resumeStage: null,
        reason: null,
      });
    },
  );
  it("rejects unsupported service, legacy stages and invalid resume points", () => {
    for (const fields of [
      { service: "OTHER" },
      { status: "Completed" },
      { status: "Held" },
      { previousStage: "Delivered" },
    ]) {
      expect(() => parseOrders([{ id: 1, ...fields }])).toThrow();
    }
    expect(
      parseOrders([{ id: 1, service: "FINGERPRINT" }])[0].slaDue,
    ).toBeNull();
  });
  it("requires both SLA inputs and rejects impossible dates", () => {
    const [a, b, c] = parseOrders([
      { id: 1, receivedDate: "2027-01-01" },
      { id: 2, slaWorkingDays: 5 },
      { id: 3, receivedDate: "2027-01-08", slaWorkingDays: 1 },
    ]);
    expect([a.slaDue, b.slaDue, c.slaDue]).toEqual([null, null, "2027-01-11"]);
    expect(() => parseOrders([{ id: 1, slaDue: "2027-02-30" }])).toThrow();
  });
  it.each([
    ["Received", "Issued", ""],
    ["Delivered", "On hold", "issue"],
    ["Documents checked", "On hold", " "],
    ["On hold", "Issued", ""],
    ["On hold", "Resume", ""],
    ["Received", "Resume", ""],
  ])("rejects %s to %s", (from, to, reason) =>
    expect(() => transition(from, to, reason, null)).toThrow(),
  );
  it("orders by earliest available deadline, separates urgent holds and caps at ten", () => {
    const row = {
      id: "x",
      reference: "A",
      status: "Received",
      slaDue: "2027-01-20",
      customerDeadline: null,
    };
    const result = priorities([
      ...Array.from({ length: 12 }, (_, i) => ({ ...row, reference: "F" + i })),
      { ...row, customerDeadline: "2027-01-08" },
      { ...row, reference: "B", status: "On hold", slaDue: "2027-01-13" },
      { ...row, reference: "C", status: "On hold" },
      { ...row, reference: "D", status: "Delivered", slaDue: "2027-01-01" },
      { ...row, reference: "E", slaDue: null },
    ]);
    expect(result.actionable).toHaveLength(10);
    expect(result.actionable[0]).toMatchObject({
      reference: "A",
      explanation: expect.stringContaining("Customer deadline 2027-01-08"),
    });
    expect(
      result.actionable.slice(1).every((r) => r.reference.startsWith("F")),
    ).toBe(true);
    expect(result.blocked.map((r) => r.reference)).toEqual(["B"]);
  });
});
