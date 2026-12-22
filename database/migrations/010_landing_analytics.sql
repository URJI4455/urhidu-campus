CREATE TABLE IF NOT EXISTS landing_visitors (
  id uuid PRIMARY KEY,
  first_visit_at timestamptz NOT NULL DEFAULT now(),
  last_visit_at timestamptz NOT NULL DEFAULT now(),
  visit_count integer NOT NULL DEFAULT 0 CHECK (visit_count >= 0)
);
CREATE TABLE IF NOT EXISTS landing_visits (
  id uuid PRIMARY KEY,
  visitor_id uuid NOT NULL REFERENCES landing_visitors(id),
  visited_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS landing_visits_time_idx ON landing_visits(visited_at);
CREATE INDEX IF NOT EXISTS landing_visits_visitor_idx ON landing_visits(visitor_id);
CREATE TABLE IF NOT EXISTS landing_clicks (
  id uuid PRIMARY KEY,
  visit_id uuid NOT NULL REFERENCES landing_visits(id),
  button text NOT NULL CHECK (button IN ('login','get_started','explore','learn_more','final_get_started')),
  clicked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS landing_clicks_time_idx ON landing_clicks(clicked_at);
