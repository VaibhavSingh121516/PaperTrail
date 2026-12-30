import { z } from "zod";

import {
  addWorkingDays,
  serviceTargets,
  statuses,
  stages,
} from "./workflow.ts";

const object = z.record(z.string(), z.unknown());
const serviceTargetsKeys = Object.keys(
  serviceTargets,
) as (keyof typeof serviceTargets)[];
const identifier = z
  .union([z.string(), z.number().int().safe()])
  .pipe(z.coerce.string<string | number>().trim().min(1).max(160));
const statusText = z.enum(statuses);
const mappingSchema = z
  .object({
    email: z.string().default("email"),
    service: z.string().default("service"),
    slaDue: z.string().default("slaDue"),
    receivedDate: z.string().default("receivedDate"),
    slaWorkingDays: z.string().default("slaWorkingDays"),
    customerDeadline: z.string().default("customerDeadline"),
    previousStage: z.string().default("previousStage"),
    root: z.string().optional(),
    reference: z.string().default("id"),
    status: z.string().default("status"),
    description: z.string().default("description"),
  })
  .strict();

function readPath(input: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    if (typeof value === "object" && value && Object.hasOwn(value, key)) {
      return (value as Record<string, unknown>)[key];
    }
    return undefined;
  }, input);
}

export function parseOrders(input: unknown, mapping: unknown = {}) {
  const fields = mappingSchema.parse(mapping);
  const rows = fields.root
    ? readPath(input, fields.root)
    : Array.isArray(input)
      ? input
      : readPath(input, "orders");
  if (!Array.isArray(rows))
    throw new Error(
      "Expected an order array. Set root in the mapping file for a nested array.",
    );
  const seen = new Set<string>();
  return rows.map((row: unknown, index) => {
    const raw = object.safeParse(row);
    if (!raw.success) throw new Error(`Row ${index + 1}: expected an object.`);
    const ref = identifier.safeParse(readPath(row, fields.reference));
    if (!ref.success)
      throw new Error(
        `Row ${index + 1}: invalid reference at ${fields.reference}.`,
      );
    if (seen.has(ref.data))
      throw new Error(`Row ${index + 1}: duplicate reference.`);
    seen.add(ref.data);
    const status = statusText.nullish().safeParse(readPath(row, fields.status));
    const description = z
      .string()
      .trim()
      .max(1000)
      .nullish()
      .safeParse(readPath(row, fields.description));
    if (!status.success || !description.success)
      throw new Error(
        `Row ${index + 1}: invalid status or description. Check field mappings.`,
      );
    const metadata = z
      .object({
        email: z
          .email()
          .max(254)
          .transform((value) => value.toLowerCase())
          .nullish(),
        service: z.enum(serviceTargetsKeys).nullish(),
        receivedDate: z.iso.date().nullish(),
        slaDue: z.iso.date().nullish(),
        customerDeadline: z.iso.date().nullish(),
        slaWorkingDays: z.number().int().min(0).max(3650).nullish(),
        previousStage: z.enum(stages).exclude(["Delivered"]).nullish(),
      })
      .safeParse(
        Object.fromEntries(
          Object.entries(fields).map(([key, path]) => [
            key,
            readPath(row, path),
          ]),
        ),
      );
    if (!metadata.success)
      throw new Error(
        `Row ${index + 1}: invalid ${metadata.error.issues[0].path.join(".")}.`,
      );
    const m = metadata.data;
    const target = m.service ? serviceTargets[m.service] : m.slaWorkingDays;
    const calculated =
      m.receivedDate && target != null
        ? addWorkingDays(m.receivedDate, target)
        : null;
    return {
      service: m.service ?? null,
      receivedDate: m.receivedDate ?? null,
      email: m.email ?? null,
      slaDue: m.service && calculated ? calculated : (m.slaDue ?? calculated),
      customerDeadline: m.customerDeadline ?? null,
      resumeStage: m.previousStage ?? null,
      reference: ref.data,
      sourceStatus: status.data ?? null,
      description: description.data || null,
      raw: raw.data,
    };
  });
}

export function currentStatus(order: {
  override: string | null;
  sourceStatus: string | null;
}) {
  return order.override ?? order.sourceStatus;
}
