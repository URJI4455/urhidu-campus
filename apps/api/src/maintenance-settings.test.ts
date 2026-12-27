import { beforeEach, describe, expect, it, vi } from "vitest";
import { query } from "./db.js";
import { readMaintenanceMode } from "./maintenance-settings.js";

vi.mock("./db.js", () => ({ query: vi.fn() }));

describe("maintenance setting display status", () => {
  beforeEach(() => vi.resetAllMocks());

  it("defaults to off when the setting is absent", async () => {
    vi.mocked(query).mockResolvedValue({ rows: [] } as never);
    await expect(readMaintenanceMode()).resolves.toBe(false);
  });

  it.each([true, false])("reads the stored boolean %s", async (value) => {
    vi.mocked(query).mockResolvedValue({ rows: [{ setting_value: value }] } as never);
    await expect(readMaintenanceMode()).resolves.toBe(value);
  });

  it("reports invalid values and database failures", async () => {
    vi.mocked(query).mockResolvedValueOnce({ rows: [{ setting_value: "false" }] } as never);
    await expect(readMaintenanceMode()).rejects.toThrow("Invalid maintenance mode setting");
    vi.mocked(query).mockRejectedValueOnce(new Error("database unavailable"));
    await expect(readMaintenanceMode()).rejects.toThrow("database unavailable");
  });
});
