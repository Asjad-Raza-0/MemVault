-- Security, universal OAuth 2.1/2.0, expiry, and rate limiting
ALTER TABLE oauth_clients ADD COLUMN token_endpoint_auth_method TEXT NOT NULL DEFAULT 'none';
ALTER TABLE oauth_clients ADD COLUMN client_secret_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE oauth_clients ADD COLUMN scope TEXT NOT NULL DEFAULT 'memory';

ALTER TABLE oauth_codes ADD COLUMN code_challenge_method TEXT NOT NULL DEFAULT 'S256';
ALTER TABLE oauth_codes ADD COLUMN scope TEXT NOT NULL DEFAULT 'memory';

ALTER TABLE oauth_tokens ADD COLUMN scope TEXT NOT NULL DEFAULT 'memory';

ALTER TABLE entries ADD COLUMN expires_at TEXT;
ALTER TABLE entries ADD COLUMN flagged_reason TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_entries_expires_at ON entries(expires_at);

ALTER TABLE sessions ADD COLUMN flagged_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE api_keys ADD COLUMN skip_global INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket   TEXT PRIMARY KEY,
  count    INTEGER NOT NULL DEFAULT 0,
  reset_at TEXT NOT NULL
);
