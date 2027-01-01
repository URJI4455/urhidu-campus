import { transaction } from "../db.js";
import { barberInitialPayment, printingQuote } from "../service-pricing.js";

export type StudentSnapshot = { fullName: string; phone: string; email: string | null; campus: string };
export type OrderDetails =
  | { category: "barbershop"; appointmentDate: string; appointmentTime: string; instructions: string }
  | { category: "printing"; pages: number; colorCoverPages: number; binding: boolean;
      completionDate: string; collection: "self" | "delivery"; destination: string; instructions: string };

export async function createServiceOrder(input: {
  studentId: string; student: StudentSnapshot; businessId: string; priceId: string;
  details: OrderDetails; paymentMethod: string; paymentReference: string;
}) {
  return transaction(async (client) => {
    const result = await client.query(
      `SELECT b.id,b.slug,b.category,b.name,b.location,b.hours,b.contact,p.name AS service_name,p.price_hundredths
       FROM campus_service_businesses b JOIN campus_service_prices p ON p.business_id=b.id
       WHERE b.id=$1 AND p.id=$2 AND b.published AND p.active`, [input.businessId,input.priceId]);
    const business = result.rows[0];
    if (!business || business.category !== input.details.category) throw new Error("Service unavailable");
    const fee = input.details.category === "printing" && input.details.collection === "delivery"
      ? ([8,9,10] as const)[Math.floor(Math.random()*3)] ?? 8 : 0;
    const pricing = input.details.category === "printing"
      ? printingQuote({ pages: input.details.pages, pricePerPage: business.price_hundredths/100,
          colorCoverPages: input.details.colorCoverPages, binding: input.details.binding, deliveryFee: fee })
      : { ...barberInitialPayment, servicePrice: business.price_hundredths };
    const { rows } = await client.query(
      `INSERT INTO campus_service_orders
       (business_id,price_id,student_id,student_snapshot,business_snapshot,form_details,pricing_snapshot,payment_method,payment_reference)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [input.businessId,input.priceId,input.studentId,JSON.stringify(input.student),JSON.stringify(business),
       JSON.stringify(input.details),JSON.stringify(pricing),input.paymentMethod,input.paymentReference]);
    return rows[0];
  });
}
