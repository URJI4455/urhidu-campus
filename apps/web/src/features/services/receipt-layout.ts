import type { ServiceReceipt } from "./receipt";

type ImageSource = CanvasImageSource | undefined;
const ink = "#182b43",
  muted = "#52647a",
  navy = "#10376a",
  blue = "#145da0",
  line = "#d8e2ee";
export function drawReceipt(
  ctx: CanvasRenderingContext2D,
  r: ServiceReceipt,
  logo?: ImageSource,
) {
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    stroke?: string,
  ) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  };
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    bold = false,
    max = 520,
  ) => {
    ctx.font = `${bold ? "700" : "400"} ${size}px "Segoe UI", Arial, sans-serif`;
    ctx.fillStyle = color;
    const str = String(value || "—");
    ctx.fillText(str, x, y, max);
  };
  const label = (v: string, x: number, y: number) =>
    text(v.toUpperCase(), x, y, 19, muted, true);
  const field = (
    name: string,
    value: string | undefined,
    x: number,
    y: number,
    w: number,
  ) => {
    label(name, x, y);
    text(value || "—", x, y + 32, 25, ink, false, w);
  };
  const money = (n: number) => (Number(n || 0) / 100).toFixed(2) + " ETB";
  box(0, 0, 1240, 1754, "#ffffff");
  box(0, 0, 1240, 162, navy);
  box(64, 32, 98, 98, "#ffffff");
  if (logo) ctx.drawImage(logo, 72, 40, 82, 82);
  else text("C", 91, 103, 55, navy, true, 50);
  text("URHIDU Campus", 187, 81, 40, "#ffffff", true, 650);
  text("Campus Services", 189, 116, 22, "#c9dcef", false, 600);
  text("RECEIPT", 965, 88, 24, "#ffffff", true, 210);
  box(64, 187, 1112, 3, blue);
  text(
    (r.serviceType || "Service") + " receipt",
    64,
    251,
    45,
    navy,
    true,
    1080,
  );
  text(
    "Receipt / order reference  " + r.reference,
    65,
    291,
    23,
    muted,
    false,
    700,
  );
  const status = String(r.paymentStatus || "pending")
    .replaceAll("_", " ")
    .toUpperCase();
  box(920, 216, 256, 48, status === "VERIFIED" ? "#dff4e8" : "#fff0d5");
  text(
    status,
    940,
    247,
    21,
    status === "VERIFIED" ? "#145b36" : "#714600",
    true,
    216,
  );
  box(64, 326, 540, 216, "#f4f7fb", line);
  box(620, 326, 556, 216, "#f4f7fb", line);
  text("Student information", 88, 365, 26, navy, true, 490);
  field("Student", r.student, 88, 402, 490);
  text(
    [r.studentCampus, r.studentPhone].filter(Boolean).join(" · "),
    88,
    479,
    21,
    muted,
    false,
    490,
  );
  text("Business information", 644, 365, 26, navy, true, 506);
  field("Business", r.business, 644, 402, 506);
  text(
    [r.businessLocation, r.businessContact].filter(Boolean).join(" · "),
    644,
    479,
    21,
    muted,
    false,
    506,
  );
  text("Payment information", 64, 605, 32, navy, true, 1100);
  box(64, 624, 1112, 2, line);
  field("Payer", r.student, 64, 666, 520);
  field("Receiver", "Campus Platform", 620, 666, 550);
  field("Payment channel / method", r.paymentMethod, 64, 749, 520);
  field("Transaction ID", r.transactionId, 620, 749, 550);
  field("Date and time", r.date, 64, 832, 520);
  field("Payment status", r.paymentStatus, 620, 832, 550);
  text("Payment breakdown", 64, 942, 32, navy, true, 1100);
  box(64, 962, 1112, 48, navy);
  text("DESCRIPTION", 82, 994, 19, "#ffffff", true, 700);
  text("AMOUNT", 955, 994, 19, "#ffffff", true, 200);
  let y = 1010;
  const rows = r.lines.filter((l) => l.amount !== 0);
  for (const row of rows) {
    box(64, y, 1112, 46, "#ffffff");
    box(64, y + 45, 1112, 1, line);
    text(row.label, 82, y + 31, 23, ink, false, 780);
    ctx.textAlign = "right";
    text(money(row.amount), 1156, y + 31, 23, ink, true, 260);
    ctx.textAlign = "left";
    y += 46;
  }
  y += 18;
  box(640, y, 536, 126, "#edf3fa");
  text("Total", 660, y + 30, 23, navy, true, 220);
  ctx.textAlign = "right";
  text(money(r.total), 1156, y + 30, 24, navy, true, 270);
  ctx.textAlign = "left";
  text("Initial payment", 660, y + 63, 22, muted, false, 240);
  ctx.textAlign = "right";
  text(money(r.upfront), 1156, y + 63, 22, ink, false, 260);
  ctx.textAlign = "left";
  text("Remaining", 660, y + 98, 22, muted, false, 240);
  ctx.textAlign = "right";
  text(money(r.remaining), 1156, y + 98, 22, ink, true, 260);
  ctx.textAlign = "left";
  y += 157;
  box(64, y, 1112, 2, line);
  text("Service details", 64, y + 39, 26, navy, true, 900);
  text(
    r.service || r.serviceType || "Service",
    64,
    y + 75,
    23,
    ink,
    false,
    1100,
  );
  text(
    [
      r.collectionMethod,
      r.collectionReference
        ? "Collection / delivery ID: " + r.collectionReference
        : undefined,
    ]
      .filter(Boolean)
      .join("  ·  "),
    64,
    y + 112,
    22,
    muted,
    false,
    1100,
  );
  text(
    "Order status: " + (r.fulfillmentStatus || "submitted"),
    64,
    y + 147,
    22,
    muted,
    false,
    1100,
  );
  box(64, 1634, 1112, 2, line);
  text("Copyright © 2027 URHIDU Campus. All rights reserved.", 64, 1668, 17, muted, false, 760);
  text("Need help? Telegram Support: @urjii_ab4455", 64, 1698, 17, muted, false, 760);
}
