import type { FastifyRequest } from "fastify";
import { query } from "./db.js";
import { tokenHash } from "./security.js";

export type MaintenanceSettingRow = {
  setting_value?: unknown;
} | null;

export function maintenanceModeFromSetting(row: MaintenanceSettingRow): boolean {
  if (!row) return false;
  if (typeof row.setting_value !== "boolean")
    throw new Error("maintenance_mode setting must be a boolean");
  return row.setting_value;
}

export async function readMaintenanceMode(): Promise<boolean> {
  const result = await query<{ setting_value: unknown }>(
    "SELECT setting_value FROM platform_settings WHERE setting_key='maintenance_mode'",
  );
  return maintenanceModeFromSetting(result.rows[0] ?? null);
}

export async function isMaintenanceAdministrator(
  req: FastifyRequest,
): Promise<boolean> {
  const raw = req.cookies.cs_session;
  if (!raw) return false;
  const result = await query(
    `SELECT 1
     FROM user_sessions s
     JOIN users u ON u.id=s.user_id
     JOIN admin_role_assignments a ON a.user_id=u.id
     JOIN admin_roles r ON r.id=a.role_id
     WHERE s.refresh_token_hash=$1
       AND s.revoked_at IS NULL
       AND s.expires_at>now()
       AND s.last_active_at>now()-interval '14 days'
       AND s.mfa_verified=true
       AND u.status='active'
       AND u.mfa_enabled=true
       AND a.revoked_at IS NULL
       AND (a.expires_at IS NULL OR a.expires_at>now())
     LIMIT 1`,
    [tokenHash(raw)],
  );
  return Boolean(result.rowCount);
}

export async function isMaintenanceAdminSession(
  req: FastifyRequest,
): Promise<boolean> {
  const raw = req.cookies.cs_session;
  if (!raw) return false;
  const result = await query(
    `SELECT 1
     FROM user_sessions s
     JOIN users u ON u.id=s.user_id
     JOIN admin_role_assignments a ON a.user_id=u.id
     WHERE s.refresh_token_hash=$1
       AND s.revoked_at IS NULL
       AND s.expires_at>now()
       AND s.last_active_at>now()-interval '14 days'
       AND u.status='active'
       AND u.mfa_enabled=true
       AND a.revoked_at IS NULL
       AND (a.expires_at IS NULL OR a.expires_at>now())
     LIMIT 1`,
    [tokenHash(raw)],
  );
  return Boolean(result.rowCount);
}

export function maintenanceRequestAllowed(
  url: string,
  isAdministrator: boolean,
  isAdminSession = false,
): boolean {
  const pathname = url.split("?")[0] ?? "";
  if (isAdministrator) return true;
  if (pathname === "/healthz" || pathname === "/api/v1/maintenance/status")
    return true;
  if (
    pathname === "/api/v1/auth/login" ||
    pathname === "/api/v1/auth/logout" ||
    pathname === "/api/v1/auth/csrf"
  )
    return true;
  if (pathname.startsWith("/api/v1/auth/mfa/")) return true;
  if (pathname === "/api/v1/me") return isAdministrator;
  if (pathname.startsWith("/api/v1/admin/")) return isAdministrator;
  return false;
}
