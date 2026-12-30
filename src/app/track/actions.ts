"use server";
import { customerTracking } from "../../server/orders";
export type Lookup =
  { reference: string; status: string } | { message: string } | null;
export async function lookup(_: Lookup, form: FormData): Promise<Lookup> {
  try {
    return (
      (await customerTracking(Object.fromEntries(form))) ?? {
        message: "No matching order found.",
      }
    );
  } catch {
    return { message: "Tracking is temporarily unavailable." };
  }
}
