export type ReceiptLine = { label: string; amount: number };
export type ServiceReceipt = {
  reference: string; business: string; student: string; date: string;
  lines: ReceiptLine[]; total: number; upfront: number; remaining: number;
  collectionReference?: string;
};
const etb = (hundredths: number) => (hundredths / 100).toFixed(2) + " ETB";
export function receiptText(receipt: ServiceReceipt) {
  return [
    "Campus service receipt", "Order: " + receipt.reference, "Date: " + receipt.date,
    "Business: " + receipt.business, "Student: " + receipt.student,
    ...receipt.lines.map(line => line.label + ": " + etb(line.amount)),
    "Total: " + etb(receipt.total), "Upfront: " + etb(receipt.upfront),
    "Remaining: " + etb(receipt.remaining),
    ...(receipt.collectionReference ? ["Collection or delivery ID: " + receipt.collectionReference] : []),
  ].join("\n");
}
export function downloadReceipt(receipt: ServiceReceipt) {
  const url = URL.createObjectURL(new Blob([receiptText(receipt)], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "campus-receipt.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
