import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { startNodeServer } from "../dist/node.js";

const OWNER_TOKEN = "mv_test_oauth_owner_1234567890";

test("OAuth 2.1 DCR validation and discovery metadata", async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), "memvault-oauth-"));
  const srv = await startNodeServer({
    host: "127.0.0.1",
    port: 0,
    dbPath: resolve(dir, "oauth.db"),
    memoryToken: OWNER_TOKEN,
    enableTelegram: false,
    localMode: true
  });

  t.after(async () => {
    await srv.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const meta = await (await fetch(`${srv.url}/.well-known/oauth-authorization-server`)).json();
  assert.equal(meta.issuer, srv.url);
  assert.equal(meta.authorization_endpoint, `${srv.url}/oauth/authorize`);
  assert.equal(meta.token_endpoint, `${srv.url}/oauth/token`);
  assert.equal(meta.registration_endpoint, `${srv.url}/oauth/register`);

  // Reject private IP redirect URI
  const bad = await fetch(`${srv.url}/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: "Evil",
      redirect_uris: ["https://169.254.169.254/latest/meta-data"]
    })
  });
  assert.equal(bad.status, 400);

  // Accept valid loopback redirect URI
  const ok = await fetch(`${srv.url}/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: "Test Client",
      redirect_uris: ["http://127.0.0.1:4000/callback"]
    })
  });
  assert.equal(ok.status, 201);
  const client = await ok.json();
  assert.match(client.client_id, /^cl_/);
});
