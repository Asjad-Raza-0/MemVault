-- Telegram human-in-the-loop approvals and dashboard settings
CREATE TABLE IF NOT EXISTS app_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS approval_requests (
  id            TEXT PRIMARY KEY,
  kind          TEXT NOT NULL, -- 'oauth_connect' | 'create_project' | 'permanent_delete' | 'write_escalation'
  status        TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'approved' | 'denied' | 'consumed' | 'expired'
  key_id        TEXT NOT NULL DEFAULT '',
  client_id     TEXT NOT NULL DEFAULT '',
  title         TEXT NOT NULL,
  detail        TEXT NOT NULL DEFAULT '',
  payload       TEXT NOT NULL DEFAULT '{}',
  poll_secret   TEXT NOT NULL DEFAULT '',
  tg_message_id INTEGER,
  tg_chat_id    TEXT,
  created_at    TEXT NOT NULL,
  resolved_at   TEXT,
  expires_at    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_approval_requests_status ON approval_requests(status);
CREATE INDEX IF NOT EXISTS idx_approval_requests_created ON approval_requests(created_at DESC);
