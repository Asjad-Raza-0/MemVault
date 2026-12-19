-- Agent Memory v2 D1 schema (single migration)
-- Applied with: wrangler d1 migrations apply agent-memory --local (then remote)

PRAGMA foreign_keys = ON;

-- Projects (scopes that memories belong to)
CREATE TABLE IF NOT EXISTS projects (
  slug         TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  description  TEXT,
  goal         TEXT,
  status       TEXT NOT NULL DEFAULT 'active',
  aliases      TEXT NOT NULL DEFAULT '',
  group_name   TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

-- Memories / entries
CREATE TABLE IF NOT EXISTS entries (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  scope        TEXT NOT NULL,
  kind         TEXT NOT NULL,
  title        TEXT NOT NULL,
  content      TEXT NOT NULL,
  tags         TEXT NOT NULL DEFAULT '',
  pinned       INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'active',
  visibility   TEXT NOT NULL DEFAULT 'normal',
  review       TEXT NOT NULL DEFAULT 'approved',
  agent        TEXT NOT NULL DEFAULT 'unknown',
  key_id       TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  version      INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE INDEX IF NOT EXISTS idx_entries_scope ON entries(scope);
CREATE INDEX IF NOT EXISTS entries_scope_status_review_visibility ON entries(scope, status, review, visibility);
CREATE INDEX IF NOT EXISTS idx_entries_updated_at ON entries(updated_at DESC);

-- Full-text search over entries (used via entries_fts MATCH)
CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
  title,
  content,
  tags,
  content='entries',
  content_rowid='id'
);

CREATE TRIGGER IF NOT EXISTS entries_ai AFTER INSERT ON entries BEGIN
  INSERT INTO entries_fts (rowid, title, content, tags) VALUES (new.id, new.title, new.content, new.tags);
END;
CREATE TRIGGER IF NOT EXISTS entries_ad AFTER DELETE ON entries BEGIN
  INSERT INTO entries_fts(entries_fts, rowid, title, content, tags) VALUES ('delete', old.id, old.title, old.content, old.tags);
END;
CREATE TRIGGER IF NOT EXISTS entries_au AFTER UPDATE ON entries BEGIN
  INSERT INTO entries_fts(entries_fts, rowid, title, content, tags) VALUES ('delete', old.id, old.title, old.content, old.tags);
  INSERT INTO entries_fts (rowid, title, content, tags) VALUES (new.id, new.title, new.content, new.tags);
END;

-- Entry edit history (snapshots)
CREATE TABLE IF NOT EXISTS entry_versions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id   INTEGER NOT NULL,
  version    INTEGER NOT NULL,
  title      TEXT NOT NULL,
  content    TEXT NOT NULL,
  kind       TEXT NOT NULL,
  tags       TEXT NOT NULL DEFAULT '',
  agent      TEXT NOT NULL DEFAULT 'unknown',
  key_id     TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_entry_versions_entry_id ON entry_versions(entry_id);

-- Sessions (session summaries handed off between agents)
CREATE TABLE IF NOT EXISTS sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  project      TEXT NOT NULL,
  agent        TEXT NOT NULL,
  summary      TEXT NOT NULL,
  completed    TEXT NOT NULL DEFAULT '[]',
  next_steps   TEXT NOT NULL DEFAULT '[]',
  open_questions TEXT NOT NULL DEFAULT '[]',
  created_at   TEXT NOT NULL,
  review       TEXT NOT NULL DEFAULT 'approved',
  key_id       TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_sessions_project ON sessions(project);
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions(created_at DESC);

-- Agent API keys (amk_...)
CREATE TABLE IF NOT EXISTS api_keys (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  token_hash        TEXT NOT NULL UNIQUE,
  token_hint        TEXT NOT NULL DEFAULT '',
  role              TEXT NOT NULL DEFAULT 'agent',
  global_access     TEXT NOT NULL DEFAULT 'read',
  can_create_projects INTEGER NOT NULL DEFAULT 0,
  pack              TEXT NOT NULL DEFAULT 'default',
  expires_at        TEXT,
  created_at        TEXT NOT NULL,
  revoked_at        TEXT,
  last_used_at      TEXT,
  client_id         TEXT
);
CREATE INDEX IF NOT EXISTS idx_api_keys_token_hash ON api_keys(token_hash);

-- Per-project access grants for keys
CREATE TABLE IF NOT EXISTS grants (
  key_id  TEXT NOT NULL,
  project TEXT NOT NULL,
  level   TEXT NOT NULL,
  PRIMARY KEY (key_id, project)
);
CREATE INDEX IF NOT EXISTS idx_grants_key_id ON grants(key_id);

-- Links between memories
CREATE TABLE IF NOT EXISTS links (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  src       INTEGER NOT NULL,
  dst       INTEGER NOT NULL,
  rel       TEXT NOT NULL DEFAULT 'relates_to',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_links_src ON links(src);
CREATE INDEX IF NOT EXISTS idx_links_dst ON links(dst);

-- Audit log
CREATE TABLE IF NOT EXISTS audit_log (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  ts     TEXT NOT NULL,
  key_id TEXT NOT NULL,
  tool   TEXT NOT NULL,
  project TEXT,
  target TEXT,
  ok     INTEGER NOT NULL DEFAULT 1,
  detail TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_log_key_id ON audit_log(key_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_ts ON audit_log(ts DESC);

-- OAuth 2.1 clients (remote MCP connectors)
CREATE TABLE IF NOT EXISTS oauth_clients (
  client_id     TEXT PRIMARY KEY,
  client_name   TEXT NOT NULL,
  redirect_uris TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

-- OAuth authorization codes
CREATE TABLE IF NOT EXISTS oauth_codes (
  code_hash     TEXT PRIMARY KEY,
  client_id     TEXT NOT NULL,
  redirect_uri  TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  key_id        TEXT NOT NULL,
  resource      TEXT NOT NULL DEFAULT '',
  expires_at    TEXT NOT NULL,
  used          INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_oauth_codes_client_id ON oauth_codes(client_id);

-- OAuth access & refresh tokens
CREATE TABLE IF NOT EXISTS oauth_tokens (
  token_hash  TEXT PRIMARY KEY,
  kind        TEXT NOT NULL, -- 'access' | 'refresh'
  key_id      TEXT NOT NULL,
  client_id   TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  revoked_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_oauth_tokens_key_id ON oauth_tokens(key_id);
