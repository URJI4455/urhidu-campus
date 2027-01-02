// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { receiptText } from "./receipt";
import { barberSettlementTotals } from "./admin";
import {
  clearServiceOrderIdempotencyKey,
  getServiceOrderIdempotencyKey,
  mountServiceOrder,
  serviceOrderStorageKey,
} from "./order-form";

describe("service presentation", () => {
  it("renders payment controls and safely displays profile information", () => {
    const host = document.createElement("div");
    mountServiceOrder(host, {
      id: "b", name: "<img src=x>", category: "printing", location: "", hours: "",
      description: "", contact: "", prices: [],
    }, {
      fullName: "<img src=x onerror=alert(1)>", phone: "123",
      email: null, campus: "Campus",
    }, async () => {});
    expect(host.querySelector("[name=paymentMethod]")).not.toBeNull();
    expect(host.querySelector("img")).toBeNull();
    expect(host.querySelector(".student-details")?.textContent)
      .toContain("<img src=x onerror=alert(1)>");
    expect(host.querySelector(".service-order-business-name")?.textContent)
      .toBe("<img src=x>");
  });
  it("shows a quote that matches the server's printing calculation", () => {
    const host = document.createElement("div");
    mountServiceOrder(host, {
      id: "printing-1", name: "Print shop", category: "printing", location: "",
      hours: "", description: "", contact: "",
      prices: [{ id: "bw", name: "Black & White", hundredths: 800 }],
    }, {
      fullName: "Student", phone: "123", email: null, campus: "Campus",
    }, async () => {});
    const form = host.querySelector("form")!;
    (form.querySelector("[name=priceId]") as HTMLSelectElement).value = "bw";
    (form.querySelector("[name=pages]") as HTMLInputElement).value = "8";
    (form.querySelector("[name=colorCoverPages]") as HTMLInputElement).value = "1";
    (form.querySelector("[name=binding]") as HTMLInputElement).checked = true;
    form.querySelector("[name=pages]")?.dispatchEvent(new Event("input"));
    expect(host.querySelector(".order-quote")?.textContent)
      .toContain("Estimated total: 143.50 ETB");
    expect(host.querySelector(".order-quote")?.textContent)
      .toContain("Estimated 50% upfront: 71.75 ETB");
  });
  it("reuses an order idempotency key until the request succeeds", () => {
    sessionStorage.clear();
    const first = getServiceOrderIdempotencyKey("business");
    expect(getServiceOrderIdempotencyKey("business")).toBe(first);
    expect(sessionStorage.getItem(serviceOrderStorageKey("business"))).toBe(first);
    clearServiceOrderIdempotencyKey("business");
    expect(sessionStorage.getItem(serviceOrderStorageKey("business"))).toBeNull();
  });
  it("keeps daily barber amounts separate", () => {
    expect(barberSettlementTotals([{ business: "A", day: "2027-01-01", orders: 15 }])[0])
      .toMatchObject({ campusFee: 15000, barberAdvance: 30000 });
  });
  it("includes receipt amounts", () => {
    expect(receiptText({ reference: "A", business: "B", student: "C", date: "D",
      lines: [], total: 3000, upfront: 3000, remaining: 0,
      studentCampus: "HU Main Campus", studentPhone: "0912", paymentStatus: "pending" }))
      .toContain("Total: 30.00 ETB");
    expect(receiptText({ reference: "A", business: "B", student: "C", date: "D",
      lines: [], total: 3000, upfront: 3000, remaining: 0,
      studentCampus: "HU Main Campus", studentPhone: "0912", paymentStatus: "pending" }))
      .toContain("Campus: HU Main Campus");
  });
});
