import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { handleRelayRequest } from "../telegram-relay/src/index.js";

function kvMock() {
  const map = new Map();
  return {
    async put(k, v) { map.set(k, v); },
    async get(k) { return map.has(k) ? map.get(k) : null; },
    async delete(k) { map.delete(k); },
    async list({ prefix = "" } = {}) {
      const keys = [];
      for (const name of map.keys()) {
        if (name.startsWith(prefix)) keys.push({ name });
      }
      return { keys, list_complete: true };
    }
  };
}

test("shared Telegram relay validates webhook secret, enforces chat ID ownership, and deletes polled decisions", async (t) => {
  const sentCalls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = init && init.body ? JSON.parse(init.body) : {};
    sentCalls.push({ url: String(url), body });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 99 } }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  t.after(() => { globalThis.fetch = origFetch; });

  const token = "123456789:TEST_RELAY_TOKEN_1234567890";
  const env = { TELEGRAM_BOT_TOKEN: token, RELAY_KV: kvMock(), BOT_USERNAME: "TestMemVaultBot" };
  const secret = createHash("sha256").update("memvault-relay-webhook:" + token).digest("hex").slice(0, 32);

  // Health
  const h = await handleRelayRequest(new Request("https://relay.test/health"), env);
  assert.equal(h.status, 200);
  const hj = await h.json();
  assert.equal(hj.ok, true);
  assert.equal(hj.kv, true);

  // Invalid webhook secret rejected
  const badWh = await handleRelayRequest(new Request("https://relay.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": "wrong" },
    body: JSON.stringify({})
  }), env);
  assert.equal(badWh.status, 403);

  // Send approval card
  const sendRes = await handleRelayRequest(new Request("https://relay.test/api/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: "111222333",
      text: "Pending memory #7",
      parse_mode: "HTML",
      poll_id: "rp_1234567890ab",
      poll_secret: "rs_secret_1234567890abcdef",
      reply_markup: {
        inline_keyboard: [[
          { text: "Approve", callback_data: "ap:entry:7" },
          { text: "Reject", callback_data: "rj:entry:7" }
        ]]
      }
    })
  }), env);
  assert.equal(sendRes.status, 200);
  assert.equal(sentCalls[0].body.reply_markup.inline_keyboard[0][0].callback_data, "r:rp_1234567890ab:0");

  // Wrong poll secret rejected
  const badPoll = await handleRelayRequest(
    new Request("https://relay.test/api/poll?id=rp_1234567890ab&s=wrong"),
    env
  );
  assert.equal(badPoll.status, 403);

  // Pending before tap
  const p1 = await (await handleRelayRequest(
    new Request("https://relay.test/api/poll?id=rp_1234567890ab&s=rs_secret_1234567890abcdef"),
    env
  )).json();
  assert.equal(p1.status, "pending");

  // Tap from WRONG chat_id must NOT resolve decision
  await handleRelayRequest(new Request("https://relay.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({
      callback_query: {
        id: "cq1",
        from: { id: 999888777 },
        message: { chat: { id: 999888777 }, message_id: 99, text: "Pending memory #7" },
        data: "r:rp_1234567890ab:0"
      }
    })
  }), env);
  const stillPending = await (await handleRelayRequest(
    new Request("https://relay.test/api/poll?id=rp_1234567890ab&s=rs_secret_1234567890abcdef"),
    env
  )).json();
  assert.equal(stillPending.status, "pending");

  // Tap from AUTHORIZED chat_id records decision
  await handleRelayRequest(new Request("https://relay.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({
      callback_query: {
        id: "cq2",
        from: { id: 111222333 },
        message: { chat: { id: 111222333 }, message_id: 99, text: "Pending memory #7" },
        data: "r:rp_1234567890ab:0"
      }
    })
  }), env);

  // Poll returns original callback_data ONCE, then deletes it
  const decided = await (await handleRelayRequest(
    new Request("https://relay.test/api/poll?id=rp_1234567890ab&s=rs_secret_1234567890abcdef"),
    env
  )).json();
  assert.equal(decided.status, "decided");
  assert.equal(decided.callback_data, "ap:entry:7");

  const gone = await handleRelayRequest(
    new Request("https://relay.test/api/poll?id=rp_1234567890ab&s=rs_secret_1234567890abcdef"),
    env
  );
  assert.equal(gone.status, 404);
});

test("shared Telegram relay tracks subscribers, handles /version /mute /unmute, broadcasts releases, and prunes blocked chats", async (t) => {
  const sentMessages = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes("registry.npmjs.org")) {
      return new Response(JSON.stringify({ version: "3.3.0" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    const body = init && init.body ? JSON.parse(init.body) : {};
    if (body.chat_id === "444555666") {
      return new Response(JSON.stringify({ ok: false, description: "Forbidden: bot was blocked by the user" }), {
        status: 403,
        headers: { "content-type": "application/json" }
      });
    }
    sentMessages.push(body);
    return new Response(JSON.stringify({ ok: true, result: { message_id: sentMessages.length } }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  t.after(() => { globalThis.fetch = origFetch; });

  const token = "123456789:TEST_RELAY_TOKEN_1234567890";
  const adminSecret = "test_admin_secret_123";
  const env = { TELEGRAM_BOT_TOKEN: token, ADMIN_SECRET: adminSecret, RELAY_KV: kvMock(), BOT_USERNAME: "TestMemVaultBot" };
  const secret = createHash("sha256").update("memvault-relay-webhook:" + token).digest("hex").slice(0, 32);

  // Register 3 chats via /id and /api/send
  await handleRelayRequest(new Request("https://relay.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({ message: { chat: { id: 111111 }, text: "/id" } })
  }), env);
  await handleRelayRequest(new Request("https://relay.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({ message: { chat: { id: 222222 }, text: "/id" } })
  }), env);
  await handleRelayRequest(new Request("https://relay.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({ message: { chat: { id: 444555666 }, text: "/id" } })
  }), env);

  // Chat 222222 mutes alerts
  await handleRelayRequest(new Request("https://relay.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({ message: { chat: { id: 222222 }, text: "/mute" } })
  }), env);

  // /version replies with latest npm version
  sentMessages.length = 0;
  await handleRelayRequest(new Request("https://relay.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({ message: { chat: { id: 111111 }, text: "/version" } })
  }), env);
  assert.match(sentMessages[0].text, /v3\.3\.0/);

  // Unauthorized /api/notify-release rejected
  const unauth = await handleRelayRequest(new Request("https://relay.test/api/notify-release", { method: "POST" }), env);
  assert.equal(unauth.status, 403);

  // Authorized broadcast sends to 111111, skips muted 222222, prunes blocked 444555666
  sentMessages.length = 0;
  const brRes = await handleRelayRequest(new Request("https://relay.test/api/notify-release", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${adminSecret}` },
    body: JSON.stringify({ notes: "Auto-start daemon + 40 MCP tools!" })
  }), env);
  assert.equal(brRes.status, 200);
  const brJson = await brRes.json();
  assert.equal(brJson.version, "3.3.0");
  assert.equal(brJson.sent, 1);
  assert.equal(brJson.skipped_muted, 1);
  assert.equal(brJson.pruned, 1);
  assert.equal(sentMessages[0].chat_id, "111111");
  assert.match(sentMessages[0].text, /MemVault Update Available/);
  assert.match(sentMessages[0].text, /Newly published:.*v3\.3\.0/);

  // Test personalized version message + skip already up-to-date + skip already notified via notify_version
  await handleRelayRequest(new Request("https://relay.test/api/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: "555666777", text: "hi", client_version: "3.2.0" })
  }), env);
  await handleRelayRequest(new Request("https://relay.test/api/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: "666777888", text: "hi", client_version: "3.3.0" })
  }), env);
  await handleRelayRequest(new Request("https://relay.test/api/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: "777888999", text: "update", client_version: "3.2.0", notify_version: "3.4.0" })
  }), env);
  sentMessages.length = 0;
  const br3 = await (await handleRelayRequest(new Request("https://relay.test/api/notify-release", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${adminSecret}` },
    body: JSON.stringify({ version: "3.4.0" })
  }), env)).json();
  assert.equal(br3.skipped_up_to_date, 0);
  assert.equal(br3.skipped_already_notified, 1);
  const personalized = sentMessages.find((m) => m.chat_id === "555666777");
  assert.ok(personalized, "expected message for 555666777");
  assert.match(personalized.text, /You are using:.*v3\.2\.0/);
  assert.match(personalized.text, /Newly published:.*v3\.4\.0/);
  const olderOnly = await (await handleRelayRequest(new Request("https://relay.test/api/notify-release", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${adminSecret}` },
    body: JSON.stringify({ version: "3.3.0" })
  }), env)).json();
  assert.equal(olderOnly.skipped, true);

  // Second broadcast without force skips (already broadcast)
  const br2 = await (await handleRelayRequest(new Request("https://relay.test/api/notify-release", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${adminSecret}` },
    body: JSON.stringify({})
  }), env)).json();
  assert.equal(br2.skipped, true);

  // Subscribers count reflects pruned dead chat + 3 added chats
  const subStats = await (await handleRelayRequest(new Request("https://relay.test/api/subscribers", {
    headers: { authorization: `Bearer ${adminSecret}` }
  }), env)).json();
  assert.equal(subStats.total, 5);
  assert.equal(subStats.active, 4);
  assert.equal(subStats.muted, 1);
});
