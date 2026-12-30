import { describe, expect, it } from "vitest";
import { currentStatus, parseOrders } from "./import-orders";

describe("import validation", () => {
  it("maps nested fields and retains the full source record", () => {
    const row = { item: { number: 42 }, stage: "On hold", extra: [1, 2] };
    expect(
      parseOrders(
        { data: { rows: [row] } },
        { root: "data.rows", reference: "item.number", status: "stage" },
      ),
    ).toMatchObject([
      { reference: "42", sourceStatus: "On hold", description: null, raw: row },
    ]);
  });
  it("keeps missing fields unknown", () => {
    expect(parseOrders({ orders: [{ id: "001" }] })[0]).toMatchObject({
      reference: "001",
      sourceStatus: null,
      description: null,
    });
  });
  it.each(
    [
      {},
      [null],
      [{}],
      [{ id: " " }],
      [{ id: 1 }, { id: "1" }],
      [{ id: 1, status: {} }],
    ].map((input) => ({ input })),
  )("rejects malformed input or duplicate identifiers", ({ input }) =>
    expect(() => parseOrders(input)).toThrow(),
  );
  it("lets a tracked status take precedence over the source", () => {
    expect(currentStatus({ override: "Sent", sourceStatus: "On hold" })).toBe(
      "Sent",
    );
    expect(currentStatus({ override: null, sourceStatus: "On hold" })).toBe(
      "On hold",
    );
  });
});
