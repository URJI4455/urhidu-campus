import type { FastifyInstance } from "fastify";
import { query, transaction } from "../db.js";
import { requireAuth } from "../auth.js";
import { landingButtons, landingEventSchema } from "../landing-data.js";

export function registerLandingRoutes(app: FastifyInstance) {
  app.post(
    "/api/v1/landing/events",
    {
      config: { rateLimit: { max: 90, timeWindow: "1 minute" } },
    },
    async (req, reply) => {
      const parsed = landingEventSchema.safeParse(req.body);
      if (!parsed.success)
        return reply
          .code(400)
          .send({
            error: { code: "INVALID_EVENT", message: "Invalid landing event." },
          });
      const event = parsed.data;
      await transaction(async (client) => {
        await client.query(
          "INSERT INTO landing_visitors(id) VALUES($1) ON CONFLICT(id) DO UPDATE SET last_visit_at=now()",
          [event.visitorId],
        );
        const visit = await client.query(
          "INSERT INTO landing_visits(id,visitor_id) VALUES($1,$2) ON CONFLICT(id) DO NOTHING RETURNING id",
          [event.visitId, event.visitorId],
        );
        if (visit.rowCount)
          await client.query(
            "UPDATE landing_visitors SET visit_count=visit_count+1 WHERE id=$1",
            [event.visitorId],
          );
        if (event.type === "click")
          await client.query(
            "INSERT INTO landing_clicks(id,visit_id,button) SELECT $1,id,$4 FROM landing_visits WHERE id=$2 AND visitor_id=$3 ON CONFLICT(id) DO NOTHING",
            [event.eventId, event.visitId, event.visitorId, event.button],
          );
      });
      return reply.code(204).send();
    },
  );
  app.get(
    "/api/v1/admin/analytics/landing",
    { preHandler: requireAuth({ permission: "analytics.view" }) },
    async (req) => {
      const days = Math.min(
        90,
        Math.max(
          1,
          Math.floor(Number((req.query as { days?: string }).days) || 7),
        ),
      );
      const [totals, clicks, trend] = await Promise.all([
        query<{
          unique_visitors: number;
          returning_visitors: number;
          visits: number;
        }>(
          "SELECT count(*)::int AS unique_visitors,count(*) FILTER (WHERE visit_count>1)::int AS returning_visitors,coalesce(sum(visit_count),0)::int AS visits FROM landing_visitors",
        ),
        query<{ button: string; count: number }>(
          "SELECT button,count(*)::int AS count FROM landing_clicks GROUP BY button",
        ),
        query(
          "SELECT (visited_at AT TIME ZONE 'Africa/Addis_Ababa')::date AS day,count(*)::int AS visits FROM landing_visits WHERE visited_at >= ((now() AT TIME ZONE 'Africa/Addis_Ababa')::date - ($1::int-1)) AT TIME ZONE 'Africa/Addis_Ababa' GROUP BY 1 ORDER BY 1",
          [days],
        ),
      ]);
      const counts = Object.fromEntries(
        clicks.rows.map((r) => [r.button, r.count]),
      );
      return {
        ...totals.rows[0],
        total_clicks: clicks.rows.reduce((n, r) => n + r.count, 0),
        clicks: landingButtons.map((button) => ({
          button,
          count: counts[button] ?? 0,
        })),
        trend: trend.rows,
        days,
        timezone: "Africa/Addis_Ababa",
      };
    },
  );
}
