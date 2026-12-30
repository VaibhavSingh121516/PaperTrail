import assert from "node:assert/strict";

const origin = new URL(process.argv[2]).origin;
async function check(path, expectedStatus) {
  const response = await fetch(new URL(path, origin), {
    redirect: "manual",
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, expectedStatus, path);
  return response;
}

const health = await check("/api/health", 200);
assert.equal((await health.json()).status, "ready", "PostgreSQL readiness");
const tracking = await check("/track", 200);
assert.match(await tracking.text(), /Track your order/);
for (const path of ["/", "/priorities", "/orders/missing"]) {
  const response = await check(path, 401);
  assert.match(response.headers.get("www-authenticate") ?? "", /^Basic /);
}
console.log(`Verified database readiness, customer tracking page and staff access controls at ${origin}.`);
