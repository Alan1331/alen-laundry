import { describe, it, expect } from "vitest";
import { getDb } from "./db";

describe("database connection", () => {
  it("connects to the test database", async () => {
    const db = await getDb();
    expect(db.databaseName).toBe("alen_laundry_test");
    expect((await db.command({ ping: 1 })).ok).toBe(1);
  });
});
