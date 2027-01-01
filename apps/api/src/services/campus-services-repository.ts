import { query } from "../db.js";
export type ServiceCategory = "barbershop" | "printing";
export type BusinessInput = {
  slug: string; category: ServiceCategory; name: string; location: string;
  description: string; hours: string; contact: string; published: boolean;
};
export async function listBusinesses(category: ServiceCategory) {
  return (await query("SELECT * FROM campus_service_businesses WHERE category=$1 AND published ORDER BY name", [category])).rows;
}
export async function saveBusiness(input: BusinessInput) {
  return (await query(
    `INSERT INTO campus_service_businesses (slug,category,name,location,description,hours,contact,published)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name,location=EXCLUDED.location,
    description=EXCLUDED.description,hours=EXCLUDED.hours,contact=EXCLUDED.contact,
    published=EXCLUDED.published,updated_at=now() RETURNING *`,
    [input.slug,input.category,input.name,input.location,input.description,input.hours,input.contact,input.published]
  )).rows[0];
}
export async function saveServicePrice(businessId: string, name: string, amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError("Invalid price");
  return (await query("INSERT INTO campus_service_prices(business_id,name,price_hundredths) VALUES ($1,$2,$3) RETURNING *", [businessId,name,amount])).rows[0];
}
export async function listServicePrices(businessId: string) {
  return (await query("SELECT * FROM campus_service_prices WHERE business_id=$1 AND active ORDER BY name", [businessId])).rows;
}
export async function listOrders(businessId: string) {
  return (await query("SELECT * FROM campus_service_orders WHERE business_id=$1 ORDER BY created_at DESC", [businessId])).rows;
}
export async function recordBarberSettlement(businessId: string, day: string, amount: number, reference: string) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError("Invalid amount");
  return (await query("INSERT INTO campus_barber_settlements(business_id,settlement_day,advance_hundredths,transfer_reference) VALUES ($1,$2,$3,$4) RETURNING *", [businessId,day,amount,reference])).rows[0];
}
