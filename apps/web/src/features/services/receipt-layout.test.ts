import { describe, expect, it, vi } from "vitest";
import { drawReceipt } from "./receipt-layout";
import { orderReceipt } from "./receipt";

describe("professional receipt layout", () => {
  it("places student and business information in separate columns and includes payment details", () => {
    const calls: Array<{ text: string; x: number; y: number }> = [];
    const ctx = {
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      drawImage: vi.fn(),
      fillText: (text: string, x: number, y: number) =>
        calls.push({ text, x, y }),
    } as unknown as CanvasRenderingContext2D;
    drawReceipt(ctx, {
      reference: "CS-1",
      serviceType: "Printing",
      student: "Student A",
      business: "Print Shop",
      date: "2027-01-01 10:00",
      paymentMethod: "Telebirr",
      transactionId: "TX-1",
      paymentStatus: "verified",
      lines: [
        { label: "Printing", amount: 400 },
        { label: "Platform fee", amount: 200 },
      ],
      total: 600,
      upfront: 300,
      remaining: 300,
    });
    expect(calls.find((c) => c.text === "Student A")?.x).toBe(88);
    expect(calls.find((c) => c.text === "Print Shop")?.x).toBe(644);
    expect(calls.some((c) => c.text === "Campus Platform")).toBe(true);
    expect(calls.some((c) => c.text === "TX-1")).toBe(true);
    expect(calls.some((c) => c.text === "Payment breakdown")).toBe(true);
  });
  it("includes the full barber service price and separates the advance", () => {
    const receipt = orderReceipt({
      order_reference: "CS-2",
      created_at: "2027-01-01",
      business_snapshot: { name: "Barber" },
      student_snapshot: { fullName: "Student" },
      form_details: { category: "barbershop" },
      pricing_snapshot: {
        servicePrice: 10000,
        campusFee: 1000,
        barberAdvance: 2000,
        total: 3000,
      },
      payment_method: "telebirr",
      payment_reference: "TX-2",
    });
    expect(receipt).toMatchObject({
      total: 11000,
      upfront: 3000,
      remaining: 8000,
      transactionId: "TX-2",
      serviceType: "Barbershop",
    });
  });
});
