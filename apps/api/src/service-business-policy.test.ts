import { describe, expect, it } from "vitest";
import { businessRemovalAction } from "./service-business-policy.js";

describe("business profile removal", () => {
  it("deletes an unused profile", () => {
    expect(businessRemovalAction({ hasOrders: false, hasSettlements: false }))
      .toBe("delete");
  });

  it("archives profiles with order or settlement history", () => {
    expect(businessRemovalAction({ hasOrders: true, hasSettlements: false }))
      .toBe("archive");
    expect(businessRemovalAction({ hasOrders: false, hasSettlements: true }))
      .toBe("archive");
  });
});
