import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import path from "node:path";
import { requireAuth } from "../auth.js";
import { query, transaction } from "../db.js";
import { audit } from "../audit.js";
import { deleteObject, putObject } from "../storage.js";
import { barberInitialPayment, printingQuote } from "../service-pricing.js";
import { businessRemovalAction } from "../service-business-policy.js";

const PAYMENT_METHODS = new Set(["cbe", "telebirr", "kaafi", "coopay", "cbebirr"]);
const DOCUMENT_EXTENSIONS = new Set(["pdf","doc","docx","ppt","pptx","txt","rtf","odt"]);
const IMAGE_TYPES = new Set(["image/jpeg","image/png","image/webp"]);
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_COVER_BYTES = 5 * 1024 * 1024;

function bad(reply: FastifyReply, code: string, message: string, status = 400) {
  return reply.code(status).send({ error: { code, message } });
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null &&
    "code" in error && error.code === "23505";
}

async function studentSnapshot(client: any, userId: string) {
  const { rows } = await client.query(
    `SELECT u.email,u.username_display,p.verification_status,
      v.full_name_private,v.phone_e164_private,c.name AS campus
     FROM users u
     JOIN student_profiles p ON p.user_id=u.id
     LEFT JOIN student_verifications v ON v.id=(
       SELECT id FROM student_verifications
       WHERE user_id=u.id AND status='verified'
       ORDER BY reviewed_at DESC NULLS LAST, created_at DESC LIMIT 1)
     LEFT JOIN campuses c ON c.id=v.campus_id
     WHERE u.id=$1`,
    [userId],
  );
  const row = rows[0];
  if (!row || row.verification_status !== "verified")
    throw Object.assign(new Error("Student verification is required."), { statusCode: 403 });
  if (!row.full_name_private || !row.phone_e164_private || !row.campus)
    throw Object.assign(new Error("Your verified student profile is missing required order details."), { statusCode: 409 });
  return { fullName: row.full_name_private, phone: row.phone_e164_private,
    email: row.email || null, campus: row.campus };
}

async function uniqueReference(client: any) {
  for (let i = 0; i < 12; i++) {
    const suffix = randomInt(100000, 1000000).toString();
    const exists = await client.query(
      "SELECT 1 FROM campus_service_orders WHERE order_reference=$1",
      [`CS-${suffix}`],
    );
    if (!exists.rowCount) return `CS-${suffix}`;
  }
  throw new Error("Could not allocate a unique order reference.");
}

async function uniqueServiceId(client: any, column: "collection_id" | "delivery_id") {
  for (let i = 0; i < 20; i++) {
    const id = randomInt(100000, 1000000).toString();
    const exists = await client.query(
      `SELECT 1 FROM campus_service_orders WHERE ${column}=$1`,
      [id],
    );
    if (!exists.rowCount) return id;
  }
  throw new Error("Could not allocate a unique collection or delivery ID.");
}

export function registerCampusServiceRoutes(app: FastifyInstance) {
  app.get("/api/v1/services/:category", async (req, reply) => {
    const category = (req.params as any).category;
    if (!["barbershop","printing"].includes(category))
      return bad(reply, "INVALID_CATEGORY", "Choose Barbershop or Printing.", 404);
    const { rows } = await query(
      `SELECT b.*,COALESCE(
        json_agg(json_build_object('id',p.id,'name',p.name,'hundredths',p.price_hundredths)
          ORDER BY p.name) FILTER (WHERE p.id IS NOT NULL),'[]') AS prices
       FROM campus_service_businesses b
       LEFT JOIN campus_service_prices p ON p.business_id=b.id AND p.active
       WHERE b.category=$1 AND b.published AND b.directory_visible
       GROUP BY b.id ORDER BY b.name`,
      [category],
    );
    reply.header("Cache-Control", "no-store");
    return { businesses: rows };
  });

  app.get("/api/v1/services/business/:slug", async (req, reply) => {
    const slug = String((req.params as any).slug);
    const { rows } = await query(
      `SELECT b.*,COALESCE(
        json_agg(json_build_object('id',p.id,'name',p.name,'hundredths',p.price_hundredths)
          ORDER BY p.name) FILTER (WHERE p.id IS NOT NULL),'[]') AS prices
       FROM campus_service_businesses b
       LEFT JOIN campus_service_prices p ON p.business_id=b.id AND p.active
       WHERE b.slug=$1 AND b.published GROUP BY b.id`,
      [slug],
    );
    if (!rows[0]) return bad(reply, "NOT_FOUND", "Business profile not found.", 404);
    reply.header("Cache-Control", "no-store");
    return { business: rows[0] };
  });

  app.get("/api/v1/services/order-context", { preHandler: requireAuth({ verified: true }) }, async (req, reply) => {
    const businessId = String((req.query as any).businessId ?? "");
    if (!businessId) return bad(reply, "INVALID_BUSINESS", "Business is required.");
    const context = await transaction(async (client) => {
      const student = await studentSnapshot(client, req.actor!.id);
      const { rows } = await client.query(
        `SELECT b.*,COALESCE(json_agg(json_build_object('id',p.id,'name',p.name,'hundredths',p.price_hundredths)
          ORDER BY p.name) FILTER(WHERE p.id IS NOT NULL),'[]') AS prices
         FROM campus_service_businesses b
         LEFT JOIN campus_service_prices p ON p.business_id=b.id AND p.active
         WHERE b.id=$1 AND b.published GROUP BY b.id`,
        [businessId],
      );
      if (!rows[0]) throw Object.assign(new Error("Business unavailable."), { statusCode: 404 });
      return { student, business: rows[0] };
    });
    return context;
  });

  app.post("/api/v1/services/orders", { preHandler: requireAuth({ verified: true }) }, async (req, reply) => {
    if (!req.isMultipart()) return bad(reply, "INVALID_REQUEST", "Submit the order as multipart form data.");
    const fields: Record<string, string> = {};
    const files: Record<string, { buffer: Buffer; mimeType: string; filename: string }> = {};
    for await (const part of req.parts()) {
      if (part.type === "file") {
        if (Object.keys(files).length >= 2) return bad(reply, "TOO_MANY_FILES", "Only document and cover uploads are supported.");
        const buffer = await part.toBuffer();
        if (!part.filename && buffer.length === 0) continue;
        files[part.fieldname] = { buffer, mimeType: part.mimetype,
          filename: path.basename(part.filename || "") };
      } else {
        fields[part.fieldname] = String(part.value ?? "").slice(0, 5000);
      }
    }
    const getField = (name: string) => String(fields[name] ?? "");
    const idempotencyKey = String(req.headers["x-idempotency-key"] ?? fields.idempotencyKey ?? "").slice(0, 128);
    if (!idempotencyKey) return bad(reply, "IDEMPOTENCY_REQUIRED", "An idempotency key is required.");
    const businessId = getField("businessId");
    const priceId = getField("priceId");
    const paymentMethod = getField("paymentMethod");
    const paymentReference = getField("paymentReference").trim();
    if (!PAYMENT_METHODS.has(paymentMethod) || !paymentReference)
      return bad(reply, "INVALID_PAYMENT", "A valid payment method and transaction reference are required.");

    return transaction(async (client) => {
      await client.query(
        `SELECT pg_advisory_xact_lock(hashtextextended($1,0))`,
        [idempotencyKey],
      );
      const existing = await client.query(
        "SELECT * FROM campus_service_orders WHERE idempotency_key=$1 AND student_id=$2",
        [idempotencyKey, req.actor!.id],
      );
      if (existing.rowCount) return { order: existing.rows[0], duplicate: true };
      const student = await studentSnapshot(client, req.actor!.id);
      const businessResult = await client.query(
        `SELECT b.id,b.slug,b.category,b.name,b.location,b.description,b.hours,b.contact,b.image_media_id,
          p.id AS price_id,p.name AS service_name,p.price_hundredths
         FROM campus_service_businesses b JOIN campus_service_prices p ON p.business_id=b.id
         WHERE b.id=$1 AND p.id=$2 AND b.published AND p.active`,
        [businessId, priceId],
      );
      const business = businessResult.rows[0];
      if (!business) throw Object.assign(new Error("Selected service is unavailable."), { statusCode: 409 });

      let details: Record<string, any>;
      let pricing: Record<string, any>;
      let collectionId: string | null = null;
      let deliveryId: string | null = null;

      if (business.category === "barbershop") {
        const appointmentDate = getField("appointmentDate");
        const appointmentTime = getField("appointmentTime");
        if (!appointmentDate || !appointmentTime)
          throw Object.assign(new Error("Appointment date and time are required."), { statusCode: 400 });
        const date = new Date(`${appointmentDate}T00:00:00`);
        const tomorrow = new Date(); tomorrow.setHours(0,0,0,0); tomorrow.setDate(tomorrow.getDate()+1);
        if (Number.isNaN(date.getTime()) || date < tomorrow)
          throw Object.assign(new Error("Appointment date must be tomorrow or later."), { statusCode: 400 });
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [businessId+":"+appointmentDate+":"+appointmentTime]);
        const slot = await client.query(
          `SELECT 1 FROM campus_service_businesses b WHERE b.id=$1 AND b.booking_slots ? $2
           AND NOT EXISTS (SELECT 1 FROM campus_service_orders o WHERE o.business_id=b.id
             AND o.form_details->>'appointmentDate'=$3 AND o.form_details->>'appointmentTime'=$2
             AND o.fulfillment_status<>'cancelled')`, [businessId,appointmentTime,appointmentDate]);
        if (!slot.rowCount) throw Object.assign(new Error("This appointment time is no longer available."), {statusCode:409});
        details = { category:"barbershop", appointmentDate, appointmentTime,
          instructions:getField("instructions") };
        pricing = { ...barberInitialPayment, servicePrice:business.price_hundredths,
          serviceName:business.service_name };
      } else {
        const pages = Number(getField("pages"));
        const colorCoverPages = Number(getField("colorCoverPages") || "0");
        const binding = getField("binding") === "on" || getField("binding") === "true";
        const collection = getField("collection");
        if (!Number.isSafeInteger(pages) || pages < 1 ||
            !Number.isSafeInteger(colorCoverPages) || colorCoverPages < 0)
          throw Object.assign(new Error("Pages and color cover pages must be valid whole numbers."), { statusCode: 400 });
        if (!["self","delivery"].includes(collection))
          throw Object.assign(new Error("Choose a collection method."), { statusCode: 400 });
        const completionDate = getField("completionDate");
        if (!completionDate)
          throw Object.assign(new Error("Completion date is required."), { statusCode: 400 });
        if (!files.document)
          throw Object.assign(new Error("A document upload is required."), { statusCode: 400 });
        const documentExt = path.extname(files.document.filename).slice(1).toLowerCase();
        if (!DOCUMENT_EXTENSIONS.has(documentExt) && !IMAGE_TYPES.has(files.document.mimeType))
          throw Object.assign(new Error("Upload a supported document format."), { statusCode: 400 });
        if (files.document.buffer.byteLength > MAX_DOCUMENT_BYTES)
          throw Object.assign(new Error("Document uploads must be 10 MB or smaller."), { statusCode: 413 });
        if (binding && colorCoverPages > 0 && !files.cover)
          throw Object.assign(new Error("Cover artwork is required when color cover pages are selected."), { statusCode: 400 });
        if (files.cover && (!IMAGE_TYPES.has(files.cover.mimeType) || files.cover.buffer.byteLength > MAX_COVER_BYTES))
          throw Object.assign(new Error("Cover artwork must be a JPEG, PNG or WebP image up to 5 MB."), { statusCode: 400 });
        const destination = getField("destination").trim();
        if (collection === "delivery" && !destination)
          throw Object.assign(new Error("A dormitory destination is required for delivery."), { statusCode: 400 });
        const deliveryFee: 0|8|9|10 = collection === "delivery"
          ? 9
          : 0;
        pricing = { ...printingQuote({ pages, pricePerPage:business.price_hundredths/100,
          colorCoverPages, binding, deliveryFee }), serviceName:business.service_name,
          pricePerPage:business.price_hundredths };
        details = { category:"printing", pages, colorCoverPages, binding,
          completionDate, collection, destination:collection === "delivery" ? destination : "",
          instructions:getField("instructions") };
        if (collection === "delivery") deliveryId = await uniqueServiceId(client, "delivery_id");
        else collectionId = await uniqueServiceId(client, "collection_id");
      }

      const orderReference = await uniqueReference(client);
      const { rows } = await client.query(
        `INSERT INTO campus_service_orders
          (business_id,price_id,student_id,student_snapshot,business_snapshot,form_details,pricing_snapshot,
           payment_method,payment_reference,payment_status,idempotency_key,order_reference,
           collection_id,delivery_id)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending',$10,$11,$12,$13)
         RETURNING *`,
        [businessId,priceId,req.actor!.id,JSON.stringify(student),JSON.stringify(business),
         JSON.stringify(details),JSON.stringify(pricing),paymentMethod,paymentReference,idempotencyKey,
         orderReference,collectionId,deliveryId],
      );
      const order = rows[0];
      await client.query(
        `INSERT INTO campus_service_payment_evidence(order_id,transaction_reference,payment_method,status)
         VALUES($1,$2,$3,'pending')`,
        [order.id,paymentReference,paymentMethod],
      );

      for (const [field, mediaKind] of [["document","document_media_id"],["cover","cover_media_id"]] as const) {
        const file = files[field];
        if (!file) continue;
        const mediaId = randomUUID();
        const key = `tier2_student/campus-order-${order.id}-${mediaKind}-${mediaId}${path.extname(file.filename)}`;
        await putObject(key,file.buffer,file.mimeType);
        try {
          await client.query(
            `INSERT INTO media_assets(id,owner_user_id,context,tier,storage_key,mime_type,byte_size,status,parent_type,parent_id)
             VALUES($1,$2,'campus_service_order','tier2_student',$3,$4,$5,'attached','campus_service_order',$6)`,
            [mediaId,req.actor!.id,key,file.mimeType,file.buffer.byteLength,order.id],
          );
          await client.query(`UPDATE campus_service_orders SET ${mediaKind}=$1 WHERE id=$2`,[mediaId,order.id]);
        } catch (error) {
          await deleteObject(key);
          throw error;
        }
      }
      await audit(req.actor!.id,"campus_service.order.submitted","campus_service_order",order.id,"campus_services");
      return { order, duplicate:false };
    });
  });

  app.get("/api/v1/me/service-orders", { preHandler: requireAuth({ verified:true }) }, async (req) => {
    const { rows } = await query(
      `SELECT * FROM campus_service_orders WHERE student_id=$1 ORDER BY created_at DESC LIMIT 100`,
      [req.actor!.id],
    );
    return { orders:rows };
  });

  app.get("/api/v1/admin/services", { preHandler: requireAuth({ permission:"reference.manage" }) }, async () => {
    const [businesses,orders,settlements] = await Promise.all([
      query(`SELECT * FROM campus_service_businesses ORDER BY category,name`),
      query(`SELECT * FROM campus_service_orders ORDER BY created_at DESC LIMIT 250`),
      query(`SELECT b.name,p.settlement_day,p.advance_hundredths,p.transfer_reference,p.recorded_at
             FROM campus_barber_settlements p JOIN campus_service_businesses b ON b.id=p.business_id
             ORDER BY p.settlement_day DESC,p.recorded_at DESC`),
    ]);
    return { businesses:businesses.rows,orders:orders.rows,settlements:settlements.rows };
  });

  app.post("/api/v1/admin/services/businesses", { preHandler:requireAuth({ permission:"reference.manage" }) }, async (req,reply) => {
    const b=req.body as any;
    const name=String(b.name??"").trim(),slug=String(b.slug??"").trim().toLowerCase();
    if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !["barbershop","printing"].includes(b.category))
      return bad(reply,"INVALID_BUSINESS","Name, valid slug and category are required.");
    let result;
    try {
      result=await transaction(async(client)=>{
        const {rows}=await client.query(
          `INSERT INTO campus_service_businesses(slug,category,name,location,description,hours,contact,published,directory_visible)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
          [slug,b.category,name,String(b.location??""),String(b.description??""),String(b.hours??""),
           String(b.contact??""),Boolean(b.published),Boolean(b.directoryVisible)]);
        await audit(req.actor!.id,"campus_service.business.saved","campus_service_business",rows[0].id,"campus_services");
        return rows[0];
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return bad(reply,"SLUG_TAKEN","That business profile link is already in use.",409);
      throw error;
    }
    return reply.code(201).send({business:result});
  });

  app.patch("/api/v1/admin/services/businesses/:id", { preHandler:requireAuth({ permission:"reference.manage" }) }, async (req,reply) => {
    const id=String((req.params as any).id??"");
    const b=req.body as any;
    const name=String(b.name??"").trim(),slug=String(b.slug??"").trim().toLowerCase();
    if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !["barbershop","printing"].includes(b.category))
      return bad(reply,"INVALID_BUSINESS","Name, valid slug and category are required.");
    let result;
    try {
      result=await transaction(async(client)=>{
        const previous=await client.query(
          `SELECT * FROM campus_service_businesses WHERE id=$1 FOR UPDATE`,[id]);
        if (!previous.rows[0]) return null;
        const {rows}=await client.query(
          `UPDATE campus_service_businesses
           SET slug=$2,category=$3,name=$4,location=$5,description=$6,hours=$7,contact=$8,
               published=$9,directory_visible=$10,updated_at=now()
           WHERE id=$1 RETURNING *`,
          [id,slug,b.category,name,String(b.location??""),String(b.description??""),
           String(b.hours??""),String(b.contact??""),Boolean(b.published),Boolean(b.directoryVisible)]);
        await audit(req.actor!.id,"campus_service.business.updated","campus_service_business",id,
          "campus_services",undefined,{before:previous.rows[0],after:rows[0]},client);
        return rows[0];
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return bad(reply,"SLUG_TAKEN","That business profile link is already in use.",409);
      throw error;
    }
    if (!result) return bad(reply,"NOT_FOUND","Business profile not found.",404);
    return {business:result};
  });

  app.delete("/api/v1/admin/services/businesses/:id", { preHandler:requireAuth({ permission:"reference.manage" }) }, async (req,reply) => {
    const id=String((req.params as any).id??"");
    const result=await transaction(async(client)=>{
      const {rows}=await client.query(
        `SELECT * FROM campus_service_businesses WHERE id=$1 FOR UPDATE`,[id]);
      const business=rows[0];
      if (!business) return null;
      const references=await client.query(
        `SELECT EXISTS(SELECT 1 FROM campus_service_orders WHERE business_id=$1) AS has_orders,
                EXISTS(SELECT 1 FROM campus_barber_settlements WHERE business_id=$1) AS has_settlements`,
        [id]);
      const {has_orders,has_settlements}=references.rows[0];
      if (businessRemovalAction({hasOrders:has_orders,hasSettlements:has_settlements})==="archive") {
        const archived=await client.query(
          `UPDATE campus_service_businesses
           SET published=false,directory_visible=false,updated_at=now()
           WHERE id=$1 RETURNING *`,[id]);
        await audit(req.actor!.id,"campus_service.business.archived","campus_service_business",id,
          "campus_services",undefined,{before:business,after:{...business,published:false,directory_visible:false}},client);
        return {business:archived.rows[0],deleted:false,archived:true};
      }
      await client.query(`DELETE FROM campus_service_prices WHERE business_id=$1`,[id]);
      await client.query(`DELETE FROM campus_service_businesses WHERE id=$1`,[id]);
      await audit(req.actor!.id,"campus_service.business.deleted","campus_service_business",id,
        "campus_services",undefined,business,client);
      return {business,deleted:true,archived:false};
    });
    if (!result) return bad(reply,"NOT_FOUND","Business profile not found.",404);
    return result;
  });

  app.post("/api/v1/admin/services/businesses/:id/prices", { preHandler:requireAuth({ permission:"reference.manage" }) }, async (req,reply)=>{
    const id=String((req.params as any).id??"");
    const b=req.body as any;
    const name=String(b.name??"").trim();
    const amount=Number(b.priceHundredths);
    if (!name || !Number.isSafeInteger(amount) || amount<0)
      return bad(reply,"INVALID_PRICE","A service name and non-negative price in hundredths are required.");
    const {rows}=await query(
      `INSERT INTO campus_service_prices(business_id,name,price_hundredths) VALUES($1,$2,$3) RETURNING *`,
      [id,name,amount]);
    await audit(req.actor!.id,"campus_service.price.saved","campus_service_price",String(rows[0]!.id),"campus_services");
    return reply.code(201).send({price:rows[0]});
  });

  app.patch("/api/v1/admin/services/orders/:id/payment", { preHandler:requireAuth({ permission:"reference.manage" }) }, async (req,reply)=>{
    const id=String((req.params as any).id??"");
    const status=(req.body as any).status;
    if (!["pending","verified","rejected"].includes(status))
      return bad(reply,"INVALID_STATUS","Choose pending, verified or rejected.");
    const {rows}=await query(
      `UPDATE campus_service_orders SET payment_status=$1,updated_at=now() WHERE id=$2
       RETURNING *`,[status,id]);
    if (!rows[0]) return bad(reply,"NOT_FOUND","Order not found.",404);
    await query(`UPDATE campus_service_payment_evidence SET status=$1,updated_at=now() WHERE order_id=$2`,[status,id]);
    await audit(req.actor!.id,"campus_service.payment.updated","campus_service_order",id,"campus_services");
    return {order:rows[0]};
  });

  app.post("/api/v1/admin/services/settlements", { preHandler:requireAuth({ permission:"reference.manage" }) }, async (req,reply)=>{
    const b=req.body as any;
    const businessId=String(b.businessId??""),day=String(b.settlementDay??""),reference=String(b.transferReference??"").trim();
    if (!businessId || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !reference)
      return bad(reply,"INVALID_SETTLEMENT","Business, settlement day and transfer reference are required.");
    const result=await transaction(async(client)=>{
      const {rows}=await client.query(
        `SELECT COALESCE(sum(2000),0)::bigint AS advance
         FROM campus_service_orders
         WHERE business_id=$1 AND created_at::date=$2::date AND payment_status='verified'
           AND form_details->>'category'='barbershop' AND fulfillment_status<>'cancelled'`,
        [businessId,day]);
      const advance=Number(rows[0].advance);
      const saved=await client.query(
        `INSERT INTO campus_barber_settlements(business_id,settlement_day,advance_hundredths,transfer_reference)
         VALUES($1,$2,$3,$4)
         ON CONFLICT(business_id,settlement_day) DO UPDATE
         SET advance_hundredths=EXCLUDED.advance_hundredths,transfer_reference=EXCLUDED.transfer_reference,
             recorded_at=now() RETURNING *`,
        [businessId,day,advance,reference]);
      await audit(req.actor!.id,"campus_service.settlement.recorded","campus_service_business",businessId,"campus_services");
      return saved.rows[0];
    });
    return reply.code(201).send({settlement:result});
  });
}
