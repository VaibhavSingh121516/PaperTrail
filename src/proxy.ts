import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

// Customer tracking is public. Order lists, notes and audit records require staff access.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/track" || path === "/api/health") return NextResponse.next();
  const expected = process.env.ORDER_EDITOR_KEY;
  const header = request.headers.get("authorization") ?? "";
  const value = header.startsWith("Basic ")
    ? Buffer.from(header.slice(6), "base64").toString()
    : "";
  const digest = (text: string) => createHash("sha256").update(text).digest();
  if (expected && timingSafeEqual(digest(value), digest("staff:" + expected)))
    return NextResponse.next();
  return new NextResponse("Staff sign-in required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="PaperTrail staff"',
      "Cache-Control": "no-store",
    },
  });
}
export const config = {
  matcher: ["/((?!_next/static/|_next/image$|favicon.ico$).*)"],
};
