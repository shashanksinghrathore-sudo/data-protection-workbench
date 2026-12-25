-- Organisations (client tenants). Every client record belongs to exactly one organisation.
CREATE TABLE organisations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  data_region text NOT NULL CHECK (data_region ~ '^[A-Z]{2}$'),
  ai_enabled  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- platform_admin and consultant are intellect& staff (org_id NULL).
-- client_admin and client_user belong to one organisation.
CREATE TABLE users (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               uuid REFERENCES organisations(id) ON DELETE CASCADE,
  email                text NOT NULL,
  name                 text NOT NULL DEFAULT '',
  role                 text NOT NULL CHECK (role IN ('platform_admin','consultant','client_admin','client_user')),
  password_hash        text NOT NULL,
  must_change_password boolean NOT NULL DEFAULT true,
  disabled             boolean NOT NULL DEFAULT false,
  failed_logins        integer NOT NULL DEFAULT 0,
  locked_until         timestamptz,
  last_login_at        timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CHECK ((role IN ('platform_admin','consultant')) = (org_id IS NULL))
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

-- Which client organisations each consultant may work on.
CREATE TABLE consultant_access (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  org_id  uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, org_id)
);

-- Server-side sessions. Only a SHA-256 of the cookie token is stored.
CREATE TABLE sessions (
  token_hash   text PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  ip           text,
  user_agent   text
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

-- One row per assessment; state is the workbench's whole assessment document.
CREATE TABLE assessments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id     uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name       text NOT NULL,
  state      jsonb NOT NULL,
  version    integer NOT NULL DEFAULT 1,
  gaps       integer NOT NULL DEFAULT 0,
  archived   boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assessments_org_idx ON assessments (org_id, updated_at DESC);

-- Saved versions ("Save" in the workbench) for history and reassessment comparisons.
CREATE TABLE assessment_checkpoints (
  id            bigserial PRIMARY KEY,
  assessment_id uuid NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  version       integer NOT NULL,
  label         text NOT NULL DEFAULT '',
  state         jsonb NOT NULL,
  gaps          integer NOT NULL DEFAULT 0,
  saved_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  saved_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX checkpoints_assessment_idx ON assessment_checkpoints (assessment_id, saved_at DESC);

-- Append-only audit trail. Never stores assessment content or AI prompts, only who did what.
CREATE TABLE audit_log (
  id      bigserial PRIMARY KEY,
  at      timestamptz NOT NULL DEFAULT now(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  org_id  uuid REFERENCES organisations(id) ON DELETE SET NULL,
  action  text NOT NULL,
  target  text,
  detail  jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip      text
);
CREATE INDEX audit_org_idx ON audit_log (org_id, at DESC);
