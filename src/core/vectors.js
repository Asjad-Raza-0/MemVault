// Optional semantic embeddings via Workers AI + Vectorize.
import { EMBED_MODEL } from "../config.js";
import { nowIso } from "../utils.js";

// ---------- semantic vectors (Workers AI + Vectorize) ----------
async function embedText(env, text) {
  if (!env || !env.AI) return null;
  try {
    const res = await env.AI.run(EMBED_MODEL, { text: [String(text || "").slice(0, 2000)] });
    const vec = res && res.data && res.data[0];
    return Array.isArray(vec) && vec.length ? vec : null;
  } catch (e) { console.error("embedText error", String(e)); return null; }
}
function runBg(exec, promise) {
  if (exec && exec.waitUntil) exec.waitUntil(promise.catch(function (e) { console.error("bg error", String(e)); }));
  return promise;
}
async function syncEntryVector(env, e) {
  if (!env || !env.VEC || !e || !e.id) return;
  const id = String(e.id);
  if (e.status !== "active" || e.review !== "approved" || e.visibility !== "normal" || (e.expires_at && e.expires_at <= nowIso())) {
    try { await env.VEC.deleteByIds([id]); } catch (err) { console.error("vec delete", String(err)); }
    return;
  }
  const blob = "[" + e.scope + " · " + e.kind + "] " + e.title + (e.tags ? " (" + e.tags + ")" : "") + "\n" + e.content;
  const values = await embedText(env, blob);
  if (!values) return;
  try {
    await env.VEC.upsert([{ id: id, values: values, metadata: { scope: e.scope, kind: e.kind } }]);
  } catch (err) { console.error("vec upsert", String(err)); }
}
async function deleteEntryVectors(env, ids) {
  if (!env || !env.VEC || !ids || !ids.length) return;
  try { await env.VEC.deleteByIds(ids.map(String)); } catch (err) { console.error("vec bulk delete", String(err)); }
}
async function vectorSearchIds(env, query, limit) {
  if (!env || !env.AI || !env.VEC) return [];
  const vec = await embedText(env, query);
  if (!vec) return [];
  try {
    const res = await env.VEC.query(vec, { topK: Math.min(Math.max(limit || 15, 5), 30) });
    return (res && res.matches ? res.matches : []).filter(function (m) { return (m.score || 0) >= 0.35; }).map(function (m) { return { id: parseInt(m.id, 10), score: m.score || 0 }; }).filter(function (m) { return m.id > 0; });
  } catch (err) { console.error("vec query", String(err)); return []; }
}


export { embedText, runBg, syncEntryVector, deleteEntryVectors, vectorSearchIds };
