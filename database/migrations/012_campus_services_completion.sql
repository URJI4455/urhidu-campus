BEGIN;

ALTER TABLE campus_service_businesses
  ADD COLUMN IF NOT EXISTS image_media_id uuid REFERENCES media_assets(id),
  ADD COLUMN IF NOT EXISTS directory_visible boolean NOT NULL DEFAULT false;

ALTER TABLE campus_service_orders
  ADD COLUMN IF NOT EXISTS order_reference text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'submitted',
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS document_media_id uuid REFERENCES media_assets(id),
  ADD COLUMN IF NOT EXISTS cover_media_id uuid REFERENCES media_assets(id),
  ADD COLUMN IF NOT EXISTS collection_id text,
  ADD COLUMN IF NOT EXISTS delivery_id text,
  ADD COLUMN IF NOT EXISTS receipt_url text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE campus_service_orders
SET order_reference = 'CS-' || upper(substr(replace(id::text, '-', ''), 1, 12))
WHERE order_reference IS NULL;

ALTER TABLE campus_service_orders
  ALTER COLUMN order_reference SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS campus_service_orders_reference_uidx
  ON campus_service_orders(order_reference);
CREATE UNIQUE INDEX IF NOT EXISTS campus_service_orders_idempotency_uidx
  ON campus_service_orders(idempotency_key)
  WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS campus_service_orders_collection_uidx
  ON campus_service_orders(collection_id)
  WHERE collection_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS campus_service_orders_delivery_uidx
  ON campus_service_orders(delivery_id)
  WHERE delivery_id IS NOT NULL;

ALTER TABLE campus_service_orders
  ADD CONSTRAINT campus_service_orders_status_check
  CHECK (status IN ('submitted')),
  ADD CONSTRAINT campus_service_orders_payment_status_check
  CHECK (payment_status IN ('pending','verified','rejected'));

CREATE TABLE IF NOT EXISTS campus_service_payment_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES campus_service_orders(id) ON DELETE CASCADE,
  media_id uuid REFERENCES media_assets(id),
  transaction_reference text NOT NULL,
  payment_method text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','verified','rejected')),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS campus_service_orders_student_created
  ON campus_service_orders(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS campus_service_orders_business_status
  ON campus_service_orders(business_id, created_at DESC);

COMMIT;
