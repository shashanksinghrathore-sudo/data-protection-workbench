-- Legal and governance controls: acceptance of the terms of use and privacy notice, and the
-- client's written authorisation before AI document reading is switched on.
ALTER TABLE users ADD COLUMN terms_version text;
ALTER TABLE users ADD COLUMN terms_accepted_at timestamptz;

ALTER TABLE organisations ADD COLUMN ai_authorisation text NOT NULL DEFAULT '';
ALTER TABLE organisations ADD COLUMN ai_authorised_at timestamptz;
ALTER TABLE organisations ADD COLUMN ai_authorised_by uuid REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX audit_at_idx ON audit_log (at);
