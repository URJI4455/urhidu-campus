// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { receiptText } from "./receipt";
import { barberSettlementTotals } from "./admin";
import { mountServiceOrder } from "./order-form";

describe("service presentation", () => {
  it("renders both payment selectors", () => {
    for (const category of ["barbershop", "printing"] as const) {
      const host = document.createElement("div");
      mountServiceOrder(host, { id: "b", name: "Business", category, location: "", hours: "",
        description: "", contact: "", prices: [] }, { fullName: "Student", phone: "123",
        email: null, campus: "Campus" }, async () => {});
      expect(host.querySelector("[name=paymentMethod]")).not.toBeNull();
    }
  });
  it("keeps daily barber amounts separate", () => {
    expect(barberSettlementTotals([{ business: "A", day: "2027-01-01", orders: 15 }])[0])
      .toMatchObject({ campusFee: 15000, barberAdvance: 30000 });
  });
  it("includes receipt amounts", () => {
    expect(receiptText({ reference: "A", business: "B", student: "C", date: "D",
      lines: [], total: 3000, upfront: 3000, remaining: 0 })).toContain("Total: 30.00 ETB");
  });
});
