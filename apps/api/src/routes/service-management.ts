import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { requireAuth } from "../auth.js";
import { query, transaction } from "../db.js";
import { getObject, putObject, deleteObject } from "../storage.js";
import { audit } from "../audit.js";

const admin = { preHandler: requireAuth({ permission: "reference.manage" }) };
const fail = (reply: any, status: number, message: string) =>
  reply.code(status).send({ error: { code: "SERVICE_REQUEST", message } });
const validId = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export function registerServiceManagementRoutes(app: FastifyInstance) {
  app.get("/api/v1/services/available-slots", async (req, reply) => {
    const { businessId, date } = req.query as {
      businessId?: string;
      date?: string;
    };
    if (
      !businessId ||
      !validId(businessId) ||
      !date ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    )
      return fail(reply, 400, "Choose a business and date.");
    const result = await query<{ booking_slots: string[]; booked: string[] }>(
      `SELECT b.booking_slots, ARRAY(SELECT form_details->>'appointmentTime' FROM campus_service_orders o
       WHERE o.business_id=b.id AND o.form_details->>'appointmentDate'=$2
         AND COALESCE(o.fulfillment_status,'submitted')<>'cancelled') AS booked
       FROM campus_service_businesses b WHERE b.id=$1 AND b.published AND b.category='barbershop'`,
      [businessId, date],
    );
    if (!result.rows[0]) return fail(reply, 404, "Business not found.");
    const { booking_slots, booked } = result.rows[0];
    return {
      slots: (booking_slots as string[]).filter((t) => !booked.includes(t)),
    };
  });
  app.patch(
    "/api/v1/admin/services/businesses/:id/booking-slots",
    admin,
    async (req, reply) => {
      const id = String((req.params as any).id),
        slots = (req.body as any)?.slots;
      if (
        !validId(id) ||
        !Array.isArray(slots) ||
        !slots.length ||
        slots.length > 48 ||
        slots.some(
          (t) => typeof t !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t),
        )
      )
        return fail(reply, 400, "Enter valid appointment times.");
      const result = await query(
        "UPDATE campus_service_businesses SET booking_slots=$1::jsonb,updated_at=now() WHERE id=$2 AND category='barbershop' RETURNING id",
        [JSON.stringify([...new Set(slots)].sort()), id],
      );
      return result.rowCount
        ? { ok: true }
        : fail(reply, 404, "Barbershop not found.");
    },
  );
  app.get("/api/v1/services/business-image/:id", async (req, reply) => {
    const id = String((req.params as any).id);
    if (!validId(id)) return fail(reply, 404, "Business image not found.");
    const { rows } = await query(
      `SELECT m.storage_key FROM campus_service_businesses b JOIN media_assets m ON m.id=b.image_media_id
       WHERE b.id=$1 AND b.published=true`,
      [id],
    );
    if (!rows[0]) return fail(reply, 404, "Business image not found.");
    return reply
      .type("image/webp")
      .header("Cache-Control", "public, max-age=60")
      .send(await getObject(String(rows[0].storage_key)));
  });
  app.get(
    "/api/v1/admin/services/businesses/:id/image",
    admin,
    async (req, reply) => {
      const id = String((req.params as any).id);
      if (!validId(id)) return fail(reply, 404, "Business image not found.");
      const result = await query<{ storage_key: string }>(
        "SELECT m.storage_key FROM campus_service_businesses b JOIN media_assets m ON m.id=b.image_media_id WHERE b.id=$1",
        [id],
      );
      if (!result.rows[0]) return fail(reply, 404, "Business image not found.");
      return reply
        .type("image/webp")
        .header("Cache-Control", "private, no-store")
        .send(await getObject(result.rows[0].storage_key));
    },
  );
  app.post(
    "/api/v1/admin/services/businesses/:id/image",
    admin,
    async (req, reply) => {
      const id = String((req.params as any).id);
      if (!validId(id)) return fail(reply, 404, "Business not found.");
      const part = await req.file({ limits: { fileSize: 5 * 1024 * 1024 } });
      if (!part) return fail(reply, 400, "Choose an image.");
      const input = await part.toBuffer();
      if (part.file.truncated || input.length > 5 * 1024 * 1024)
        return fail(reply, 400, "Image must be at most 5 MB.");
      let image: Buffer;
      try {
        const source = sharp(input, { limitInputPixels: 40000000 });
        const metadata = await source.metadata();
        if (!["jpeg", "png", "webp"].includes(metadata.format ?? ""))
          return fail(reply, 400, "Use JPEG, PNG or WebP.");
        image = await source
          .rotate()
          .resize(1600, 1000, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 88 })
          .toBuffer();
      } catch {
        return fail(reply, 400, "The image could not be read.");
      }
      const mediaId = randomUUID();
      const key = `business-${mediaId}.webp`;
      await putObject(key, image, "image/webp");
      try {
        const saved = await transaction(async (client) => {
          const business = await client.query(
            "SELECT image_media_id FROM campus_service_businesses WHERE id=$1 FOR UPDATE",
            [id],
          );
          if (!business.rowCount) return false;
          await client.query(
            `INSERT INTO media_assets(id,owner_user_id,context,tier,storage_key,mime_type,byte_size,status,parent_type,parent_id)
           VALUES($1,$2,'business_profile','tier2_student',$3,'image/webp',$4,'attached','campus_service_business',$5)`,
            [mediaId, req.actor!.id, key, image.length, id],
          );
          await client.query(
            "UPDATE campus_service_businesses SET image_media_id=$1,updated_at=now() WHERE id=$2",
            [mediaId, id],
          );
          await audit(
            req.actor!.id,
            "campus_service.image.saved",
            "campus_service_business",
            id,
            "campus_services",
            undefined,
            undefined,
            client,
          );
          return true;
        });
        if (!saved) {
          await deleteObject(key);
          return fail(reply, 404, "Business not found.");
        }
        return { imageMediaId: mediaId };
      } catch (error) {
        await deleteObject(key);
        throw error;
      }
    },
  );
  app.delete(
    "/api/v1/admin/services/businesses/:id/image",
    admin,
    async (req, reply) => {
      const id = String((req.params as any).id);
      if (!validId(id)) return fail(reply, 404, "Business not found.");
      const result = await query(
        "UPDATE campus_service_businesses SET image_media_id=NULL,updated_at=now() WHERE id=$1 RETURNING id",
        [id],
      );
      return result.rowCount
        ? { ok: true }
        : fail(reply, 404, "Business not found.");
    },
  );
  app.patch(
    "/api/v1/admin/services/businesses/:id/prices/:priceId",
    admin,
    async (req, reply) => {
      const { id, priceId } = req.params as { id: string; priceId: string };
      const body = req.body as {
        name: string;
        priceHundredths: number;
        active: boolean;
      };
      if (
        !validId(id) ||
        !validId(priceId) ||
        !body?.name?.trim() ||
        !Number.isSafeInteger(body.priceHundredths) ||
        body.priceHundredths < 0
      )
        return fail(reply, 400, "Enter a service name and valid price.");
      const result = await query(
        "UPDATE campus_service_prices SET name=$1,price_hundredths=$2,active=$3 WHERE id=$4 AND business_id=$5 RETURNING *",
        [
          body.name.trim(),
          body.priceHundredths,
          Boolean(body.active),
          priceId,
          id,
        ],
      );
      return result.rowCount
        ? { price: result.rows[0] }
        : fail(reply, 404, "Price not found.");
    },
  );
  app.get(
    "/api/v1/admin/services/businesses/:id/prices",
    admin,
    async (req, reply) => {
      const id = String((req.params as any).id);
      if (!validId(id)) return fail(reply, 404, "Business not found.");
      const result = await query(
        "SELECT * FROM campus_service_prices WHERE business_id=$1 ORDER BY name",
        [id],
      );
      return { prices: result.rows };
    },
  );
  app.get(
    "/api/v1/admin/services/orders/:id/files/:kind",
    admin,
    async (req, reply) => {
      const { id, kind } = req.params as { id: string; kind: string };
      if (!validId(id) || !["document", "cover"].includes(kind))
        return fail(reply, 404, "File not found.");
      const result = await query<{ storage_key: string; mime_type: string }>(
        `SELECT m.storage_key,m.mime_type FROM campus_service_orders o
       JOIN media_assets m ON m.id=CASE WHEN $2='document' THEN o.document_media_id ELSE o.cover_media_id END
       WHERE o.id=$1`,
        [id, kind],
      );
      if (!result.rows[0]) return fail(reply, 404, "File not found.");
      const file = result.rows[0];
      return reply
        .type(file.mime_type)
        .header("Content-Disposition", "attachment")
        .send(await getObject(file.storage_key));
    },
  );
  app.patch(
    "/api/v1/admin/services/orders/:id/fulfillment",
    admin,
    async (req, reply) => {
      const id = String((req.params as any).id);
      const status = String((req.body as any)?.status ?? "");
      if (!validId(id)) return fail(reply, 404, "Order not found.");
      const result = await transaction(async (client) => {
        const order = (
          await client.query(
            "SELECT * FROM campus_service_orders WHERE id=$1 FOR UPDATE",
            [id],
          )
        ).rows[0];
        if (!order) return { error: "Order not found.", code: 404 };
        const printing = order.form_details?.category === "printing";
        const allowed = printing
          ? [
              "submitted",
              "confirmed",
              "in_progress",
              "ready",
              order.form_details?.collection === "delivery"
                ? "delivered"
                : "completed",
              "cancelled",
            ]
          : ["submitted", "confirmed", "in_progress", "completed", "cancelled"];
        if (!allowed.includes(status))
          return { error: "Invalid fulfillment status.", code: 400 };
        if (
          status !== "submitted" &&
          status !== "cancelled" &&
          order.payment_status !== "verified"
        )
          return {
            error: "Verify payment before updating fulfillment.",
            code: 409,
          };
        const updated = await client.query(
          "UPDATE campus_service_orders SET fulfillment_status=$1,updated_at=now() WHERE id=$2 RETURNING *",
          [status, id],
        );
        await audit(
          req.actor!.id,
          "campus_service.fulfillment.updated",
          "campus_service_order",
          id,
          "campus_services",
          undefined,
          undefined,
          client,
        );
        return { order: updated.rows[0] };
      });
      if ("error" in result) return fail(reply, result.code!, result.error!);
      return result;
    },
  );
}
