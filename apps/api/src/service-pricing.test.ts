import { describe, expect, it } from "vitest";
import { barberInitialPayment, printingQuote } from "./service-pricing.js";

describe("service pricing", () => {
  it("keeps barber fee and advance separate", () => {
    expect(barberInitialPayment).toEqual({ campusFee: 1000, barberAdvance: 2000, total: 3000 });
  });
  it("calculates the brief's printing example", () => {
    expect(printingQuote({ pages: 8, pricePerPage: 8, colorCoverPages: 1,
      binding: true, deliveryFee: 9 })).toEqual({
      printing: 6400, platform: 950, cover: 2000, binding: 5000,
      delivery: 900, total: 15250, upfront: 7625, remaining: 7625,
    });
  });
  it("supports self collection and balances odd hundredths", () => {
    const quote = printingQuote({ pages: 1, pricePerPage: 1.01, colorCoverPages: 0,
      binding: false, deliveryFee: 0 });
    expect(quote.total).toBe(351);
    expect(quote.upfront + quote.remaining).toBe(quote.total);
  });
  it("rejects invalid quantities", () => {
    expect(() => printingQuote({ pages: 0, pricePerPage: 8, colorCoverPages: 0,
      binding: false, deliveryFee: 0 })).toThrow(RangeError);
  });
});
