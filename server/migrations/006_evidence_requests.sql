-- Evidence that goes out of date. After this day the file is kept but no longer supports a "compliant" rating.
ALTER TABLE evidence_files ADD COLUMN expires_on date;

-- Evidence requests: a document asked of the client, with a due date, the client's answer and the consultant's review.
CREATE TABLE evidence_requests (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  assessment_id    uuid REFERENCES assessments(id) ON DELETE SET NULL,
  title            text NOT NULL,
  details          text NOT NULL DEFAULT '',
  -- The requirement the document supports, as in evidence_links. Both null for a request made by hand.
  kind             text CHECK (kind IN ('area','req','inst','dm','ai','rfi')),
  ref              text CHECK (length(ref) BETWEEN 1 AND 200),
  assignee_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  due_date         date,
  status           text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','submitted','accepted','cancelled')),
  returned_at      timestamptz,
  reminded_at      timestamptz,
  created_by       uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind IS NULL) = (ref IS NULL))
);
CREATE INDEX evidence_requests_org_idx ON evidence_requests (org_id, status, due_date);
-- One open request per requirement and client.
CREATE UNIQUE INDEX evidence_requests_open_idx ON evidence_requests (org_id, kind, ref) WHERE status IN ('requested','submitted');

CREATE TABLE evidence_request_updates (
  id         bigserial PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES evidence_requests(id) ON DELETE CASCADE,
  user_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  at         timestamptz NOT NULL DEFAULT now(),
  action     text NOT NULL,
  note       text NOT NULL DEFAULT ''
);
CREATE INDEX evidence_request_updates_idx ON evidence_request_updates (request_id, at DESC);

ALTER TABLE evidence_links DROP CONSTRAINT evidence_links_kind_check;
ALTER TABLE evidence_links ADD CONSTRAINT evidence_links_kind_check CHECK (kind IN ('law','area','req','inst','dm','ai','rfi','ropa','action','gap','request'));
