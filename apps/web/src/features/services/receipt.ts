import { drawReceipt } from "./receipt-layout";
import { escapeHtml } from "../../ui-utils";

export type ReceiptLine = { label: string; amount: number };
export type ServiceReceipt = {
  reference: string;
  serviceType?: string;
  paymentMethod?: string;
  transactionId?: string;
  business: string;
  student: string;
  date: string;
  lines: ReceiptLine[];
  total: number;
  upfront: number;
  remaining: number;
  collectionReference?: string;
  businessLocation?: string;
  businessContact?: string;
  service?: string;
  collectionMethod?: string;
  studentPhone?: string;
  studentEmail?: string | null;
  imageBusinessId?: string;
  studentCampus?: string;
  paymentStatus?: string;
  fulfillmentStatus?: string;
};
const etb = (n: number) => (n / 100).toFixed(2) + " ETB";
const appointmentTime = (value: string) => {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
};
export function receiptText(r: ServiceReceipt) {
  return [
    "URHIDU Campus • Service receipt",
    "Order: " + r.reference,
    "Date: " + r.date,
    "Business: " + r.business,
    "Student: " + r.student,
    ...(r.businessLocation ? ["Location: " + r.businessLocation] : []),
    ...(r.businessContact ? ["Business contact: " + r.businessContact] : []),
    ...(r.studentCampus ? ["Campus: " + r.studentCampus] : []),
    ...(r.studentPhone ? ["Phone: " + r.studentPhone] : []),
    ...(r.studentEmail ? ["Email: " + r.studentEmail] : []),
    ...(r.service ? ["Service: " + r.service] : []),
    ...r.lines.map((l) => l.label + ": " + etb(l.amount)),
    "Total: " + etb(r.total),
    "Upfront: " + etb(r.upfront),
    "Remaining: " + etb(r.remaining),
    ...(r.collectionMethod ? ["Collection method: " + r.collectionMethod] : []),
    ...(r.collectionReference
      ? ["Collection / delivery ID: " + r.collectionReference]
      : []),
    ...(r.paymentStatus ? ["Payment status: " + r.paymentStatus] : []),
    ...(r.fulfillmentStatus ? ["Order status: " + r.fulfillmentStatus] : []),
  ].join("\n");
}
export function orderReceipt(o: any): ServiceReceipt {
  const b = o.business_snapshot ?? {},
    s = o.student_snapshot ?? {},
    d = o.form_details ?? {},
    p = o.pricing_snapshot ?? {};
  const barber = d.category === "barbershop";
  const lines: ReceiptLine[] =
    barber && typeof p.servicePrice === "number"
      ? [
          {
            label: p.serviceName || "Barbershop service",
            amount: p.servicePrice,
          },
          { label: "Campus platform fee", amount: p.campusFee ?? 1000 },
        ]
      : barber
        ? [
            { label: "Campus order fee", amount: p.campusFee ?? 0 },
            { label: "Barber advance", amount: p.barberAdvance ?? 0 },
          ]
        : [
            { label: "Printing", amount: p.printing ?? 0 },
            { label: "Platform fee", amount: p.platform ?? 0 },
            { label: "Color cover", amount: p.cover ?? 0 },
            { label: "Binding", amount: p.binding ?? 0 },
            { label: "Delivery", amount: p.delivery ?? 0 },
          ];
  const total =
    barber && typeof p.servicePrice === "number"
      ? p.servicePrice + (p.campusFee ?? 1000)
      : (p.total ?? 3000);
  const upfront = barber
    ? (p.campusFee ?? 1000) + (p.barberAdvance ?? 2000)
    : (p.upfront ?? total);
  return {
    reference: o.order_reference,
    serviceType: barber ? "Barbershop" : "Printing",
    paymentMethod: o.payment_method,
    transactionId: o.payment_reference,
    business: b.name ?? "Business",
    student: s.fullName ?? "Student",
    date: new Date(o.created_at).toLocaleString(),
    lines,
    total,
    upfront,
    remaining: barber ? Math.max(0, total - upfront) : (p.remaining ?? 0),
    imageBusinessId: b.image_media_id ? b.id : undefined,
    businessLocation: b.location,
    businessContact: b.contact,
    studentPhone: s.phone,
    studentEmail: s.email,
    studentCampus: s.campus,
    service: [
      b.service_name ?? p.serviceName,
      barber
      ? [d.appointmentDate, appointmentTime(String(d.appointmentTime ?? ""))].join(" ")
        : d.pages + " pages",
    ]
      .filter(Boolean)
      .join(" · "),
    collectionMethod: barber
      ? "Appointment"
      : d.collection === "delivery"
        ? "Delivery to dorm"
        : "Collect yourself",
    collectionReference: o.collection_id || o.delivery_id,
    paymentStatus: o.payment_status,
    fulfillmentStatus: o.fulfillment_status ?? "submitted",
  };
}
// Render with the browser's fonts so names in local scripts are preserved in the PDF.
export async function receiptPdf(r: ServiceReceipt): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext("2d")!;
  let logo: ImageBitmap | undefined;
  try {
    const response = await fetch("/campus-mark.png");
    if (response.ok) logo = await createImageBitmap(await response.blob());
  } catch {
    /* The Campus wordmark remains available. */
  }
  drawReceipt(ctx, r, logo);
  logo?.close();
  const jpeg = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not create receipt."))),
      "image/jpeg",
      0.92,
    ),
  );
  return makeImagePdf(
    new Uint8Array(await jpeg.arrayBuffer()),
    canvas.width,
    canvas.height,
  );
}
export function makeImagePdf(
  jpeg: Uint8Array,
  width: number,
  height: number,
): Blob {
  const encoder = new TextEncoder(),
    chunks: Uint8Array[] = [],
    offsets = [0];
  let size = 0;
  const add = (v: string | Uint8Array) => {
    const bytes = typeof v === "string" ? encoder.encode(v) : v;
    chunks.push(bytes);
    size += bytes.length;
  };
  const object = (n: number, body: string) => {
    offsets[n] = size;
    add(n + " 0 obj\n" + body + "\nendobj\n");
  };
  add("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(
    3,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>",
  );
  offsets[4] = size;
  add(
    "4 0 obj\n<< /Type /XObject /Subtype /Image /Width " +
      width +
      " /Height " +
      height +
      " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
      jpeg.length +
      " >>\nstream\n",
  );
  add(jpeg);
  add("\nendstream\nendobj\n");
  const stream = "q 595 0 0 842 0 0 cm /Im0 Do Q";
  object(
    5,
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  );
  const xref = size;
  add("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i++)
    add(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  add("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}
export async function downloadReceipt(r: ServiceReceipt) {
  const url = URL.createObjectURL(await receiptPdf(r));
  const a = document.createElement("a");
  a.href = url;
  a.download =
    "campus-" + String(r.reference).replace(/[^a-z0-9-]/gi, "") + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function receiptSummary(r: ServiceReceipt) {
  return `<div class="service-order-receipt"><h3>Order summary</h3><dl><div><dt>Reference</dt><dd>${escapeHtml(r.reference)}</dd></div>
    ${r.lines.map((l) => `<div><dt>${escapeHtml(l.label)}</dt><dd>${etb(l.amount)}</dd></div>`).join("")}
    <div class="service-order-total"><dt>Total</dt><dd>${etb(r.total)}</dd></div>
    <div><dt>Upfront</dt><dd>${etb(r.upfront)}</dd></div><div><dt>Remaining</dt><dd>${etb(r.remaining)}</dd></div></dl></div>`;
}
