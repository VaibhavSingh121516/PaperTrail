import { Prisma } from "@prisma/client";
import { z } from "zod";
import { currentStatus } from "../domain/import-orders";
import { database } from "./database";

export function dataset() {
  return z
    .enum(["demo", "official"])
    .default("official")
    .parse(process.env.ORDER_DATASET);
}

export const querySchema = z.object({
  q: z.string().trim().max(160).default(""),
  status: z.string().max(120).default(""),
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
      events: { orderBy: { id: "desc" } },
    },
  });
}

export async function changeStatus(
  id: string,
  revision: number,
  status: string,
) {
  return database().$transaction(async (tx) => {
    const where = { id, dataset: dataset(), revision };
    const row = await tx.order.findFirst({
      where,
      select: { override: true, sourceStatus: true },
    });
    if (!row) return "This order changed. Reload it before saving.";
    const previous = currentStatus(row);
    if (previous === status) return "The order already has this status.";
    const update = await tx.order.updateMany({
      where,
      data: { override: status, revision: { increment: 1 } },
    });
    if (!update.count) return "This order changed. Reload it before saving.";
    await tx.statusEvent.create({ data: { orderId: id, status, previous } });
    return "Status saved.";
  });
}
