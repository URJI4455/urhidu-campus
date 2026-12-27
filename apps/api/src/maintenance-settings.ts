import type { FastifyInstance } from "fastify";
import { query } from "./db.js";

export async function readMaintenanceMode(): Promise<boolean> {
  const result = await query<{ setting_value: unknown }>(
    "SELECT setting_value FROM platform_settings WHERE setting_key='maintenance_mode'",
  );
  const row = result.rows[0];
  if (!row) return false;
  const value = row.setting_value;
  if (typeof value !== "boolean") throw new Error("Invalid maintenance mode setting");
  return value;
}

export function registerMaintenanceStatus(app: FastifyInstance) {
  app.get("/api/v1/maintenance-status", async (_req, reply) => {
    reply.header("Cache-Control", "no-store");
    return { maintenanceMode: await readMaintenanceMode() };
  });
}
