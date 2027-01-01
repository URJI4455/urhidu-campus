BEGIN;
CREATE TABLE campus_service_businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  category text NOT NULL CHECK (category IN ('barbershop','printing')),
  name text NOT NULL,
  location text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  hours text NOT NULL DEFAULT '',
  contact text NOT NULL DEFAULT '',
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE campus_service_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES campus_service_businesses(id),
  name text NOT NULL,
  price_hundredths integer NOT NULL CHECK (price_hundredths >= 0),
  active boolean NOT NULL DEFAULT true
);
CREATE TABLE campus_service_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES campus_service_businesses(id),
  price_id uuid NOT NULL REFERENCES campus_service_prices(id),
  student_id uuid NOT NULL REFERENCES users(id),
  student_snapshot jsonb NOT NULL,
  business_snapshot jsonb NOT NULL,
  form_details jsonb NOT NULL,
  pricing_snapshot jsonb NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('cbe','telebirr','kaafi','coopay','cbebirr')),
  payment_reference text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campus_service_orders_business_date ON campus_service_orders(business_id, created_at);
CREATE TABLE campus_barber_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES campus_service_businesses(id),
  settlement_day date NOT NULL,
  advance_hundredths bigint NOT NULL CHECK (advance_hundredths >= 0),
  transfer_reference text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, settlement_day)
);
COMMIT;
