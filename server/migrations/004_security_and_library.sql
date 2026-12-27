-- Two-step sign-in, single sign-on, shared rate limits, library approvals, law-change flags, malware scan status.
ALTER TABLE users ADD COLUMN mfa_secret text;
ALTER TABLE users ADD COLUMN mfa_enabled_at timestamptz;
ALTER TABLE users ADD COLUMN mfa_last_step bigint NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN mfa_recovery text[] NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN sso_subject text UNIQUE;
ALTER TABLE users ADD COLUMN can_approve boolean NOT NULL DEFAULT false;
ALTER TABLE sessions ADD COLUMN method text NOT NULL DEFAULT 'password';

-- Password accepted, second step pending. Short-lived and single use.
CREATE TABLE login_tickets (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tries int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL
);
CREATE TABLE sso_states (
  state_hash text PRIMARY KEY,
  nonce text NOT NULL,
  verifier text NOT NULL,
  next text NOT NULL DEFAULT '/',
  expires_at timestamptz NOT NULL
);
CREATE TABLE rate_limits (
  key text PRIMARY KEY,
  hits int NOT NULL,
  resets_at timestamptz NOT NULL
);

-- Who approved each entry of the obligations library, and the exact wording they approved.
CREATE TABLE library_approvals (
  id bigserial PRIMARY KEY,
  entry_key text NOT NULL,
  text_hash text NOT NULL,
  approver_id uuid REFERENCES users(id) ON DELETE SET NULL,
  approver_name text NOT NULL,
  qualification text NOT NULL,
  note text NOT NULL DEFAULT '',
  approved_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  withdrawn_by uuid REFERENCES users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX library_approvals_live ON library_approvals (entry_key) WHERE withdrawn_at IS NULL;

ALTER TABLE remediation_actions ADD COLUMN law_flag text NOT NULL DEFAULT '';
ALTER TABLE evidence_files ADD COLUMN scan_status text NOT NULL DEFAULT 'not_scanned';
