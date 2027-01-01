import { describe, expect, it } from "vitest";
import {
  maintenanceModeFromSetting,
  maintenanceRequestAllowed,
} from "./maintenance.js";

describe("Campus maintenance mode", () => {
  it("defaults to OFF when no setting exists", () => {
    expect(maintenanceModeFromSetting(null)).toBe(false);
  });

  it("reads only boolean persisted values", () => {
    expect(maintenanceModeFromSetting({ setting_value: true })).toBe(true);
    expect(maintenanceModeFromSetting({ setting_value: false })).toBe(false);
    expect(() =>
      maintenanceModeFromSetting({ setting_value: "true" }),
    ).toThrow();
  });

  it("allows only infrastructure and verified admins during maintenance", () => {
    expect(maintenanceRequestAllowed("/healthz", false)).toBe(true);
    expect(maintenanceRequestAllowed("/api/v1/maintenance/status", false)).toBe(
      true,
    );
    expect(maintenanceRequestAllowed("/api/v1/auth/login", false)).toBe(true);
    expect(maintenanceRequestAllowed("/api/v1/auth/register", false)).toBe(
      false,
    );
    expect(maintenanceRequestAllowed("/api/v1/me", false)).toBe(false);
    expect(maintenanceRequestAllowed("/api/v1/me", true)).toBe(true);
    expect(maintenanceRequestAllowed("/api/v1/admin/overview", false)).toBe(
      false,
    );
    expect(maintenanceRequestAllowed("/api/v1/admin/overview", true)).toBe(
      true,
    );
    expect(
      maintenanceRequestAllowed("/api/v1/marketplace/listings", true),
    ).toBe(true);
  });
});
