import { describe, expect, it } from "vitest";
import { makeImagePdf, orderReceipt, receiptText } from "./receipt";

describe("service receipts", () => {
  it("includes current payment and fulfillment status and printing totals", () => {
    const r = orderReceipt({
      order_reference: "CS-123",
      created_at: "2027-01-01T12:00:00Z",
      business_snapshot: {
        id: "business",
        name: "Campus Print",
        image_media_id: "image",
      },
      student_snapshot: { fullName: "Student", campus: "Main" },
      form_details: { category: "printing", pages: 4, collection: "delivery" },
      pricing_snapshot: {
        printing: 400,
        platform: 550,
        cover: 0,
        binding: 0,
        delivery: 900,
        total: 1850,
        upfront: 925,
        remaining: 925,
      },
      payment_status: "verified",
      fulfillment_status: "delivered",
      delivery_id: "123456",
    });
    expect(r.imageBusinessId).toBe("business");
    expect(r.total).toBe(1850);
    expect(receiptText(r)).toContain("Payment status: verified");
    expect(receiptText(r)).toContain("Order status: delivered");
    expect(receiptText(r)).toContain("123456");
  });
  it("creates a PDF with byte offsets pointing to its objects", async () => {
    const pdf = makeImagePdf(new Uint8Array([255, 216, 255, 217]), 1, 1);
    expect(pdf.type).toBe("application/pdf");
    const bytes = new Uint8Array(await pdf.arrayBuffer()),
      text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    const start = Number(text.match(/startxref\n(\d+)/)?.[1]);
    expect(new TextDecoder().decode(bytes.slice(start, start + 4))).toBe(
      "xref",
    );
  });
  it("represents the barber advance as the initial payment", () => {
    const r = orderReceipt({
      order_reference: "CS-1",
      created_at: "2027-01-01",
      business_snapshot: { name: "Barber" },
      student_snapshot: {},
      form_details: {
        category: "barbershop",
        appointmentDate: "2027-01-02",
        appointmentTime: "09:00",
      },
      pricing_snapshot: { campusFee: 1000, barberAdvance: 2000, total: 3000 },
    });
    expect(r).toMatchObject({
      total: 3000,
      upfront: 3000,
      remaining: 0,
      collectionMethod: "Appointment",
    });
  });
});
