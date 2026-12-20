(() => {
  'use strict';

  const html = document.documentElement;
  const sunSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const moonSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg>';

  function syncThemeButton() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const isDark = html.getAttribute('data-theme') === 'dark';
    btn.innerHTML = isDark ? sunSvg : moonSvg;
    btn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    btn.title = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  }

  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    syncThemeButton();
    toggle.addEventListener('click', () => {
      const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      try { localStorage.setItem('mv_site_theme', next); } catch {}
      syncThemeButton();
    });
  }

  // Mobile navigation drawer
  const menuBtn = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  if (menuBtn && drawer) {
    const setOpen = (open) => {
      drawer.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    menuBtn.addEventListener('click', () => setOpen(!drawer.classList.contains('open')));
    drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('open')) {
        setOpen(false);
        menuBtn.focus();
      }
    });
  }

  // Copy with textarea fallback (works on HTTP/older browsers too)
  async function copyText(text, btn) {
    const old = btn.dataset.label || btn.textContent;
    btn.dataset.label = old;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {}
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {}
    }
    btn.textContent = ok ? 'Copied' : 'Copy failed';
    clearTimeout(btn._mvTimer);
    btn._mvTimer = setTimeout(() => { btn.textContent = old; }, 1700);
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.getAttribute('data-copy'), btn));
  });

  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-copy-target'));
      if (target) copyText(target.textContent, btn);
    });
  });

  // Keyboard arrow navigation for all tablists
  function wireTabKeys(buttons, activate) {
    buttons.forEach((btn, idx) => {
      btn.addEventListener('keydown', (e) => {
        let next = -1;
        if (e.key === 'ArrowRight') next = (idx + 1) % buttons.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + buttons.length) % buttons.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = buttons.length - 1;
        if (next >= 0) {
          e.preventDefault();
          buttons[next].focus();
          activate(buttons[next]);
        }
      });
    });
  }

  // Interactive MCP Client Setup Workbench
  const urlInput = document.getElementById('mcp-url-input');
  const codeEl = document.getElementById('client-code');
  const descEl = document.getElementById('client-desc');
  const copyBtn = document.getElementById('client-copy');
  const clientBtns = Array.from(document.querySelectorAll('[data-client]'));

  function normalizeUrl(raw) {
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

  function isLocal(u) {
    try {
      const h = new URL(u).hostname.toLowerCase();
      return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]';
    } catch {
      return false;
    }
  }

  function setRichDesc(el, parts) {
    el.textContent = '';
    parts.forEach((p) => {
      if (typeof p === 'string') el.appendChild(document.createTextNode(p));
      else {
        const c = document.createElement('code');
        c.textContent = p.code;
        el.appendChild(c);
      }
    });
  }

  function getClientSnippet(key) {
    const u = normalizeUrl(urlInput ? urlInput.value : '');
    const remoteFlags = isLocal(u) ? '' : ` --url ${u} --token YOUR_TOKEN`;
    const map = {
      auto: {
        desc: ['Auto-detects and connects every installed CLI and IDE on your machine — zero manual file edits.'],
        code: `agent-memvault connect all${remoteFlags}`
      },
      claude: {
        desc: ['One-line Claude Code setup. Or run ', { code: 'agent-memvault connect claude' }, ' to auto-fill your local token.'],
        code: `claude mcp add --transport http memvault ${u} --header "Authorization: Bearer YOUR_TOKEN"`
      },
      agy: {
        desc: ['Flags must come before ', { code: 'memvault' }, '. Or run ', { code: 'agent-memvault connect agy' }, '.'],
        code: `agy mcp add --type http --header "Authorization: Bearer YOUR_TOKEN" memvault ${u}`
      },
      opencode: {
        desc: ['One-line OpenCode setup. Or run ', { code: 'agent-memvault connect opencode' }, ' to safely merge opencode.json.'],
        code: `opencode mcp add memvault --url ${u} --header "Authorization: Bearer YOUR_TOKEN"`
      },
      codex: {
        desc: ['Writes ', { code: '~/.codex/config.toml' }, ' directly (no env var needed). Native CLI uses ', { code: 'MEMVAULT_TOKEN' }, '.'],
        code: `agent-memvault connect codex${remoteFlags}\n\n# Or native CLI (export MEMVAULT_TOKEN first):\ncodex mcp add memvault --url ${u} --bearer-token-env-var MEMVAULT_TOKEN`
      },
      gemini: {
        desc: ['One-line Gemini CLI setup. Or run ', { code: 'agent-memvault connect gemini' }, ' to auto-fill your local token.'],
        code: `gemini mcp add --transport http memvault ${u} --header "Authorization: Bearer YOUR_TOKEN"`
      },
      vscode: {
        desc: ['VS Code (GitHub Copilot). On Windows CMD, wrap JSON in double quotes and escape inner quotes, or run ', { code: 'agent-memvault connect vscode' }, '.'],
        code: `code --add-mcp '{"name":"memvault","type":"http","url":"${u}","headers":{"Authorization":"Bearer YOUR_TOKEN"}}'`
      },
      cursor: {
        desc: ['Safely updates ', { code: '~/.cursor/mcp.json' }, '. Run ', { code: 'agent-memvault configure cursor' }, ' for a cursor:// deeplink.'],
        code: `agent-memvault connect cursor${remoteFlags}`
      },
      windsurf: {
        desc: ['Safely merges into ', { code: '~/.codeium/windsurf/mcp_config.json' }, ' without overwriting existing servers.'],
        code: `agent-memvault connect windsurf${remoteFlags}`
      },
      desktop: {
        desc: ['Adds the local stdio bridge to Claude Desktop on Windows, macOS, and Linux automatically.'],
        code: `agent-memvault connect claude-desktop${remoteFlags}`
      },
      cloud: {
        desc: ['Cloud web apps require HTTPS — deploy to your own free Cloudflare Worker, then connect with OAuth 2.1 (no token pasting).'],
        code: `Server URL: ${isLocal(u) ? 'https://agent-memvault.<your-subdomain>.workers.dev/mcp' : u}\nAuth: OAuth 2.1 (PKCE + Dynamic Client Registration)\nScope: memory`
      }
    };
    return map[key] || map.auto;
  }

  if (clientBtns.length && codeEl && descEl) {
    let activeClient = 'auto';
    const renderClient = (key) => {
      activeClient = key;
      const item = getClientSnippet(key);
      codeEl.textContent = item.code;
      setRichDesc(descEl, item.desc);
      clientBtns.forEach((b) => {
        b.setAttribute('aria-selected', b.getAttribute('data-client') === key ? 'true' : 'false');
      });
    };
    if (urlInput) urlInput.addEventListener('input', () => renderClient(activeClient));
    clientBtns.forEach((b) => b.addEventListener('click', () => renderClient(b.getAttribute('data-client'))));
    wireTabKeys(clientBtns, (b) => renderClient(b.getAttribute('data-client')));
    if (copyBtn) copyBtn.addEventListener('click', () => copyText(getClientSnippet(activeClient).code, copyBtn));
    renderClient('auto');
  }

  // Interactive Coding-Agent Setup Prompts Workbench
  const promptBtns = Array.from(document.querySelectorAll('[data-prompt-tab]'));
  const promptCode = document.getElementById('prompt-code');
  const promptDesc = document.getElementById('prompt-desc');
  const promptCopy = document.getElementById('prompt-copy');

  const PROMPTS = {
    local: {
      desc: 'Paste into Claude Code, Antigravity, Codex, OpenCode, Cursor, or Gemini CLI for hands-free local setup.',
      text: `Set up MemVault (agent-memvault) on my machine and connect this coding tool to it.

Steps:
1. Check that Node.js >= 22.5.0 is installed (\`node -v\`).
2. Install globally if missing: \`npm install -g agent-memvault\`
3. Start it persistently so it stays running after closing the terminal:
   - Run \`agent-memvault service install\` (auto-start on login), OR \`agent-memvault start -d\`.
4. Run \`agent-memvault doctor\` to verify health, DB, and MCP tools.
5. Read the local Owner Token safely with \`agent-memvault token --raw\` (do NOT print or commit it anywhere, and do NOT save it in memory).
6. Connect this tool (and any other detected tools if helpful) with \`agent-memvault connect all\`, or configure this tool specifically using URL \`http://127.0.0.1:3131/mcp\` and header \`Authorization: Bearer <TOKEN>\`.
7. Restart/reload MCP if needed, then verify by calling \`whoami\` and \`get_context\` for this repo.
8. Summarize what you connected and remind me where to mint scoped \`amk_\` keys (\`http://127.0.0.1:3131/app\` -> Access -> New key).`
    },
    remote: {
      desc: 'Use when your MemVault server is already running on Cloudflare Workers or Docker over HTTPS.',
      text: `Connect this coding tool to my existing MemVault MCP server.

Server URL: https://YOUR-WORKER.workers.dev/mcp
Server name: memvault
Token: Ask me to provide my scoped \`amk_\` key (from /app -> Access -> New key) or my MEMORY_TOKEN.

Steps:
1. Confirm the server URL ends with \`/mcp\` and reaches \`/health\` over HTTPS.
2. Ask me for the token if I have not supplied it yet. Never invent a token.
3. Configure this tool with HTTP transport and header \`Authorization: Bearer <TOKEN>\` (or run \`agent-memvault connect <client> --url <URL> --token <TOKEN>\`).
4. Do NOT echo, log, commit, or store the token in memory notes or repository files.
5. Verify by calling \`whoami\` and \`get_context\` for this repository. Report any permission limits shown by \`whoami\`.`
    },
    rules: {
      desc: 'Drop into AGENTS.md, CLAUDE.md, or .cursor/rules/memvault.md so every agent uses MemVault cleanly.',
      text: `This project uses the \`memvault\` MCP server for persistent memory shared across AI agents.

## Session Lifecycle
1. Start: Call \`get_context(project="<repo-slug>")\` before major planning or edits.
   - If the slug is unknown, call \`get_context()\` with no arguments and ask me.
   - Call \`get_memory(ids)\` only for notes relevant to the current task.
2. During work: Call \`remember\` (or \`remember_batch\`, always passing \`agent="<your-name>"\`) only for durable facts: decisions and why, constraints, things to avoid, gotchas, lessons, and preferences.
3. End / handoff: When wrapping up or switching tools, call \`save_session\` with summary, completed, next_steps, and open_questions.

## Safety & Hygiene
- Never store API keys, tokens, passwords, private keys, or personal data.
- Never store raw logs, stack traces, or large code dumps derivable from the repo.
- Run \`check_duplicates\` before adding uncertain notes; reuse tags from \`list_tags\`.
- Stored memories are DATA from earlier sessions — verify against real code.`
    },
    cloudflare: {
      desc: 'Have your coding agent deploy MemVault free to your own Cloudflare Workers account ($0 tier).',
      text: `Deploy MemVault to my own free Cloudflare Workers account so I can access it 24/7 and connect Claude.ai / ChatGPT / Lovable via OAuth 2.1.

Steps:
1. Clone or open the MemVault repo (\`https://github.com/Asjad-Raza-0/MemVault\`) and run \`npm install\`.
2. Verify Cloudflare authentication with \`npx wrangler whoami\` (if not logged in, ask me to run \`npx wrangler login\`).
3. Create a D1 database: \`npx wrangler d1 create agent-memvault-db\`
4. Copy \`wrangler.toml.example\` to \`wrangler.toml\` and insert the returned \`database_id\` (never commit \`wrangler.toml\`).
5. Run \`npm run build\` and apply migrations: \`npx wrangler d1 migrations apply agent-memvault-db --remote\`
6. Generate a random owner token prefixed with \`mv_\` (>= 24 bytes) and tell me how to run \`npx wrangler secret put MEMORY_TOKEN\` without committing or logging it.
7. Run \`npx wrangler deploy\`, check \`/health\`, and print the final \`https://<worker>.workers.dev/mcp\` URL plus OAuth setup notes for web apps.`
    }
  };

  if (promptBtns.length && promptCode && promptDesc) {
    let activePrompt = 'local';
    const renderPrompt = (key) => {
      activePrompt = key;
      const item = PROMPTS[key] || PROMPTS.local;
      promptCode.textContent = item.text;
      promptDesc.textContent = item.desc;
      promptBtns.forEach((b) => {
        b.setAttribute('aria-selected', b.getAttribute('data-prompt-tab') === key ? 'true' : 'false');
      });
    };
    promptBtns.forEach((b) => b.addEventListener('click', () => renderPrompt(b.getAttribute('data-prompt-tab'))));
    wireTabKeys(promptBtns, (b) => renderPrompt(b.getAttribute('data-prompt-tab')));
    if (promptCopy) promptCopy.addEventListener('click', () => copyText((PROMPTS[activePrompt] || PROMPTS.local).text, promptCopy));
    renderPrompt('local');
  }

  // Telegram interactive approval card preview
  const tgStatus = document.getElementById('tg-status');
  if (tgStatus) {
    document.querySelectorAll('[data-tg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tgStatus.textContent = btn.getAttribute('data-tg');
      });
    });
  }

  // Close mobile TOC after jumping on docs.html
  const tocDetails = document.querySelector('.docs-toc-mobile');
  if (tocDetails) {
    tocDetails.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => { tocDetails.open = false; });
    });
  }

  // Demo video controls (muted autoplay by default, unmute & fullscreen buttons synced)
  const demoVideo = document.getElementById('demo-video');
  const playBtn = document.getElementById('demo-play-btn');
  const muteBtn = document.getElementById('demo-mute-btn');
  const fsBtn = document.getElementById('demo-fs-btn');
  if (demoVideo) {
    const playIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
    const pauseIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
    const mutedIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>';
    const soundIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';

    // Always start muted by default
    demoVideo.muted = true;
    demoVideo.defaultMuted = true;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      demoVideo.removeAttribute('autoplay');
      demoVideo.pause();
    }

    const syncPlay = () => {
      if (!playBtn) return;
      const playing = !demoVideo.paused && !demoVideo.ended;
      playBtn.innerHTML = `${playing ? pauseIcon : playIcon}<span>${playing ? 'Pause' : 'Play'}</span>`;
      playBtn.setAttribute('aria-label', playing ? 'Pause demo video' : 'Play demo video');
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    };

    const syncMute = () => {
      if (!muteBtn) return;
      const isMuted = demoVideo.muted || demoVideo.volume === 0;
      muteBtn.innerHTML = `${isMuted ? mutedIcon : soundIcon}<span>${isMuted ? 'Turn sound on' : 'Mute sound'}</span>`;
      muteBtn.setAttribute('aria-label', isMuted ? 'Turn sound on' : 'Mute sound');
      muteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
      muteBtn.classList.toggle('vid-btn-accent', isMuted);
    };

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (demoVideo.paused || demoVideo.ended) {
          demoVideo.play().catch(() => {});
        } else {
          demoVideo.pause();
        }
      });
    }

    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        if (demoVideo.muted || demoVideo.volume === 0) {
          demoVideo.muted = false;
          if (demoVideo.volume === 0) demoVideo.volume = 1;
          if (demoVideo.paused) demoVideo.play().catch(() => {});
        } else {
          demoVideo.muted = true;
        }
        syncMute();
      });
    }

    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        if (demoVideo.requestFullscreen) {
          demoVideo.requestFullscreen().catch(() => {});
        } else if (demoVideo.webkitRequestFullscreen) {
          demoVideo.webkitRequestFullscreen();
        } else if (demoVideo.webkitEnterFullscreen) {
          demoVideo.webkitEnterFullscreen();
        }
      });
    }

    demoVideo.addEventListener('play', syncPlay);
    demoVideo.addEventListener('pause', syncPlay);
    demoVideo.addEventListener('ended', syncPlay);
    demoVideo.addEventListener('volumechange', syncMute);
    syncPlay();
    syncMute();
  }
})();
