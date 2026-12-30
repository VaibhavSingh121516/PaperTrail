"use server";

import { timingSafeEqual, createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { statuses } from "../../../domain/workflow";
import { changeStatus } from "../../../server/orders";

const input = z.object({
  id: z.string().cuid(),
  revision: z
    .string()
    .regex(/^\d+$/)
    .pipe(z.coerce.number<string>().int().nonnegative()),
  status: z.enum([...statuses, "Resume"]),
  reason: z.string().max(1000).optional(),
  key: z.string().min(1).max(1024),
});
const digest = (value: string) => createHash("sha256").update(value).digest();

export async function saveStatus(previous: string, form: FormData) {
  const parsed = input.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Enter a status and editor key, then try again.";
  const { id, revision, status, key } = parsed.data;
  const expected = process.env.ORDER_EDITOR_KEY;
  if (!expected || !timingSafeEqual(digest(key), digest(expected)))
    return "The editor key was rejected.";
  try {
    const message = await changeStatus(
      id,
      revision,
      status,
      parsed.data.reason,
    );
    revalidatePath("/orders/" + id);
    revalidatePath("/");
    return message;
  } catch {
    return "The update could not be confirmed. Reload the order before retrying.";
  }
}
