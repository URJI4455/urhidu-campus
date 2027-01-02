BEGIN;
ALTER TABLE campus_service_businesses ADD COLUMN IF NOT EXISTS booking_slots jsonb NOT NULL DEFAULT '["09:00","09:30","10:00","10:30","11:00","11:30","13:00","13:30","14:00","14:30","15:00","15:30","16:00","16:30","17:00","17:30"]'::jsonb;
ALTER TABLE campus_service_orders ADD COLUMN IF NOT EXISTS fulfillment_status text NOT NULL DEFAULT 'submitted';
ALTER TABLE campus_service_orders DROP CONSTRAINT IF EXISTS campus_service_fulfillment_check;
ALTER TABLE campus_service_orders ADD CONSTRAINT campus_service_fulfillment_check
  CHECK (fulfillment_status IN ('submitted','confirmed','in_progress','ready','completed','delivered','cancelled'));
CREATE INDEX IF NOT EXISTS campus_service_orders_fulfillment ON campus_service_orders(fulfillment_status,created_at DESC);
COMMIT;
