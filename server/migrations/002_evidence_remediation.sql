-- Evidence files: client documents kept as evidence, encrypted at rest by the application.
CREATE TABLE evidence_files (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  assessment_id uuid REFERENCES assessments(id) ON DELETE SET NULL,
  filename      text NOT NULL,
  content_type  text NOT NULL,
  size_bytes    bigint NOT NULL,
  sha256        text NOT NULL,
  storage_key   text NOT NULL,
  note          text NOT NULL DEFAULT '',
  uploaded_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  uploaded_at   timestamptz NOT NULL DEFAULT now(),
  -- Deleting removes the stored file at once; the row stays (without the file) for the audit trail.
  deleted_at    timestamptz,
  deleted_by    uuid REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX evidence_org_idx ON evidence_files (org_id, uploaded_at DESC);

-- What a file is evidence for. kind: law (methodology check, key "1.0"), area (law area "8"),
-- rfi (request number "3"), ropa (activity id), action (remediation action id), gap (gap ref).
CREATE TABLE evidence_links (
  evidence_id uuid NOT NULL REFERENCES evidence_files(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('law','area','rfi','ropa','action','gap')),
  ref         text NOT NULL CHECK (length(ref) BETWEEN 1 AND 200),
  PRIMARY KEY (evidence_id, kind, ref)
);
CREATE INDEX evidence_links_ref_idx ON evidence_links (kind, ref);

-- Remediation actions. One action per initiative (or custom item) per organisation, so progress
-- carries across reassessments: a new assessment's initiatives match the existing actions.
CREATE TABLE remediation_actions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  source               text NOT NULL CHECK (source IN ('initiative','custom')),
  source_ref           text NOT NULL,
  title                text NOT NULL,
  description          text NOT NULL DEFAULT '',
  priority             text NOT NULL DEFAULT 'Medium' CHECK (priority IN ('High','Medium','Low')),
  gap_refs             text[] NOT NULL DEFAULT '{}',
  owner_user_id        uuid REFERENCES users(id) ON DELETE SET NULL,
  owner_name           text NOT NULL DEFAULT '',
  due_date             date,
  status               text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','in_progress','blocked','done','verified','cancelled')),
  progress             integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  -- The assessment that last listed this initiative, and whether the latest sync still lists it.
  last_assessment_id   uuid REFERENCES assessments(id) ON DELETE SET NULL,
  in_latest            boolean NOT NULL DEFAULT true,
  reopened             boolean NOT NULL DEFAULT false,
  completed_at         timestamptz,
  verified_at          timestamptz,
  verified_by          uuid REFERENCES users(id) ON DELETE SET NULL,
  created_by           uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, source, source_ref)
);
CREATE INDEX actions_org_idx ON remediation_actions (org_id, status, due_date);

-- Progress log for each action: status changes and notes.
CREATE TABLE remediation_updates (
  id          bigserial PRIMARY KEY,
  action_id   uuid NOT NULL REFERENCES remediation_actions(id) ON DELETE CASCADE,
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  at          timestamptz NOT NULL DEFAULT now(),
  status_from text,
  status_to   text,
  note        text NOT NULL DEFAULT ''
);
CREATE INDEX updates_action_idx ON remediation_updates (action_id, at DESC);
