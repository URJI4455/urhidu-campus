-- Student feedback records. Related item existence is validated by the API.
CREATE TABLE student_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('bug','suggestion','ux','general')),
  message text NOT NULL CHECK (
    char_length(message) BETWEEN 1 AND 2000 AND btrim(message) <> ''
  ),
  rating integer CHECK (rating BETWEEN 1 AND 5),
  service text NOT NULL CHECK (
    service IN ('home','marketplace','lost_found','account','notifications','profile')
  ),
  related_entity_type text CHECK (
    related_entity_type IN ('listing','lost_report','found_report')
  ),
  related_entity_id uuid,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','reviewed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (related_entity_type IS NULL AND related_entity_id IS NULL)
    OR (
      related_entity_type IS NOT NULL AND related_entity_id IS NOT NULL
      AND (
        (related_entity_type = 'listing' AND service = 'marketplace')
        OR (related_entity_type IN ('lost_report','found_report') AND service = 'lost_found')
      )
    )
  )
);

CREATE INDEX student_feedback_created ON student_feedback(created_at DESC, id);
CREATE INDEX student_feedback_status_created ON student_feedback(status, created_at DESC);
CREATE INDEX student_feedback_service_created ON student_feedback(service, created_at DESC);
CREATE INDEX student_feedback_user ON student_feedback(user_id);
