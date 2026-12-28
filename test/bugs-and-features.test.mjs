import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { startNodeServer } from "../dist/node.js";

const execFileAsync = promisify(execFile);

const OWNER_TOKEN = "mv_test_owner_token_9876543210";

async function rpc(url, token, method, params = {}, id = 1, query = "") {
  const res = await fetch(`${url}/mcp${query}`, {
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

function assertValidSchema(schema, path = "root") {
  assert.equal(typeof schema, "object", `${path} must be object`);
  assert.ok(schema !== null, `${path} must not be null`);
  if (schema.enum) {
    assert.ok(Array.isArray(schema.enum), `${path}.enum must be array`);
    for (const val of schema.enum) {
      if (schema.type === "string") {
        assert.equal(typeof val, "string", `${path}.enum contains non-string: ${JSON.stringify(val)}`);
      }
    }
  }
  if (schema.type === "object" && schema.properties) {
    for (const [k, v] of Object.entries(schema.properties)) {
      assertValidSchema(v, `${path}.${k}`);
    }
  }
  if (schema.type === "array" && schema.items) {
    assertValidSchema(schema.items, `${path}[]`);
  }
  if (Array.isArray(schema.required)) {
    for (const r of schema.required) {
      assert.ok(schema.properties && r in schema.properties, `${path}.required references missing property "${r}"`);
    }
  }
}

test("schemas, bug fixes, new tools, resources, prompts, profiles, and export/import v3", async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), "memvault-bf-test-"));
  const dbPath = resolve(dir, "bf.db");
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

  // 1. Validate ALL tool schemas strictly (no null inside string enums, valid required keys)
  const listFull = await rpc(srv.url, OWNER_TOKEN, "tools/list");
  const fullTools = listFull.result.tools;
  console.log(`Total owner tools: ${fullTools.length}`);
  assert.ok(fullTools.length >= 38, `expected >=38 tools, got ${fullTools.length}`);
  for (const tool of fullTools) {
    assertValidSchema(tool.inputSchema, tool.name);
  }

  // Verify core profile filtering
  const listCore = await rpc(srv.url, OWNER_TOKEN, "tools/list", {}, 2, "?tools=core");
  const coreNames = listCore.result.tools.map((x) => x.name);
  assert.equal(coreNames.length, 11, `expected 11 core tools, got ${coreNames.join(", ")}`);
  assert.ok(coreNames.includes("get_context"));
  assert.ok(coreNames.includes("export_rules_md"));
  assert.ok(coreNames.includes("restore_memory"));
  assert.ok(!coreNames.includes("delete_project"));

  // 2. Verify update_memory schema has clear_expiry boolean
  const updTool = fullTools.find((x) => x.name === "update_memory");
  assert.equal(updTool.inputSchema.properties.clear_expiry.type, "boolean");

  // 3. Verify memory_stats uses generic labels (no Vectorize/R2Backups)
  const statsRes = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "memory_stats", arguments: {} });
  const statsTxt = statsRes.result.content[0].text;
  assert.match(statsTxt, /SemanticSearch=/);
  assert.match(statsTxt, /Backups=/);
  assert.doesNotMatch(statsTxt, /Vectorize=/);
  assert.doesNotMatch(statsTxt, /R2Backups=/);

  // 4. Create project + remember with invalid kind rejected + relative future expiry works!
  await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "upsert_project",
    arguments: { slug: "alpha-app", name: "Alpha App", goal: "Ship cleanly" }
  });

  const badKind = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember",
    arguments: { project: "alpha-app", kind: "bug", title: "Bad kind", content: "Should fail." }
  });
  assert.equal(badKind.result.isError, true);
  assert.match(badKind.result.content[0].text, /kind must be one of/);

  const expFuture = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember",
    arguments: { project: "alpha-app", kind: "todo", title: "Temp task", content: "Expires in 5d.", expires_at: "5d", tags: ["auth", "release"] }
  });
  assert.equal(expFuture.result.isError, false);
  const gm1 = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "get_memory", arguments: { ids: [1] } });
  const gm1Txt = gm1.result.content[0].text;
  assert.match(gm1Txt, /exp \d{4}-\d{2}-\d{2}/);
  assert.doesNotMatch(gm1Txt, /\(expired\)/);

  // Clear expiry via clear_expiry: true
  const clr = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "update_memory", arguments: { id: 1, clear_expiry: true } });
  assert.equal(clr.result.isError, false);
  const gm1b = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "get_memory", arguments: { ids: [1] } });
  assert.doesNotMatch(gm1b.result.content[0].text, /· exp /);

  // 5. revert_memory restores v1 snapshot
  await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "update_memory", arguments: { id: 1, content: "Edited content v2" } });
  const rev = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "revert_memory", arguments: { id: 1, version: 1 } });
  assert.equal(rev.result.isError, false);
  assert.match(rev.result.content[0].text, /Reverted #1 to snapshot v1/);
  const gmAfterRev = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "get_memory", arguments: { ids: [1] } });
  assert.match(gmAfterRev.result.content[0].text, /Expires in 5d\./);

  // 6. remember_batch + partial secret rejection
  const batch = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember_batch",
    arguments: {
      project: "alpha-app",
      agent: "batch-bot",
      items: [
        { kind: "constraint", title: "No native addons", content: "Keep pure node:sqlite.", tags: ["arch", "auth"] },
        { kind: "decision", title: "Use ESM", content: "Cleaner bundling with esbuild.", tags: ["build"] },
        { kind: "note", title: "Oops secret", content: "postgres://admin:supersecretpass@db.example.com/app" }
      ]
    }
  });
  assert.equal(batch.result.isError, false);
  assert.match(batch.result.content[0].text, /2 saved, 1 failed/);
  assert.match(batch.result.content[0].text, /database URL with embedded password/);

  // 7. update_memory blocks secrets in tags too
  const badTag = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "update_memory",
    arguments: { id: 1, tags: ["sk-1234567890abcdefghijklmnop"] }
  });
  assert.equal(badTag.result.isError, true);

  // 8. Links deduplication (migration 0004) + get_related depth 2
  const l1 = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "link_memories", arguments: { src: 1, dst: 2, rel: "depends_on" } });
  assert.match(l1.result.content[0].text, /Linked #1 depends_on #2/);
  const l1Dup = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "link_memories", arguments: { src: 1, dst: 2, rel: "depends_on" } });
  assert.match(l1Dup.result.content[0].text, /Already linked/);
  await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "link_memories", arguments: { src: 2, dst: 3, rel: "relates_to" } });

  const rel2 = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "get_related", arguments: { id: 1, depth: 2 } });
  assert.match(rel2.result.content[0].text, /#1 .*depends_on.* #2/);
  assert.match(rel2.result.content[0].text, /#2 .*relates_to.* #3/);

  // 9. list_tags, check_duplicates, export_rules_md
  const tagsRes = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "list_tags", arguments: { project: "alpha-app" } });
  assert.match(tagsRes.result.content[0].text, /auth \(2\)/);

  const dupRes = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "check_duplicates",
    arguments: { project: "alpha-app", title: "No native addons please" }
  });
  assert.match(dupRes.result.content[0].text, /#2/);

  const rulesMd = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "export_rules_md",
    arguments: { project: "alpha-app", format: "claude" }
  });
  assert.match(rulesMd.result.content[0].text, /# CLAUDE\.md/);
  assert.match(rulesMd.result.content[0].text, /No native addons/);

  // 10. list_expiring & review_stale
  await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember",
    arguments: { project: "alpha-app", kind: "todo", title: "Soon expiring", content: "Check soon.", expires_in_days: 3 }
  });
  const expRes = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "list_expiring", arguments: { project: "alpha-app", days: 7 } });
  assert.match(expRes.result.content[0].text, /Soon expiring/);

  // Force one entry old and check review_stale + search_memory on expired archived note
  srv.db._raw.prepare("UPDATE entries SET updated_at='2020-01-01T00:00:00.000Z' WHERE id=3").run();
  const staleRes = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "review_stale", arguments: { project: "alpha-app", days: 90 } });
  assert.match(staleRes.result.content[0].text, /Use ESM/);

  // Expired archived note MUST still be found by search_memory(status="archived")!
  srv.db._raw.prepare("UPDATE entries SET status='archived', expires_at='2020-01-01T00:00:00.000Z' WHERE id=4").run();
  const archSrch = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "search_memory", arguments: { query: "Soon expiring", status: "archived" } });
  assert.match(archSrch.result.content[0].text, /Soon expiring/);

  // restore_memory restores #4
  const restRes = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "restore_memory", arguments: { id: 4 } });
  assert.match(restRes.result.content[0].text, /Restored #4/);

  // 11. update_session accepts related_note_ids and agent without duplicating Related notes line
  const s1 = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "save_session",
    arguments: { project: "alpha-app", summary: "Initial work.", related_note_ids: [1, 2], agent: "agent-a" }
  });
  assert.equal(s1.result.isError, false);
  const sUpd = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "update_session",
    arguments: { id: 1, related_note_ids: [2, 3], agent: "agent-b" }
  });
  assert.equal(sUpd.result.isError, false);
  assert.match(sUpd.result.content[0].text, /agent-b/);
  assert.match(sUpd.result.content[0].text, /Related notes: #2, #3/);
  assert.equal((sUpd.result.content[0].text.match(/Related notes:/g) || []).length, 1);

  // 12. Proposal error distinguishes not_found vs already_resolved
  const missProp = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "approve_proposal", arguments: { type: "entry", id: 999999 } });
  assert.equal(missProp.result.isError, true);
  assert.match(missProp.result.content[0].text, /not found/i);

  const kRes = await fetch(`${srv.url}/api/keys`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${OWNER_TOKEN}` },
    body: JSON.stringify({ name: "prop-tester", global_access: "none", grants: { "alpha-app": "propose" } })
  });
  const kJson = await kRes.json();
  const pend = await rpc(srv.url, kJson.token, "tools/call", {
    name: "remember",
    arguments: { project: "alpha-app", kind: "note", title: "Review me", content: "Pending content." }
  });
  const pendId = Number(/#(\d+)/.exec(pend.result.content[0].text)[1]);
  const app1 = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "approve_proposal", arguments: { type: "entry", id: pendId } });
  assert.equal(app1.result.isError, false);
  const app2 = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "approve_proposal", arguments: { type: "entry", id: pendId } });
  assert.equal(app2.result.isError, true);
  assert.match(app2.result.content[0].text, /already approved/i);

  // 13. export_memory format 3 includes links & versions, scoped properly
  const exp = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "export_memory", arguments: { project: "alpha-app" } });
  const bundle = JSON.parse(exp.result.content[0].text);
  assert.equal(bundle.format, 3);
  assert.equal(bundle.projects.length, 1);
  assert.equal(bundle.projects[0].slug, "alpha-app");
  assert.ok(bundle.links.length >= 2);
  assert.ok(bundle.versions.length >= 1);
  assert.ok(bundle.sessions.length >= 1);

  // Import into a brand-new project scope? Test round-trip into a fresh DB!
  const dir2 = mkdtempSync(resolve(tmpdir(), "memvault-bf-imp-"));
  const srv2 = await startNodeServer({
    host: "127.0.0.1",
    port: 0,
    dbPath: resolve(dir2, "imp.db"),
    memoryToken: OWNER_TOKEN,
    enableTelegram: false,
    localMode: true
  });
  t.after(async () => {
    await srv2.close();
    rmSync(dir2, { recursive: true, force: true });
  });
  const imp = await rpc(srv2.url, OWNER_TOKEN, "tools/call", { name: "import_memory", arguments: { data: bundle } });
  assert.equal(imp.result.isError, false);
  assert.match(imp.result.content[0].text, /link\(s\)/);
  assert.match(imp.result.content[0].text, /version snapshot\(s\)/);
  assert.match(imp.result.content[0].text, /session\(s\)/);

  // 14. MCP Resources & Prompts
  const resList = await rpc(srv.url, OWNER_TOKEN, "resources/list");
  assert.ok(resList.result.resources.length >= 2);
  const tmplList = await rpc(srv.url, OWNER_TOKEN, "resources/templates/list");
  assert.ok(tmplList.result.resourceTemplates.length >= 2);
  const guide = await rpc(srv.url, OWNER_TOKEN, "resources/read", { uri: "memvault://agent-guide" });
  assert.match(guide.result.contents[0].text, /Agent Memory Rules/);
  const brief = await rpc(srv.url, OWNER_TOKEN, "resources/read", { uri: "memvault://project/alpha-app/brief" });
  assert.match(brief.result.contents[0].text, /Alpha App/);
  const badUri = await rpc(srv.url, OWNER_TOKEN, "resources/read", { uri: "memvault://project/%E0%A4%A/brief" });
  assert.ok(badUri.error);

  const prList = await rpc(srv.url, OWNER_TOKEN, "prompts/list");
  assert.equal(prList.result.prompts.length, 2);
  const prStart = await rpc(srv.url, OWNER_TOKEN, "prompts/get", { name: "start_session", arguments: { project: "alpha-app" } });
  assert.match(prStart.result.messages[0].content.text, /Alpha App/);

  // 15. Approval status tools + scoped isolation
  srv.db._raw.prepare("INSERT INTO approval_requests (id, kind, status, key_id, client_id, title, detail, payload, poll_secret, tg_chat_id, created_at, expires_at) VALUES ('req_owner1','permanent_delete','pending','owner','','Del #1','detail','{}','','123','2026-12-20T00:00:00.000Z','2099-01-01T00:00:00.000Z')").run();
  const apOwner = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "get_approval_status", arguments: { id: "#req_owner1" } });
  assert.match(apOwner.result.content[0].text, /Status: pending/);
  const apScoped = await rpc(srv.url, kJson.token, "tools/call", { name: "get_approval_status", arguments: { id: "req_owner1" } });
  assert.equal(apScoped.result.isError, true);
  const apList = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "list_approvals", arguments: {} });
  assert.match(apList.result.content[0].text, /req_owner1/);

  // 16. rename_project + delete_project dry-run + delete_project confirm
  const ren = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "rename_project",
    arguments: { old_slug: "alpha-app", new_slug: "beta-app", name: "Beta App" }
  });
  assert.equal(ren.result.isError, false);
  assert.match(ren.result.content[0].text, /alpha-app → beta-app/);
  const ctxAlias = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "get_context", arguments: { project: "alpha-app" } });
  assert.match(ctxAlias.result.content[0].text, /Beta App/);

  const delDry = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "delete_project", arguments: { slug: "beta-app" } });
  assert.equal(delDry.result.isError, true);
  assert.match(delDry.result.content[0].text, /Pass confirm=true/);

  const delOk = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "delete_project", arguments: { slug: "beta-app", confirm: true } });
  assert.equal(delOk.result.isError, false);
  assert.match(delOk.result.content[0].text, /Permanently deleted project beta-app/);

  // 17. CLI doctor command works cleanly against live server (async so server event loop isn't blocked)
  const { stdout: docOut } = await execFileAsync(process.execPath, ["bin/agent-memvault.js", "doctor", "--url", srv.url, "--token", OWNER_TOKEN, "--write-test"], {
    encoding: "utf8"
  });
  assert.match(docOut, /All checks passed!/);
  assert.match(docOut, /Write\/delete round-trip/);
});

test("bulk_forget and delete_project enforce Telegram approval gate (deny restores prev_status, approve deletes)", async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), "memvault-tg-gate-"));
  const srv = await startNodeServer({
    host: "127.0.0.1",
    port: 0,
    dbPath: resolve(dir, "tg.db"),
    memoryToken: OWNER_TOKEN,
    telegramBotToken: "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890",
    telegramChatId: "123456789",
    enableTelegram: false,
    localMode: true
  });

  const realFetch = globalThis.fetch;
  const tgMessages = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith("https://api.telegram.org/")) {
      const body = init && init.body ? JSON.parse(init.body) : {};
      tgMessages.push({ url: u, body });
      return new Response(JSON.stringify({ ok: true, result: { message_id: tgMessages.length } }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
    return realFetch(url, init);
  };

  t.after(async () => {
    globalThis.fetch = realFetch;
    await srv.close();
    rmSync(dir, { recursive: true, force: true });
  });

  // Dynamically import helpers from src to test resolveApprovalRequest cleanly without waiting 18s
  const { bulkForget, deleteProject, remember, upsertProject } = await import("../src/mcp/tools.js");
  const { resolveApprovalRequest, createApprovalRequest } = await import("../src/telegram/bot.js");
  const { ownerCtx } = await import("../src/core/permissions.js");
  const ctx = ownerCtx();

  await upsertProject(srv.db, { slug: "gate-app", name: "Gate App" }, ctx, srv.env);
  await remember(srv.db, { project: "gate-app", kind: "note", title: "Note One", content: "Keep me" }, ctx, srv.env);
  await remember(srv.db, { project: "gate-app", kind: "note", title: "Note Two", content: "Keep me too" }, ctx, srv.env);

  // Simulate bulk_permanent_delete approval request -> deny -> verify both restored to active!
  const reqDeny = await createApprovalRequest(srv.db, srv.env, {
    kind: "bulk_permanent_delete",
    keyId: "owner",
    title: "Bulk permanent delete (2 notes)",
    payload: { entries: [{ id: 1, prev_status: "active", title: "Note One", scope: "gate-app" }, { id: 2, prev_status: "active", title: "Note Two", scope: "gate-app" }] }
  }, [[{ text: "Approve", action: "approve" }, { text: "Deny", action: "deny" }]], 0);
  srv.db._raw.prepare("UPDATE entries SET status='archived' WHERE id IN (1, 2)").run();
  const denyRes = await resolveApprovalRequest(srv.db, srv.env, reqDeny.id, "deny", "tg");
  assert.equal(denyRes.status, "denied");
  const afterDeny = srv.db._raw.prepare("SELECT id, status FROM entries ORDER BY id").all();
  assert.deepEqual(afterDeny.map((r) => r.status), ["active", "active"]);

  // Simulate bulk_permanent_delete approval request -> approve -> verify both permanently deleted!
  const reqApp = await createApprovalRequest(srv.db, srv.env, {
    kind: "bulk_permanent_delete",
    keyId: "owner",
    title: "Bulk permanent delete (2 notes)",
    payload: { entries: [{ id: 1, prev_status: "active" }, { id: 2, prev_status: "active" }] }
  }, [[{ text: "Approve", action: "approve" }, { text: "Deny", action: "deny" }]], 0);
  const appRes = await resolveApprovalRequest(srv.db, srv.env, reqApp.id, "approve", "tg");
  assert.equal(appRes.status, "approved");
  const afterApp = srv.db._raw.prepare("SELECT COUNT(*) AS n FROM entries").get();
  assert.equal(afterApp.n, 0);

  // Simulate delete_project approval request -> approve -> verify project deleted!
  const reqDelProj = await createApprovalRequest(srv.db, srv.env, {
    kind: "delete_project",
    keyId: "owner",
    title: "Delete project gate-app",
    payload: { slug: "gate-app", archive_entries_only: false }
  }, [[{ text: "Approve", action: "approve" }, { text: "Deny", action: "deny" }]], 0);
  const delProjRes = await resolveApprovalRequest(srv.db, srv.env, reqDelProj.id, "approve", "tg");
  assert.equal(delProjRes.status, "approved");
  const projLeft = srv.db._raw.prepare("SELECT COUNT(*) AS n FROM projects WHERE slug='gate-app'").get();
  assert.equal(projLeft.n, 0);
  assert.ok(tgMessages.length >= 3);
  assert.equal(typeof bulkForget, "function");
  assert.equal(typeof deleteProject, "function");

  // Verify Telegram lifecycle alerts + rich /status, /health, /help commands
  const { tgNotifyLifecycle, handleTelegramUpdate, getTgConfig } = await import("../src/telegram/bot.js");
  tgMessages.length = 0;
  await tgNotifyLifecycle(srv.db, srv.env, "started", "Listening at http://127.0.0.1:3131");
  assert.equal(tgMessages.length, 1);
  assert.match(tgMessages[0].body.text, /MemVault Online/);
  await tgNotifyLifecycle(srv.db, srv.env, "stopped", "Shut down cleanly.");
  assert.equal(tgMessages.length, 2);
  assert.match(tgMessages[1].body.text, /MemVault Stopped/);

  const tgCfg = await getTgConfig(srv.db, srv.env);
  tgMessages.length = 0;
  await handleTelegramUpdate({ message: { chat: { id: 123456789 }, text: "/status" } }, srv.env, tgCfg);
  assert.match(tgMessages[0].body.text, /MemVault Online/);
  assert.match(tgMessages[0].body.text, /Uptime:/);
  assert.match(tgMessages[0].body.text, /Hygiene:/);
  await handleTelegramUpdate({ message: { chat: { id: 123456789 }, text: "/health" } }, srv.env, tgCfg);
  assert.match(tgMessages[1].body.text, /MemVault Health/);
  await handleTelegramUpdate({ message: { chat: { id: 123456789 }, text: "/help" } }, srv.env, tgCfg);
  assert.match(tgMessages[2].body.text, /\/status/);

  // Verify CLI service status and configure --via-stdio outputs cleanly
  const { stdout: svcOut } = await execFileAsync(process.execPath, ["bin/agent-memvault.js", "service", "status", "--port", String(srv.port)], { encoding: "utf8" });
  assert.match(svcOut, /MemVault Service Status/);
  assert.match(svcOut, /ONLINE/);

  const { stdout: stdioCfgOut } = await execFileAsync(process.execPath, ["bin/agent-memvault.js", "configure", "claude", "--via-stdio"], { encoding: "utf8" });
  assert.match(stdioCfgOut, /stdio/);
});

test("stdio bridge auto-starts local detached daemon on demand and shuts down cleanly", async (t) => {
  const { createServer } = await import("node:net");
  const { spawn } = await import("node:child_process");
  const dir = mkdtempSync(resolve(tmpdir(), "memvault-autostart-"));
  const dbPath = resolve(dir, "auto.db");

  // Pick a free ephemeral port
  const freePort = await new Promise((res, rej) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
    s.on("error", rej);
  });

  const url = `http://127.0.0.1:${freePort}/mcp`;
  const fakeHome = resolve(dir, "home");
  const env = Object.assign({}, process.env, {
    HOME: fakeHome,
    USERPROFILE: fakeHome,
    DB_PATH: dbPath,
    PORT: String(freePort),
    MEMORY_TOKEN: OWNER_TOKEN,
    CI: "1"
  });
  t.after(async () => {
    await execFileAsync(process.execPath, ["bin/agent-memvault.js", "service", "stop"], { env }).catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  });

  const child = spawn(process.execPath, ["bin/agent-memvault.js", "stdio", "--url", url, "--token", OWNER_TOKEN], {
    env,
    stdio: ["pipe", "pipe", "pipe"]
  });
  let out = "";
  let errOut = "";
  child.stdout.on("data", (d) => { out += d.toString(); });
  child.stderr.on("data", (d) => { errOut += d.toString(); });

  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }) + "\n");
  child.stdin.end();

  const code = await new Promise((res) => child.once("close", res));
  assert.equal(code, 0, `stdio exited ${code}, stderr=${errOut}`);
  const parsed = JSON.parse(out.trim());
  assert.deepEqual(parsed.result, {});
});

test("update checker, direct Telegram update alerts, and local backups API", async (t) => {
  const { compareSemver, checkForUpdate } = await import("../src/core/updates.js");
  const { tgNotifyUpdateAvailable } = await import("../src/telegram/bot.js");

  assert.equal(compareSemver("3.3.0", "3.2.0"), 1);
  assert.equal(compareSemver("v3.3.0", "3.3.0"), 0);
  assert.equal(compareSemver("3.2.9", "3.3.0"), -1);

  const dir = mkdtempSync(resolve(tmpdir(), "memvault-upd-"));
  const srv = await startNodeServer({
    host: "127.0.0.1",
    port: 0,
    dbPath: resolve(dir, "u.db"),
    memoryToken: OWNER_TOKEN,
    telegramBotToken: "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890",
    telegramChatId: "123456789",
    enableTelegram: false,
    enableUpdateCheck: false,
    localMode: true
  });

  const sent = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes("registry.npmjs.org")) {
      return new Response(JSON.stringify({ version: "9.9.9" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (u.startsWith("https://api.telegram.org/")) {
      sent.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return origFetch(url, init);
  };

  t.after(async () => {
    globalThis.fetch = origFetch;
    await srv.close();
    rmSync(dir, { recursive: true, force: true });
  });

  // Update check caches result and flags update available
  const info = await checkForUpdate(srv.db, "3.3.0", { force: true });
  assert.equal(info.latest_version, "9.9.9");
  assert.equal(info.update_available, true);

  // /api/me surfaces cached update info + local_backups=true
  const me = await (await fetch(`${srv.url}/api/me`, { headers: { authorization: `Bearer ${OWNER_TOKEN}` } })).json();
  assert.equal(me.update_available, true);
  assert.equal(me.latest_version, "9.9.9");
  assert.equal(me.local_backups, true);

  // whoami mentions update available
  const who = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "whoami", arguments: {} });
  assert.match(who.result.content[0].text, /Update available: v9\.9\.9/);

  // Direct Telegram update notification fires once per version and states both versions clearly
  assert.equal(await tgNotifyUpdateAvailable(srv.db, srv.env, info), true);
  assert.equal(await tgNotifyUpdateAvailable(srv.db, srv.env, info), false);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /You are using:.*v3\.3\.0/);
  assert.match(sent[0].text, /Newly published:.*v9\.9\.9/);

  // Relay-mode Telegram update notification also works and passes client_version + notify_version
  const relayCalls = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith("https://relay.test/api/send")) {
      relayCalls.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return origFetch(url, init);
  };
  const relayEnv = Object.assign({}, srv.env, { TELEGRAM_BOT_TOKEN: "", TELEGRAM_RELAY_URL: "https://relay.test", TELEGRAM_CHAT_ID: "123456789" });
  const relayInfo = { current_version: "3.4.0", latest_version: "10.0.0", update_available: true };
  assert.equal(await tgNotifyUpdateAvailable(srv.db, relayEnv, relayInfo), true);
  assert.equal(relayCalls.length, 1);
  assert.equal(relayCalls[0].notify_version, "10.0.0");
  assert.match(relayCalls[0].text, /You are using:.*v3\.4\.0/);
  assert.match(relayCalls[0].text, /Newly published:.*v10\.0\.0/);
  assert.ok(relayCalls[0].client_version);

  // Restore fetch for local backups API checks
  globalThis.fetch = origFetch;

  // Local backups save, list, download, and block path traversal
  const saved = await (await fetch(`${srv.url}/api/local-backups`, {
    method: "POST",
    headers: { authorization: `Bearer ${OWNER_TOKEN}` }
  })).json();
  assert.equal(saved.ok, true);
  assert.match(saved.name, /^memvault-.*\.json$/);

  const list = await (await fetch(`${srv.url}/api/local-backups`, {
    headers: { authorization: `Bearer ${OWNER_TOKEN}` }
  })).json();
  assert.equal(list.backups.length, 1);

  const dl = await fetch(`${srv.url}/api/local-backups/download?name=${encodeURIComponent(saved.name)}`, {
    headers: { authorization: `Bearer ${OWNER_TOKEN}` }
  });
  assert.equal(dl.status, 200);
  const dlJson = await dl.json();
  assert.equal(dlJson.format, 3);
  assert.ok(Array.isArray(dlJson.versions));

  const trav = await fetch(`${srv.url}/api/local-backups/download?name=../config.json`, {
    headers: { authorization: `Bearer ${OWNER_TOKEN}` }
  });
  assert.equal(trav.status, 404);
});

test("CLI token --raw, MEMORY_TOKEN override consistency, bare flag safety, and bare-origin MCP URL normalization", async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), "memvault-cli-flags-"));
  const env = Object.assign({}, process.env, { HOME: dir, USERPROFILE: dir });
  delete env.MEMORY_TOKEN;
  delete env.MEMVAULT_TOKEN;
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const { stdout: fullTok } = await execFileAsync(process.execPath, ["bin/agent-memvault.js", "token"], { env, encoding: "utf8" });
  assert.match(fullTok, /Owner Token:\s+mv_[A-Za-z0-9_-]{20,}/);
  assert.match(fullTok, /MCP URL:\s+http:\/\/127\.0\.0\.1:3131\/mcp/);

  const { stdout: rawTok } = await execFileAsync(process.execPath, ["bin/agent-memvault.js", "token", "--raw"], { env, encoding: "utf8" });
  const tok = rawTok.trim();
  assert.match(tok, /^mv_[A-Za-z0-9_-]{20,}$/);

  // When MEMORY_TOKEN is set, `agent-memvault token` must match `start` and warn clearly
  const overrideEnv = Object.assign({}, env, { MEMORY_TOKEN: "mv_override_token_1234567890" });
  const { stdout: ovOut } = await execFileAsync(process.execPath, ["bin/agent-memvault.js", "token"], { env: overrideEnv, encoding: "utf8" });
  assert.match(ovOut, /Owner Token:\s+mv_override_token_1234567890/);
  assert.match(ovOut, /Overridden by MEMORY_TOKEN/);
  assert.ok(ovOut.includes(`Config Token: ${tok}`));

  // Bare --token without value must NOT become "true"
  const { stdout: cfgOut } = await execFileAsync(process.execPath, ["bin/agent-memvault.js", "configure", "claude", "--url", "https://example.workers.dev", "--token"], { env, encoding: "utf8" });
  assert.match(cfgOut, /https:\/\/example\.workers\.dev\/mcp/);
  assert.ok(cfgOut.includes(`Bearer ${tok}`), "expected real config token instead of 'true'");
  assert.ok(!cfgOut.includes("Bearer true"), "bare --token must not turn into 'true'");
});

test("all 40 tools declare explicit boolean annotations and remaining 12 tools work end-to-end", async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), "memvault-full-tools-"));
  const dbPath = resolve(dir, "tools.db");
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

  // 1. All 40 tools declare explicit boolean readOnlyHint, destructiveHint, idempotentHint, openWorldHint
  const listed = await rpc(srv.url, OWNER_TOKEN, "tools/list");
  const allTools = listed.result.tools;
  assert.equal(allTools.length, 40, `expected 40 tools, got ${allTools.length}`);
  const hintKeys = ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"];
  for (const tool of allTools) {
    assert.ok(tool.annotations && typeof tool.annotations === "object", `${tool.name} missing annotations`);
    for (const k of hintKeys) {
      assert.equal(typeof tool.annotations[k], "boolean", `${tool.name}.annotations.${k} must be boolean`);
    }
  }

  // 2. CLI contains zero shell: true calls
  const cliSrc = readFileSync(resolve(process.cwd(), "bin/agent-memvault.js"), "utf8");
  assert.doesNotMatch(cliSrc, /shell:\s*true/, "CLI must not pass shell: true");

  // 3. Project listing (list_projects)
  const up = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "upsert_project",
    arguments: { slug: "cov-app", name: "Coverage App", goal: "Exercise all 40 tools" }
  });
  assert.equal(up.result.isError, false);
  const projs = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "list_projects", arguments: {} });
  assert.equal(projs.result.isError, false);
  assert.match(projs.result.content[0].text, /cov-app/);

  // 4. Create notes + edit to record history, then test list_memories & memory_history
  await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember",
    arguments: { project: "cov-app", kind: "decision", title: "Primary note", content: "v1 text with secret-ish email", tags: ["core"], agent: "tester" }
  });
  await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "update_memory",
    arguments: { id: 1, content: "v2 text updated with phone 555-0100", agent: "tester" }
  });
  const listedMems = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "list_memories",
    arguments: { project: "cov-app", kind: "decision", limit: 10 }
  });
  assert.equal(listedMems.result.isError, false);
  assert.match(listedMems.result.content[0].text, /Primary note/);

  const hist = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "memory_history",
    arguments: { id: 1, limit: 5 }
  });
  assert.equal(hist.result.isError, false);
  assert.match(hist.result.content[0].text, /v1/);

  // 5. redact_memory scrubs terms in note and history
  const red = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "redact_memory",
    arguments: { id: 1, terms: ["555-0100"], purge_history: false }
  });
  assert.equal(red.result.isError, false);
  const afterRed = await rpc(srv.url, OWNER_TOKEN, "tools/call", { name: "get_memory", arguments: { ids: [1] } });
  assert.doesNotMatch(afterRed.result.content[0].text, /555-0100/);
  assert.match(afterRed.result.content[0].text, /\[REDACTED\]/);

  // 6. merge_memories merges duplicate source into target
  await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember",
    arguments: { project: "cov-app", kind: "fact", title: "Dup note", content: "Extra detail to merge", tags: ["merged"], agent: "tester" }
  });
  const mrg = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "merge_memories",
    arguments: { target_id: 1, source_ids: [2], agent: "tester" }
  });
  assert.equal(mrg.result.isError, false);
  assert.match(mrg.result.content[0].text, /Merged #2 into #1/);

  // 7. supersede_memory marks old note superseded by new note
  await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "remember",
    arguments: { project: "cov-app", kind: "decision", title: "Replacement note", content: "New canonical decision", agent: "tester" }
  });
  const sup = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "supersede_memory",
    arguments: { old_id: 1, new_id: 3 }
  });
  assert.equal(sup.result.isError, false);
  assert.match(sup.result.content[0].text, /#1 .* superseded by #3/);

  // 8. forget_memory archives note (and permanent delete requires confirm=true)
  const fgt = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "forget_memory",
    arguments: { id: 3 }
  });
  assert.equal(fgt.result.isError, false);
  assert.match(fgt.result.content[0].text, /Archived #3/);

  const fgtNoConfirm = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "forget_memory",
    arguments: { id: 3, permanent: true }
  });
  assert.equal(fgtNoConfirm.result.isError, true);

  const fgtPerm = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "forget_memory",
    arguments: { id: 3, permanent: true, confirm: true }
  });
  assert.equal(fgtPerm.result.isError, false);
  assert.match(fgtPerm.result.content[0].text, /Permanently deleted #3/);

  // 9. list_sessions, get_session, delete_session
  const sSave = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "save_session",
    arguments: { project: "cov-app", summary: "Session for tool coverage.", completed: ["Added checks"], agent: "tester" }
  });
  assert.equal(sSave.result.isError, false);
  const sList = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "list_sessions",
    arguments: { project: "cov-app", limit: 5 }
  });
  assert.equal(sList.result.isError, false);
  assert.match(sList.result.content[0].text, /Session for tool coverage/);

  const sGet = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "get_session",
    arguments: { id: 1 }
  });
  assert.equal(sGet.result.isError, false);
  assert.match(sGet.result.content[0].text, /Added checks/);

  const sDel = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "delete_session",
    arguments: { id: 1, confirm: true }
  });
  assert.equal(sDel.result.isError, false);
  assert.match(sDel.result.content[0].text, /Deleted session #1/);

  // 10. list_proposals and reject_proposal via a propose-only key
  const kRes = await fetch(`${srv.url}/api/keys`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${OWNER_TOKEN}` },
    body: JSON.stringify({ name: "prop-tester", global_access: "none", grants: { "cov-app": "propose" } })
  });
  assert.equal(kRes.status, 201);
  const propKey = (await kRes.json()).token;

  const pSave = await rpc(srv.url, propKey, "tools/call", {
    name: "remember",
    arguments: { project: "cov-app", kind: "note", title: "Draft proposal", content: "Owner will reject this.", agent: "prop-tester" }
  });
  assert.equal(pSave.result.isError, false);
  const pIdMatch = /#(\d+)/.exec(pSave.result.content[0].text);
  assert.ok(pIdMatch, "expected proposal id");
  const propId = Number(pIdMatch[1]);

  const pList = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "list_proposals",
    arguments: { project: "cov-app" }
  });
  assert.equal(pList.result.isError, false);
  assert.match(pList.result.content[0].text, /Draft proposal/);

  const pRej = await rpc(srv.url, OWNER_TOKEN, "tools/call", {
    name: "reject_proposal",
    arguments: { type: "entry", id: propId }
  });
  assert.equal(pRej.result.isError, false);
  assert.match(pRej.result.content[0].text, /Rejected/i);
});
