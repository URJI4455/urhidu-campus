import { query } from "./db.js";
import type { PoolClient } from "pg";

export async function audit(
  actorId: string | null,
  action: string,
  targetType?: string,
  targetId?: string,
  service?: string,
  reasonCode?: string,
  beforeAfter?: unknown,
  client?: PoolClient,
) {
  const sql =
    `INSERT INTO admin_audit_log(actor_user_id,action,target_type,target_id,service,reason_code,before_after)
    VALUES($1,$2,$3,$4,$5,$6,$7)`;
  const values = [
      actorId,
      action,
      targetType ?? null,
      targetId ?? null,
      service ?? null,
      reasonCode ?? null,
      beforeAfter ? JSON.stringify(beforeAfter) : null,
  ];
  if (client) await client.query(sql, values);
  else await query(sql, values);
}
