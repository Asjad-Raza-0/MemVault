// Localhost-friendly Telegram poller:
// 1. Direct mode (BYO bot token): uses Telegram getUpdates long polling (NO webhook/domain needed!)
// 2. Relay mode (shared bot relay): polls ephemeral button decisions from the relay every ~2s.
import { getTgConfig, handleTelegramUpdate, pollAllRelayDecisions, sleep } from "./bot.js";

export function startTelegramLoop(env) {
  let stopped = false;
  let offset = 0;

  async function run() {
    while (!stopped) {
      try {
        const cfg = await getTgConfig(env.DB, env);
        if (cfg.mode === "direct" && cfg.token && cfg.settings.tg_enabled !== "0") {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 35000);
          try {
            const resp = await fetch(
              `https://api.telegram.org/bot${cfg.token}/getUpdates?offset=${offset}&timeout=25&allowed_updates=${encodeURIComponent(JSON.stringify(["message", "callback_query"]))}`,
              { signal: ctrl.signal }
            );
            clearTimeout(timer);
            if (resp.ok) {
              const data = await resp.json();
              if (data && data.ok && Array.isArray(data.result)) {
                for (const u of data.result) {
                  offset = Math.max(offset, (u.update_id || 0) + 1);
                  await handleTelegramUpdate(u, env, cfg);
                }
              }
            } else {
              await sleep(4000);
            }
          } catch {
            clearTimeout(timer);
            await sleep(2500);
          }
        } else if (cfg.mode === "relay" && cfg.enabled) {
          await pollAllRelayDecisions(env.DB, env);
          await sleep(2000);
        } else {
          await sleep(3000);
        }
      } catch {
        await sleep(4000);
      }
    }
  }

  run();
  return () => {
    stopped = true;
  };
}
