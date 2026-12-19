import { build } from "esbuild";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
mkdirSync(resolve(root, "dist"), { recursive: true });

const targets = [
  {
    name: "worker",
    entry: "src/entries/worker.js",
    outfile: "dist/worker.js",
    platform: "neutral",
    target: "es2022",
    format: "esm",
    external: []
  },
  {
    name: "node",
    entry: "src/entries/node.js",
    outfile: "dist/node.js",
    platform: "node",
    target: "node22",
    format: "esm",
    external: ["node:*"]
  },
  {
    name: "relay",
    entry: "telegram-relay/src/index.js",
    outfile: "dist/relay.js",
    platform: "neutral",
    target: "es2022",
    format: "esm",
    external: []
  }
];

let built = 0;
for (const t of targets) {
  const entryPath = resolve(root, t.entry);
  if (!existsSync(entryPath)) continue;
  await build({
    entryPoints: [entryPath],
    outfile: resolve(root, t.outfile),
    bundle: true,
    format: t.format,
    platform: t.platform,
    target: t.target,
    external: t.external,
    legalComments: "none",
    logLevel: "warning"
  });
  console.log(`Built ${t.outfile}`);
  built++;
}

if (!built) {
  console.log("No entrypoints found yet (src/entries/* will be added in Phases 2-3).");
}
