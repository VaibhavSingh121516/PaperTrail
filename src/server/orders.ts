import { Prisma } from "@prisma/client";
import { z } from "zod";
import { currentStatus } from "../domain/import-orders";
import {
  addWorkingDays,
  priorities,
  statuses,
  today,
  transition,
} from "../domain/workflow";
import { database } from "./database";

export function dataset() {
  return z
    .enum(["demo", "official"])
    .default("official")
    .parse(process.env.ORDER_DATASET);
}

export const querySchema = z.object({
  q: z.string().trim().max(160).default(""),
  status: z.enum(["", ...statuses]).default(""),
  risk: z.enum(["", "Late", "At risk"]).default(""),
  page: z.coerce.number().int().positive().max(1000000).default(1),
});

export async function register(query: z.infer<typeof querySchema>) {
  const db = database();
  const scope = { dataset: dataset() };
  const filters: Prisma.OrderWhereInput[] = [];
  if (query.q) {
    const contains = query.q.replace(/[\\%_]/g, "\\$&");
    filters.push({
      OR: [
        { reference: { contains, mode: "insensitive" } },
        { description: { contains, mode: "insensitive" } },
      ],
    });
  }
  if (query.status)
    filters.push({
      OR: [
        { override: query.status },
        { override: null, sourceStatus: query.status },
      ],
    });
  if (query.risk) {
    filters.push({
      slaDue:
        query.risk === "Late"
          ? { lt: today }
          : { gte: today, lte: addWorkingDays(today, 2) },
    });
    filters.push({
      OR: [
        { override: { not: "Delivered" } },
        {
          override: null,
          OR: [{ sourceStatus: null }, { sourceStatus: { not: "Delivered" } }],
        },
      ],
    });
  }
  const where: Prisma.OrderWhereInput = { ...scope, AND: filters };
  return db.$transaction(
    async (tx) => {
      const groups = await tx.order.groupBy({
        by: ["override", "sourceStatus"],
        where: scope,
        _count: true,
      });
      const statuses = new Map<string, number>();
      for (const group of groups) {
        const label = currentStatus(group);
        if (label)
          statuses.set(label, (statuses.get(label) ?? 0) + group._count);
      }
      const count = await tx.order.count({ where });
      const pages = Math.max(1, Math.ceil(count / 20));
      const page = Math.min(query.page, pages);
      const orders = await tx.order.findMany({
        where,
        orderBy: { reference: "asc" },
        skip: (page - 1) * 20,
        take: 20,
        select: {
          id: true,
          reference: true,
          description: true,
          slaDue: true,
          override: true,
          sourceStatus: true,
        },
      });
      return {
        orders,
        statuses: [...statuses].sort(([a], [b]) => a.localeCompare(b)),
        count,
        page,
        pages,
        total: groups.reduce((sum, item) => sum + item._count, 0),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

export function getOrder(id: string) {
  return database().order.findFirst({
    where: { id, dataset: dataset() },
    select: {
      id: true,
      reference: true,
      description: true,
      override: true,
      sourceStatus: true,
      revision: true,
      resumeStage: true,
      service: true,
      receivedDate: true,
      slaDue: true,
      events: { orderBy: { id: "desc" } },
    },
  });
}

export async function changeStatus(
  id: string,
  revision: number,
  status: string,
  reason = "",
) {
  return database().$transaction(async (tx) => {
    const where = { id, dataset: dataset(), revision };
    const stale = "This order changed. Reload it before saving.";
    const row = await tx.order.findFirst({
      where: { id, dataset: where.dataset },
      select: {
        override: true,
        sourceStatus: true,
        resumeStage: true,
        revision: true,
      },
    });
    if (!row) return stale;
    async function replay() {
      const event = await tx.statusEvent.findUnique({
        where: { orderId_revision: { orderId: id, revision } },
      });
      return event?.command === status &&
        event.reason === (status === "On hold" ? reason.trim() : null)
        ? "Status already saved."
        : stale;
    }
    if (row.revision !== revision) return replay();
    const previous = currentStatus(row);
    let result;
    try {
      result = transition(previous, status, reason, row.resumeStage);
    } catch (error) {
      return error instanceof Error ? error.message : "Invalid transition.";
    }
    const update = await tx.order.updateMany({
      where,
      data: {
        override: result.status,
        resumeStage: result.resumeStage,
        revision: { increment: 1 },
      },
    });
    if (!update.count) return replay();
    await tx.statusEvent.create({
      data: {
        orderId: id,
        revision,
        command: status,
        previous,
        status: result.status,
        reason: result.reason,
      },
    });
    return "Status saved.";
  });
}

export async function todaysPriorities() {
  const rows = await database().order.findMany({
    where: {
      dataset: dataset(),
      OR: [{ slaDue: { not: null } }, { customerDeadline: { not: null } }],
    },
    select: {
      id: true,
      reference: true,
      sourceStatus: true,
      override: true,
      slaDue: true,
      customerDeadline: true,
    },
  });
  return priorities(
    rows.map((row) => ({ ...row, status: currentStatus(row) })),
  );
}

const credentials = z.object({
  reference: z.string().trim().min(1).max(160),
  email: z
    .string()
    .trim()
    .pipe(z.email())
    .transform((value) => value.toLowerCase()),
});
export async function customerTracking(input: unknown) {
  const parsed = credentials.safeParse(input);
  if (!parsed.success) return null;
  const row = await database().order.findFirst({
    where: { dataset: dataset(), ...parsed.data },
    select: { reference: true, override: true, sourceStatus: true },
  });
  if (!row) return null;
  const stage = currentStatus(row);
  const status = statuses.find((label) => label === stage) ?? "Processing";
  return { reference: row.reference, status };
}
