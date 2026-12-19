import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { startNodeServer } from "../dist/node.js";

const OWNER_TOKEN = "mv_test_owner_token_1234567890";

async function rpc(url, token, method, params = {}, id = 1) {
  const res = await fetch(`${url}/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params })
  });
  assert.equal(res.status, 200);
  return await res.json();
}

test("local server end-to-end: health, UI, MCP tools, secret guard, scoped keys, and Telegram settings", async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), "memvault-test-"));
  const dbPath = resolve(dir, "test.db");
  const srv = await startNodeServer({
    host: "127.0.0.1",
    port: 0,
    dbPath,
    memoryToken: OWNER_TOKEN,
    enableTelegram: false,
    localMode: true
  });

  t.after(async () => {
    await srv.close();
    rmSync(dir, { recursive: true, force: true });
  });

  // 1. Migrations ran on fresh SQLite DB
  assert.ok(srv.appliedMigrations.length >= 3);

  // 2. Health endpoint
  const h = await fetch(`${srv.url}/health`);
  assert.equal(h.status, 200);
  const hj = await h.json();
  assert.equal(hj.ok, true);

  // 3. Dashboard HTML + CSP
  const app = await fetch(`${srv.url}/app`);
  assert.equal(app.status, 200);
  assert.match(app.headers.get("content-security-policy") || "", /script-src 'nonce-/);
  const html = await app.text();
  assert.match(html, /MemVault/);

  // 4. Unauthorized /mcp advertises OAuth protected resource metadata
  const unauth = await fetch(`${srv.url}/mcp`, { method: "POST", body: "{}" });
  assert.equal(unauth.status, 401);
  assert.match(unauth.headers.get("www-authenticate") || "", /oauth-protected-resource\/mcp/);

  // 5. Well-known OAuth discovery uses dynamic origin
  const prm = await (await fetch(`${srv.url}/.well-known/oauth-protected-resource/mcp`)).json();
  assert.equal(prm.resource, `${srv.url}/mcp`);
  assert.deepEqual(prm.authorization_servers, [srv.url]);

  // 6. MCP initialize + tools/list
  const init = await rpc(srv.url, OWNER_TOKEN, "initialize", { protocolVersion: "2025-11-25" });
  assert.equal(init.result.serverInfo.title, "MemVault");

  const tools = await rpc(srv.url, OWNER_TOKEN, "tools/list");
  assert.ok(tools.result.tools.length >= 20);

  // 7. Create project, remember note, search via FTS5, get_context, save_session
  const up = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "upsert_project",
    arguments: { slug: "demo-app", name: "Demo App", goal: "Verify local SQLite FTS5" }
  });
  assert.equal(up.result.isError, false);

  const rem = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember",
    arguments: {
      project: "demo-app",
      kind: "decision",
      title: "Use SQLite FTS5",
      content: "Runs locally with zero native dependencies on Node 24.",
      tags: ["sqlite", "fts5"],
      agent: "test-runner"
    }
  });
  assert.equal(rem.result.isError, false);
  assert.match(rem.result.content[0].text, /Saved memory #1/);

  const srch = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "search_memory",
    arguments: { query: "SQLite FTS5", project: "demo-app" }
  });
  assert.equal(srch.result.isError, false);
  assert.match(srch.result.content[0].text, /Use SQLite FTS5/);

  const sess = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "save_session",
    arguments: {
      project: "demo-app",
      summary: "Verified local SQLite engine end-to-end.",
      completed: ["Ran migrations", "Tested FTS5 search"],
      next_steps: ["Publish npm package"],
      agent: "test-runner"
    }
  });
  assert.equal(sess.result.isError, false);

  const ctx = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "get_context",
    arguments: { project: "demo-app" }
  });
  assert.match(ctx.result.content[0].text, /Use SQLite FTS5/);
  assert.match(ctx.result.content[0].text, /Verified local SQLite engine/);

  // 8. Secret guard blocks API keys
  const bad = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember",
    arguments: {
      project: "demo-app",
      kind: "note",
      title: "Leaked key",
      content: "My key is sk-1234567890abcdefghijklmnop"
    }
  });
  assert.equal(bad.result.isError, true);
  assert.match(bad.result.content[0].text, /Not saved/);

  // 9. Scoped propose-only amk_ key queues writes in review
  const kRes = await fetch(`${srv.url}/api/keys`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${OWNER_TOKEN}` },
    body: JSON.stringify({
      name: "propose-bot",
      global_access: "none",
      grants: { "demo-app": "propose" }
    })
  });
  assert.equal(kRes.status, 201);
  const kJson = await kRes.json();
  assert.match(kJson.token, /^amk_/);

  const prop = await rpc(srv.url, kJson.token, "tools/call", {
    name: "remember",
    arguments: {
      project: "demo-app",
      kind: "note",
      title: "Proposed change",
      content: "Should wait in review queue."
    }
  });
  assert.equal(prop.result.isError, false);
  assert.match(prop.result.content[0].text, /PENDING REVIEW/);

  // 10. Telegram relay settings validate & never leak bot token
  const tgBad = await fetch(`${srv.url}/api/telegram`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${OWNER_TOKEN}` },
    body: JSON.stringify({ tg_chat_id: "not-a-number" })
  });
  assert.equal(tgBad.status, 400);

  const tgHttp = await fetch(`${srv.url}/api/telegram`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${OWNER_TOKEN}` },
    body: JSON.stringify({ tg_relay_url: "http://evil.example.com" })
  });
  assert.equal(tgHttp.status, 400);

  const tgOk = await fetch(`${srv.url}/api/telegram`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${OWNER_TOKEN}` },
    body: JSON.stringify({
      tg_relay_url: "https://memvault-relay.example.workers.dev",
      tg_chat_id: "123456789"
    })
  });
  assert.equal(tgOk.status, 200);
  const tgJson = await tgOk.json();
  assert.equal(tgJson.mode, "relay");
  assert.equal(tgJson.chat_id_set, true);
  assert.equal(tgJson.settings.tg_bot_token, undefined);

  // Local bot token accepted in LOCAL_MODE and hidden from GET response
  await fetch(`${srv.url}/api/telegram`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${OWNER_TOKEN}` },
    body: JSON.stringify({ tg_bot_token: "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890" })
  });
  const tgGet = await (await fetch(`${srv.url}/api/telegram`, {
    headers: { authorization: `Bearer ${OWNER_TOKEN}` }
  })).json();
  assert.equal(tgGet.mode, "direct");
  assert.equal(tgGet.settings.tg_bot_token, undefined);
});
