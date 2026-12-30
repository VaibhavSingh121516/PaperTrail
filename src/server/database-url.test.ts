import { describe, expect, it } from "vitest";
import { postgresUrl } from "./database-url";

describe("PostgreSQL connection configuration", () => {
  it.each([
    "postgresql://localhost/papertrail",
    "postgres://localhost/papertrail",
  ])("supports %s", (url) => expect(postgresUrl.parse(url)).toBe(url));
  it.each([undefined, "", "https://localhost/papertrail", "not a URL"])(
    "rejects an unusable connection string",
    (url) => expect(postgresUrl.safeParse(url).success).toBe(false),
  );
});
