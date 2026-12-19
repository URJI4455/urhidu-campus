import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import {
  feedbackInput,
  feedbackServices,
  feedbackTypes,
} from "../feedback-data.js";

const idSchema = z.string().uuid();
const filters = z.object({
  service: z.enum(feedbackServices).optional(),
  type: z.enum(feedbackTypes).optional(),
  status: z.enum(["new", "reviewed"]).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});
const review = z.object({ status: z.literal("reviewed") });
const entityTables = {
  listing: "marketplace_listings",
  lost_report: "lost_found_reports",
  found_report: "lost_found_reports",
} as const;

export function registerFeedbackRoutes(app: FastifyInstance) {
  app.post(
    "/api/v1/feedback",
    { preHandler: requireAuth({ verified: true }) },
    async (req, reply) => {
      const parsed = feedbackInput.safeParse(req.body);
      if (!parsed.success)
        return reply
          .code(400)
          .send({
            error: {
              code: "INVALID_FEEDBACK",
              message: "Check the feedback fields.",
            },
          });
      const data = parsed.data;
      if (data.relatedEntityType && data.relatedEntityId) {
        const table = entityTables[data.relatedEntityType];
        const condition =
          data.relatedEntityType === "listing" ? "" : " AND report_type=$2";
        const values = condition
          ? [
              data.relatedEntityId,
              data.relatedEntityType === "lost_report" ? "lost" : "found",
            ]
          : [data.relatedEntityId];
        const item = await query(
          `SELECT id FROM ${table} WHERE id=$1${condition}`,
          values,
        );
        if (!item.rowCount)
          return reply
            .code(400)
            .send({
              error: {
                code: "INVALID_ITEM",
                message: "The related item was not found.",
              },
            });
      }
      const result = await query(
        `INSERT INTO student_feedback(user_id,type,message,rating,service,related_entity_type,related_entity_id)
       VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,status,created_at`,
        [
          req.actor!.id,
          data.type,
          data.message,
          data.rating,
          data.service,
          data.relatedEntityType,
          data.relatedEntityId,
        ],
      );
      return reply.code(201).send({ feedback: result.rows[0] });
    },
  );

  const admin = { preHandler: requireAuth({ permission: "reports.review" }) };
  const select =
    "SELECT f.*, u.username_display AS username FROM student_feedback f JOIN users u ON u.id=f.user_id";
  app.get("/api/v1/admin/feedback", admin, async (req, reply) => {
    const parsed = filters.safeParse(req.query);
    if (!parsed.success)
      return reply
        .code(400)
        .send({
          error: {
            code: "INVALID_FILTER",
            message: "Check the feedback filters.",
          },
        });
    const f = parsed.data;
    const result = await query(
      `${select} WHERE ($1::text IS NULL OR f.service=$1)
       AND ($2::text IS NULL OR f.type=$2) AND ($3::text IS NULL OR f.status=$3)
       AND ($4::int IS NULL OR f.rating=$4) AND ($5::text IS NULL OR (f.created_at AT TIME ZONE 'UTC')::date::text=$5)
       ORDER BY f.created_at DESC, f.id DESC LIMIT 200`,
      [
        f.service ?? null,
        f.type ?? null,
        f.status ?? null,
        f.rating ?? null,
        f.date ?? null,
      ],
    );
    return { feedback: result.rows };
  });
  app.get("/api/v1/admin/feedback/:id", admin, async (req, reply) => {
    const id = idSchema.safeParse((req.params as { id: string }).id);
    if (!id.success)
      return reply
        .code(400)
        .send({
          error: { code: "INVALID_ID", message: "Invalid feedback ID." },
        });
    const result = await query(`${select} WHERE f.id=$1`, [id.data]);
    if (!result.rowCount)
      return reply
        .code(404)
        .send({ error: { code: "NOT_FOUND", message: "Feedback not found." } });
    return { feedback: result.rows[0] };
  });
  app.patch("/api/v1/admin/feedback/:id", admin, async (req, reply) => {
    const id = idSchema.safeParse((req.params as { id: string }).id);
    if (!id.success || !review.safeParse(req.body).success)
      return reply
        .code(400)
        .send({
          error: { code: "INVALID_REVIEW", message: "Invalid review." },
        });
    const result = await query(
      "UPDATE student_feedback SET status='reviewed' WHERE id=$1 RETURNING id,status",
      [id.data],
    );
    if (!result.rowCount)
      return reply
        .code(404)
        .send({ error: { code: "NOT_FOUND", message: "Feedback not found." } });
    return { feedback: result.rows[0] };
  });
}
