export interface ClientConfig {
  id: string;
  label: string;
  shortLabel?: string;
  descParts: Array<string | { code: string }>;
  transport: string;
  getCode: (url: string, local: boolean) => string;
}

export function normalizeUrl(raw: string): string {
  const cleaned = String(raw || 'http://127.0.0.1:3131/mcp').trim().replace(/\/+$/, '');
  if (!cleaned) return 'http://127.0.0.1:3131/mcp';
  try {
    const u = new URL(cleaned);
    if (!u.pathname || u.pathname === '/') {
      u.pathname = '/mcp';
      return u.toString().replace(/\/+$/, '');
    }
    return cleaned;
  } catch {
    return cleaned;
  }
}

export function isLocalUrl(u: string): boolean {
  try {
    const h = new URL(u).hostname.toLowerCase();
    return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]';
  } catch {
    return false;
  }
}

export const CLIENTS: ClientConfig[] = [
  {
    id: 'auto',
    label: 'Auto (All)',
    transport: 'Auto-detect CLI & IDE configs',
    descParts: ['Auto-detects and connects every installed CLI and IDE on your machine — zero manual file edits.'],
    getCode: (u, local) => `agent-memvault connect all${local ? '' : ` --url ${u} --token YOUR_TOKEN`}`,
  },
  {
    id: 'claude',
    label: 'Claude Code',
    transport: 'HTTP /mcp + Bearer',
    descParts: ['One-line Claude Code setup. Or run ', { code: 'agent-memvault connect claude' }, ' to auto-fill your local token.'],
    getCode: (u) => `claude mcp add --transport http memvault ${u} --header "Authorization: Bearer YOUR_TOKEN"`,
  },
  {
    id: 'agy',
    label: 'Antigravity',
    transport: 'HTTP /mcp + Bearer',
    descParts: ['Flags must come before ', { code: 'memvault' }, '. Or run ', { code: 'agent-memvault connect agy' }, '.'],
    getCode: (u) => `agy mcp add --type http --header "Authorization: Bearer YOUR_TOKEN" memvault ${u}`,
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    transport: 'HTTP /mcp + Bearer',
    descParts: ['One-line OpenCode setup. Or run ', { code: 'agent-memvault connect opencode' }, ' to safely merge opencode.json.'],
    getCode: (u) => `opencode mcp add memvault --url ${u} --header "Authorization: Bearer YOUR_TOKEN"`,
  },
  {
    id: 'codex',
    label: 'Codex',
    transport: 'TOML / HTTP + Bearer',
    descParts: ['Writes ', { code: '~/.codex/config.toml' }, ' directly (no env var needed). Native CLI uses ', { code: 'MEMVAULT_TOKEN' }, '.'],
    getCode: (u, local) =>
      `agent-memvault connect codex${local ? '' : ` --url ${u} --token YOUR_TOKEN`}\n\n# Or native CLI (export MEMVAULT_TOKEN first):\ncodex mcp add memvault --url ${u} --bearer-token-env-var MEMVAULT_TOKEN`,
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    transport: 'HTTP /mcp + Bearer',
    descParts: ['One-line Gemini CLI setup. Or run ', { code: 'agent-memvault connect gemini' }, ' to auto-fill your local token.'],
    getCode: (u) => `gemini mcp add --transport http memvault ${u} --header "Authorization: Bearer YOUR_TOKEN"`,
  },
  {
    id: 'vscode',
    label: 'VS Code',
    transport: 'HTTP /mcp (Copilot)',
    descParts: [
      'VS Code (GitHub Copilot). On Windows CMD, wrap JSON in double quotes and escape inner quotes, or run ',
      { code: 'agent-memvault connect vscode' },
      '.',
    ],
    getCode: (u) =>
      `code --add-mcp '{"name":"memvault","type":"http","url":"${u}","headers":{"Authorization":"Bearer YOUR_TOKEN"}}'`,
  },
  {
    id: 'cursor',
    label: 'Cursor',
    transport: 'mcp.json / deeplink',
    descParts: [
      'Safely updates ',
      { code: '~/.cursor/mcp.json' },
      '. Run ',
      { code: 'agent-memvault configure cursor' },
      ' for a cursor:// deeplink.',
    ],
    getCode: (u, local) => `agent-memvault connect cursor${local ? '' : ` --url ${u} --token YOUR_TOKEN`}`,
  },
  {
    id: 'windsurf',
    label: 'Windsurf',
    transport: 'mcp_config.json',
    descParts: [
      'Safely merges into ',
      { code: '~/.codeium/windsurf/mcp_config.json' },
      ' without overwriting existing servers.',
    ],
    getCode: (u, local) => `agent-memvault connect windsurf${local ? '' : ` --url ${u} --token YOUR_TOKEN`}`,
  },
  {
    id: 'desktop',
    label: 'Claude Desktop',
    transport: 'Local stdio bridge',
    descParts: ['Adds the local stdio bridge to Claude Desktop on Windows, macOS, and Linux automatically.'],
    getCode: (u, local) => `agent-memvault connect claude-desktop${local ? '' : ` --url ${u} --token YOUR_TOKEN`}`,
  },
  {
    id: 'cloud',
    label: 'Web apps',
    transport: 'OAuth 2.1 + PKCE',
    descParts: [
      'Cloud web apps require HTTPS — deploy to your own free Cloudflare Worker, then connect with OAuth 2.1 (no token pasting).',
    ],
    getCode: (u, local) =>
      `Server URL: ${local ? 'https://agent-memvault.<your-subdomain>.workers.dev/mcp' : u}\nAuth: OAuth 2.1 (PKCE + Dynamic Client Registration)\nScope: memory`,
  },
];
