// Embedded MemVault web workspace UI (Warm Research Journal design system).
// ---------- web UI: Access login, CSRF, shell ----------
const UI_HTML = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23B45338' stroke-width='2' stroke-linejoin='round'%3E%3Cpath d='M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z'/%3E%3Cpath d='M4 7.5 12 12l8-4.5M12 12v9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet">
<title>MemVault</title>
<script nonce="__N__">(function(){try{var m=localStorage.getItem('mv_theme')||'light';var r=m==='system'?(window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):m;document.documentElement.setAttribute('data-theme',r==='dark'?'dark':'light');}catch(e){}})();</script>
<style nonce="__N__">
:root,[data-theme="light"]{
  --bg:#FAF9F6;--surface:#F3F0E9;--surface-2:#EAE5DB;--surface-3:#DFD9CD;
  --border:#D6CFC2;--border-hi:#B5AC9D;
  --fg:#141413;--muted:#4E4A43;--subtle:#6B655C;
  --acc:#B45338;--acc-hi:#9A432B;--acc-ink:#FAF9F6;--acc-soft:rgba(180,83,56,.10);--acc-ring:rgba(180,83,56,.30);
  --ok:#2E6A4F;--ok-soft:rgba(46,106,79,.11);
  --warn:#9A5D14;--warn-soft:rgba(154,93,20,.11);
  --bad:#A63232;--bad-soft:rgba(166,50,50,.10);
  --grid:rgba(20,20,19,.07);
  --scrim:rgba(20,20,19,.46);
  --r-sm:2px;--r-md:2px;--r-pill:999px;
  --font:"DM Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  --font-serif:"Newsreader",Georgia,"Times New Roman",serif;
  --mono:"JetBrains Mono",ui-monospace,"Cascadia Code","SFMono-Regular",Menlo,Consolas,monospace;
  --ease:cubic-bezier(0.23,1,0.32,1);
  color-scheme:light;
}
[data-theme="dark"]{
  --bg:#141413;--surface:#1C1B19;--surface-2:#252320;--surface-3:#2F2C28;
  --border:#322F2B;--border-hi:#4B463F;
  --fg:#F2EFE9;--muted:#BDB7AC;--subtle:#9A9387;
  --acc:#D97757;--acc-hi:#E69174;--acc-ink:#141413;--acc-soft:rgba(217,119,87,.14);--acc-ring:rgba(217,119,87,.38);
  --ok:#65B58B;--ok-soft:rgba(101,181,139,.13);
  --warn:#E0A352;--warn-soft:rgba(224,163,82,.13);
  --bad:#E06B6B;--bad-soft:rgba(224,107,107,.13);
  --grid:rgba(242,239,233,.06);
  --scrim:rgba(0,0,0,.68);
  color-scheme:dark;
}
*,*::before,*::after{box-sizing:border-box}
html,body{height:100%;margin:0}
body{
  background:var(--bg);color:var(--fg);
  font:13.5px/1.5 var(--font);
  -webkit-font-smoothing:antialiased;
  text-rendering:optimizeLegibility;
}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}

.mono{font-family:var(--mono);font-size:12.5px}
.num{font-variant-numeric:tabular-nums}
.muted{color:var(--muted)}
.subtle{color:var(--subtle)}
.sm{font-size:12.5px}
.xs{font-size:12px}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
[hidden]{display:none!important}

/* Shell */
#app{display:grid;grid-template-columns:236px 1fr;grid-template-rows:54px 1fr;height:100%;padding-top:env(safe-area-inset-top)}
#app > aside{
  grid-row:1/3;background:var(--surface);border-right:1px solid var(--border);
  display:flex;flex-direction:column;min-height:0;padding:14px 12px 12px;gap:18px;
}
.brand{display:flex;align-items:center;gap:10px;padding:4px 8px;color:var(--fg);font-family:var(--font-serif);font-weight:600;font-size:18px;letter-spacing:-0.02em}
.brand svg{width:20px;height:20px;color:var(--acc-hi);flex:0 0 auto}
.brand-ver{margin-left:auto;font-size:12px;font-weight:500;color:var(--subtle);font-variant-numeric:tabular-nums}
nav{display:flex;flex-direction:column;gap:2px;flex:1;overflow-y:auto}
.nav-item{
  display:flex;align-items:center;gap:10px;width:100%;text-align:left;
  padding:8px 10px;border-radius:var(--r-sm);border:0;background:transparent;
  color:var(--muted);font-size:13.5px;font-weight:500;cursor:pointer;min-height:36px;
  transition:background .12s var(--ease),color .12s var(--ease);
}
.nav-item:hover{background:var(--surface-2);color:var(--fg)}
.nav-item[aria-current="page"]{background:var(--acc-soft);color:var(--fg);font-weight:600}
.nav-item[aria-current="page"] svg{color:var(--acc-hi)}
.nav-item svg{width:16px;height:16px;flex:0 0 auto}
.nav-count{
  margin-left:auto;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;
  padding:1px 7px;border-radius:var(--r-sm);
  background:var(--warn-soft);color:var(--warn);
}
.aside-foot{border-top:1px solid var(--border);padding-top:12px;display:flex;flex-direction:column;gap:8px}
.whoami{display:flex;align-items:center;gap:8px;padding:0 6px;font-size:12.5px;color:var(--muted);min-width:0}
.whoami-dot{width:7px;height:7px;border-radius:var(--r-pill);background:var(--ok);flex:0 0 auto}
.whoami-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

header{
  background:var(--surface);border-bottom:1px solid var(--border);
  display:flex;align-items:center;gap:8px;padding:0 20px;min-width:0;
}
.header-brand{display:none;align-items:center;gap:8px;font-family:var(--font-serif);font-weight:600;font-size:17px;color:var(--fg)}
.header-brand svg{width:18px;height:18px;color:var(--acc)}
.page-title{font-family:var(--font-serif);font-size:20px;font-weight:500;letter-spacing:-0.02em;margin:0 auto 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.search-trigger{
  display:inline-flex;align-items:center;gap:12px;padding:0 10px 0 11px;min-height:34px;
  border-radius:var(--r-sm);border:1px solid var(--border);background:var(--bg);
  color:var(--subtle);font-size:13px;cursor:pointer;font-weight:400;
  transition:border-color .12s var(--ease),color .12s var(--ease);
}
.search-trigger:hover{border-color:var(--border-hi);color:var(--fg)}
.search-trigger svg{width:14px;height:14px}
.kbd{font-family:var(--font);font-size:11.5px;font-weight:500;color:var(--subtle);border:1px solid var(--border);border-radius:4px;padding:1px 5px;background:var(--surface)}

main{position:relative;overflow-y:auto;overflow-x:hidden;min-height:0;min-width:0;outline:none}
.page{padding:24px 28px 40px;max-width:1180px;margin:0 auto;min-width:0}
.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:20px;flex-wrap:wrap}
.page-head p{margin:3px 0 0;color:var(--muted);font-size:13.5px;max-width:66ch}
.page-head h2{margin:0;font-family:var(--font-serif);font-size:24px;font-weight:500;letter-spacing:-0.02em}

/* Controls */
button,select,input,textarea{
  font:inherit;color:var(--fg);background:var(--bg);
  border:1px solid var(--border-hi);border-radius:var(--r-sm);
  min-height:34px;padding:6px 11px;max-width:100%;
}
button{
  cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:6px;
  font-size:13px;font-weight:500;background:transparent;border-color:var(--border);
  transition:background .12s var(--ease),border-color .12s var(--ease),color .12s var(--ease),transform .1s var(--ease);
}
button:hover:not(:disabled){background:var(--surface-2);border-color:var(--border-hi)}
button:active:not(:disabled){transform:scale(0.985)}
button:disabled{opacity:.5;cursor:not-allowed}
button.primary{background:var(--fg);border-color:var(--fg);color:var(--bg);font-weight:600;border-radius:0 0 6px 6px}
button.primary:hover:not(:disabled){background:var(--acc);border-color:var(--acc);color:var(--acc-ink)}
button.danger{color:var(--bad);border-color:var(--border)}
button.danger:hover:not(:disabled){background:var(--bad-soft);border-color:var(--bad)}
button.danger-solid{background:var(--bad);border-color:var(--bad);color:#FFFFFF;font-weight:600}
button.danger-solid:hover:not(:disabled){filter:brightness(1.06)}
button.ghost{border-color:transparent;color:var(--muted)}
button.ghost:hover:not(:disabled){background:var(--surface-2);color:var(--fg)}
button.compact{min-height:30px;padding:4px 9px;font-size:12.5px}
button.icon-btn{width:34px;height:34px;padding:0;min-height:34px}
button svg{width:15px;height:15px;flex:0 0 auto}

:focus-visible{outline:2px solid var(--acc-hi);outline-offset:2px}
input:not([type=checkbox]),select,textarea{width:100%;background:var(--bg);border-color:var(--border)}
input:not([type=checkbox]):hover,select:hover,textarea:hover{border-color:var(--border-hi)}
input:not([type=checkbox]):focus,select:focus,textarea:focus{outline:2px solid var(--acc-ring);outline-offset:0;border-color:var(--acc)}
textarea{resize:vertical;line-height:1.55;padding:9px 11px;min-height:84px}
input[type=checkbox]{width:15px;height:15px;min-height:15px;margin:0;accent-color:var(--acc);cursor:pointer;flex:0 0 auto}
.field-err{color:var(--bad);font-size:12px;margin-top:4px;min-height:16px}
.field-hint{color:var(--subtle);font-size:12px;margin-top:4px}

label.field-label{display:block;font-size:12.5px;font-weight:500;color:var(--muted);margin:14px 0 5px}
label.check-row{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--fg);cursor:pointer}

/* Structural panels & surfaces */
.panel{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);padding:18px 20px;min-width:0}
.panel + .panel{margin-top:16px}
.panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;flex-wrap:wrap}
.panel-head h3{margin:0;font-family:var(--font-serif);font-size:17px;font-weight:500;letter-spacing:-0.015em}
.section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:26px 0 12px;flex-wrap:wrap}
.section-head h3{margin:0;font-family:var(--font-serif);font-size:18px;font-weight:500;letter-spacing:-0.015em}

/* Metrics band (single hairline-divided strip, not 4 heavy floating boxes) */
.metrics{
  display:grid;grid-template-columns:repeat(4,minmax(0,1fr));
  background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);
  margin-bottom:18px;overflow:hidden;
}
.metric{padding:16px 20px;border-right:1px solid var(--border);text-align:left;background:transparent;border-top:0;border-bottom:0;border-left:0;border-radius:0;display:block;width:100%}
.metric:last-child{border-right:0}
button.metric:hover{background:var(--surface-2)}
.metric-label{font-size:12.5px;color:var(--muted);font-weight:500}
.metric-val{font-family:var(--font-serif);font-size:30px;font-weight:500;letter-spacing:-0.025em;line-height:1.12;margin:6px 0 4px;font-variant-numeric:tabular-nums;color:var(--fg)}
.metric-val.warn{color:var(--warn)}
.metric-sub{font-size:12.5px;color:var(--subtle)}

.cols-2{display:grid;grid-template-columns:1.15fr .85fr;gap:16px;align-items:start}
.cols-2 > *,.cols-equal > *,.cols-3 > *{min-width:0}
.cols-equal{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.cols-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.stack{display:flex;flex-direction:column;gap:10px}
.toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.toolbar .grow{flex:1;min-width:min(200px,100%)}
.actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.split{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.meta-line{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:12.5px;color:var(--subtle)}

/* Segmented tabs */
.tabs{display:flex;align-items:center;gap:2px;background:transparent;border:0;border-bottom:1px solid var(--border);border-radius:0;padding:0;flex-wrap:wrap;max-width:100%}
.tabs button{border:0;border-bottom:2px solid transparent;margin-bottom:-1px;min-height:30px;padding:4px 10px;border-radius:0;font-size:12.5px;color:var(--muted);font-weight:500}
.tabs button:hover{color:var(--fg);background:transparent}
.tabs button[aria-selected="true"]{background:var(--surface-2);color:var(--fg);font-weight:600;border-bottom-color:var(--acc)}

/* Tags / status indicators (minimal, calm, no rainbow pill soup) */
.tag{
  display:inline-flex;align-items:center;gap:5px;
  padding:2px 8px;border-radius:var(--r-sm);
  border:1px solid var(--border);background:var(--bg);
  font-size:12px;font-weight:500;color:var(--muted);white-space:nowrap;
}
.tag.acc{color:var(--acc-hi);background:var(--acc-soft);border-color:transparent}
.tag.ok{color:var(--ok);background:var(--ok-soft);border-color:transparent}
.tag.warn{color:var(--warn);background:var(--warn-soft);border-color:transparent}
.tag.bad{color:var(--bad);background:var(--bad-soft);border-color:transparent}
.dot{width:7px;height:7px;border-radius:var(--r-pill);display:inline-block;flex:0 0 auto}

/* Hairline lists */
.list{border:1px solid var(--border);border-radius:var(--r-md);background:var(--surface);overflow:hidden}
.list-row{padding:13px 16px;border-bottom:1px solid var(--border);transition:background .1s var(--ease)}
.list-row:last-child{border-bottom:0}
.list-row.clickable{cursor:pointer}
.list-row.clickable:hover{background:var(--surface-2)}
.list-title{font-weight:600;color:var(--fg);font-size:13.5px}

/* Tables */
.table-wrap{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13px}
th{
  text-align:left;padding:10px 14px;font-size:12px;font-weight:600;
  color:var(--subtle);background:var(--surface-2);border-bottom:1px solid var(--border);
  white-space:nowrap;
}
td{padding:11px 14px;border-bottom:1px solid var(--border);vertical-align:top;color:var(--fg)}
tr:last-child td{border-bottom:0}
tbody tr.clickable{cursor:pointer}
tbody tr.clickable:hover td{background:var(--surface-2)}
tbody tr.selected td{background:var(--acc-soft)}
.cell-title{font-weight:600;color:var(--fg);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cell-sub{color:var(--muted);font-size:12.5px;margin-top:2px;max-width:58ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Project grid rows */
.proj-card{
  background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);
  padding:15px 16px;cursor:pointer;display:flex;flex-direction:column;gap:8px;
  transition:border-color .12s var(--ease),background .12s var(--ease);
}
.proj-card:hover{border-color:var(--border-hi);background:var(--surface-2)}
.proj-goal{color:var(--muted);font-size:13px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:38px}

/* Code blocks */
pre.code{
  margin:8px 0 0;padding:12px 14px;border-radius:var(--r-sm);
  background:var(--bg);border:1px solid var(--border);
  font-family:var(--mono);font-size:12px;line-height:1.55;color:var(--fg);
  white-space:pre-wrap;word-break:break-word;max-height:260px;overflow:auto;
}

/* Bulk bar */
.bulk-bar{
  position:sticky;top:10px;z-index:4;
  display:flex;align-items:center;gap:10px;flex-wrap:wrap;
  background:var(--surface-2);border:1px solid var(--acc);border-radius:var(--r-md);
  padding:9px 14px;margin-bottom:12px;
}

/* Toggle switch */
.switch-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--border)}
.switch-row:last-child{border-bottom:0}
.switch-row b{display:block;font-size:13.5px;font-weight:500;color:var(--fg)}
.switch-row span{display:block;font-size:12.5px;color:var(--muted);max-width:62ch;margin-top:1px}
.switch{position:relative;display:inline-flex;align-items:center;width:38px;height:22px;flex:0 0 auto;cursor:pointer}
.switch input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
.switch-track{
  width:38px;height:22px;border-radius:var(--r-pill);
  background:var(--surface-3);border:1px solid var(--border-hi);
  position:relative;transition:background .15s var(--ease),border-color .15s var(--ease);
}
.switch-track::after{
  content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:var(--r-pill);
  background:var(--fg);transition:transform .15s var(--ease),background .15s var(--ease);
}
.switch input:checked + .switch-track{background:var(--acc);border-color:var(--acc)}
.switch input:checked + .switch-track::after{transform:translateX(16px);background:var(--acc-ink)}
.switch input:focus-visible + .switch-track{outline:2px solid var(--acc-hi);outline-offset:2px}

/* Service health strip */
.health-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:18px}
.health-item{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);padding:13px 15px;display:flex;align-items:center;gap:10px}
.health-item b{display:block;font-size:13px;font-weight:600}
.health-item span{display:block;font-size:12px;color:var(--muted)}

/* Graph view — deep-space star observatory */
.graph-wrap{
  position:relative;width:100%;height:100%;overflow:hidden;
  background:#040710;color:#EAF0FF;
}
.graph-wrap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}
.graph-bar{
  position:absolute;top:14px;left:14px;right:14px;z-index:2;
  display:flex;gap:8px;align-items:center;flex-wrap:wrap;
  background:rgba(10,15,28,.88);border:1px solid rgba(154,182,235,.22);border-radius:8px;
  padding:8px 10px;max-width:960px;box-shadow:0 8px 28px rgba(0,0,0,.38);
}
.graph-bar input,.graph-bar select,.graph-bar button{
  background:rgba(18,26,46,.92);color:#EAF0FF;border-color:rgba(154,182,235,.24);border-radius:6px;
}
.graph-bar input::placeholder{color:#8FA3C8}
.graph-bar input:hover,.graph-bar select:hover,.graph-bar button:hover:not(:disabled){
  background:rgba(28,39,66,.95);border-color:rgba(170,198,255,.45);
}
.graph-bar input:focus,.graph-bar select:focus,.graph-bar button:focus-visible{
  outline:2px solid #7AB8FF;outline-offset:1px;border-color:#7AB8FF;
}
.graph-bar input{flex:1;min-width:160px}
.graph-bar select{width:auto;min-width:150px}
.graph-info{
  position:absolute;left:14px;bottom:14px;z-index:2;
  background:rgba(10,15,28,.84);border:1px solid rgba(154,182,235,.20);border-radius:6px;
  padding:6px 11px;font-size:12px;color:#A8BBE0;pointer-events:none;font-variant-numeric:tabular-nums;
}
.graph-banner{
  position:absolute;left:50%;top:72px;transform:translateX(-50%);z-index:4;
  background:rgba(10,15,28,.94);border:1px solid #FFBE6B;border-radius:8px;
  padding:7px 14px;font-size:13px;color:#F5F8FF;display:flex;align-items:center;gap:10px;
  box-shadow:0 8px 24px rgba(0,0,0,.45);
}
.graph-banner button{background:rgba(255,190,107,.14);color:#FFD69E;border-color:rgba(255,190,107,.4)}
.graph-banner button:hover:not(:disabled){background:rgba(255,190,107,.24)}
.star-card{
  position:absolute;right:16px;bottom:16px;z-index:3;
  width:min(380px,calc(100% - 32px));max-height:calc(100% - 88px);
  display:flex;flex-direction:column;gap:0;padding:0;
  background:rgba(9,14,26,.95);color:#EDF2FF;
  border:1px solid rgba(154,182,235,.26);border-radius:10px;
  box-shadow:0 18px 46px rgba(0,0,0,.55);
  overflow:hidden;
  animation:starCardIn .16s var(--ease);
}
@keyframes starCardIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
.star-card-head{
  display:flex;align-items:flex-start;justify-content:space-between;gap:10px;
  padding:14px 16px 10px;border-bottom:1px solid rgba(154,182,235,.14);
}
.star-card-kicker{
  display:flex;align-items:center;gap:7px;flex-wrap:wrap;
  font-size:12px;color:#A8BBE0;margin-bottom:5px;
}
.star-card-title{
  margin:0;font-family:var(--font-serif);font-size:19px;font-weight:500;
  line-height:1.25;letter-spacing:-0.015em;color:#F8FAFF;word-break:break-word;
}
.star-card-body{
  padding:13px 16px 14px;overflow-y:auto;flex:1;min-height:0;
  scrollbar-width:thin;scrollbar-color:rgba(154,182,235,.28) transparent;
}
.star-card-content{
  margin:0;font-size:13.5px;line-height:1.62;color:#DDE6FA;
  white-space:pre-wrap;word-break:break-word;
}
.star-card-meta{
  display:flex;align-items:center;gap:10px;flex-wrap:wrap;
  font-size:12px;color:#8FA3C8;margin-top:12px;
}
.star-card-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.star-chip{
  display:inline-flex;align-items:center;gap:5px;
  padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:500;
  background:rgba(140,174,235,.12);color:#C5D6F7;border:1px solid rgba(140,174,235,.18);
}
.star-chip.pin{background:rgba(255,190,107,.16);color:#FFD69E;border-color:rgba(255,190,107,.32)}
.star-chip.warn{background:rgba(255,179,71,.16);color:#FFD18A;border-color:rgba(255,179,71,.34)}
.star-chip.priv{background:rgba(195,179,255,.16);color:#DDD3FF;border-color:rgba(195,179,255,.32)}
.star-links{margin-top:14px;padding-top:11px;border-top:1px solid rgba(154,182,235,.14)}
.star-links-lbl{font-size:11.5px;font-weight:600;color:#8FA3C8;margin-bottom:7px}
.star-link-btn{
  width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding:7px 9px;border-radius:6px;margin-bottom:5px;text-align:left;
  background:rgba(20,29,51,.75);border:1px solid rgba(154,182,235,.18);
  color:#E3ECFF;font-size:12.5px;min-height:32px;white-space:normal;
}
.star-link-btn:last-child{margin-bottom:0}
.star-link-btn:hover:not(:disabled){background:rgba(36,50,84,.92);border-color:rgba(154,182,235,.4)}
.star-link-rel{font-size:11px;color:#9AB3E0;font-family:var(--mono);flex:0 0 auto}
.star-card-foot{
  display:flex;align-items:center;gap:7px;flex-wrap:wrap;
  padding:10px 14px;border-top:1px solid rgba(154,182,235,.14);
  background:rgba(7,11,22,.82);
}
.star-card button{
  background:rgba(24,34,58,.9);color:#E6EEFF;border-color:rgba(154,182,235,.26);border-radius:6px;
}
.star-card button:hover:not(:disabled){background:rgba(38,52,86,.95);border-color:rgba(170,198,255,.48)}
.star-card button.primary{background:#F0F4FF;color:#0B1224;border-color:#F0F4FF;border-radius:6px}
.star-card button.primary:hover:not(:disabled){background:#FFBE6B;border-color:#FFBE6B;color:#0B1224}
.star-card button.ghost{background:transparent;border-color:transparent;color:#9AB0D6}
.star-card button.ghost:hover:not(:disabled){background:rgba(154,182,235,.14);color:#FFFFFF}
.star-card button.danger{color:#FF9A94;border-color:rgba(255,122,115,.35)}
.star-card button.danger:hover:not(:disabled){background:rgba(255,122,115,.16);border-color:#FF7A73}
.star-card button:focus-visible{outline:2px solid #7AB8FF;outline-offset:1px}
.star-empty-hint{
  position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:1;
  text-align:center;color:#9AB0D6;pointer-events:none;max-width:340px;padding:16px;
}
.star-empty-hint h4{margin:0 0 5px;font-family:var(--font-serif);font-size:20px;font-weight:500;color:#EAF0FF}
.star-empty-hint p{margin:0;font-size:13px;line-height:1.5}

/* Empty, error & loading skeleton states */
.empty{
  border:1px dashed var(--border-hi);border-radius:var(--r-md);
  padding:32px 24px;text-align:center;color:var(--muted);background:var(--surface);
}
.empty svg{width:28px;height:28px;color:var(--subtle);margin-bottom:8px}
.empty h4{margin:0 0 4px;font-size:14.5px;color:var(--fg);font-weight:600}
.empty p{margin:0 auto 14px;max-width:44ch;font-size:13px}
.error-box{
  border:1px solid var(--bad);background:var(--bad-soft);color:var(--fg);
  border-radius:var(--r-md);padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
}
.skel{background:var(--surface-2);border-radius:var(--r-sm);animation:pulse 1.3s ease-in-out infinite}
@keyframes pulse{0%,100%{opacity:.55}50%{opacity:1}}

/* Drawer / Sheet */
#sheet-backdrop{position:fixed;inset:0;background:var(--scrim);z-index:19;opacity:0;pointer-events:none;transition:opacity .15s var(--ease)}
#sheet-backdrop.open{opacity:1;pointer-events:auto}
#sheet{
  position:fixed;top:0;right:0;bottom:0;width:min(500px,100vw);z-index:20;
  background:var(--surface);border-left:1px solid var(--border);
  display:flex;flex-direction:column;
  transform:translateX(100%);transition:transform .2s var(--ease);
}
#sheet.open{transform:translateX(0)}
#sheet[hidden]{display:none}
.sheet-head{
  display:flex;align-items:center;justify-content:space-between;gap:10px;
  padding:15px 20px;border-bottom:1px solid var(--border);flex:0 0 auto;
}
.sheet-head h3{margin:0;font-size:15px;font-weight:600;letter-spacing:-0.015em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sheet-body{flex:1;overflow-y:auto;padding:18px 20px 28px}
.sheet-foot{
  display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
  padding:13px 20px;border-top:1px solid var(--border);background:var(--surface);flex:0 0 auto;
}

/* Modal (Confirm + Command Palette) */
.modal-bg{
  position:fixed;inset:0;background:var(--scrim);z-index:30;
  display:flex;align-items:flex-start;justify-content:center;padding:11vh 16px 24px;
}
.modal-bg[hidden]{display:none}
.dialog{
  width:min(440px,100%);background:var(--surface);border:1px solid var(--border-hi);
  border-radius:var(--r-md);padding:20px 22px;
}
.dialog h3{margin:0 0 8px;font-size:16px;font-weight:600;letter-spacing:-0.015em}
.dialog p{margin:0 0 18px;color:var(--muted);font-size:13.5px;line-height:1.5}
.dialog-actions{display:flex;justify-content:flex-end;gap:8px}

.cmd-box{
  width:min(560px,100%);background:var(--surface);border:1px solid var(--border-hi);
  border-radius:var(--r-md);overflow:hidden;
}
.cmd-input-wrap{display:flex;align-items:center;gap:10px;padding:0 14px;border-bottom:1px solid var(--border)}
.cmd-input-wrap svg{width:16px;height:16px;color:var(--subtle);flex:0 0 auto}
.cmd-input-wrap input{border:0;background:transparent;padding:13px 0;font-size:14px;min-height:46px}
.cmd-input-wrap input:focus{outline:none}
.cmd-list{max-height:360px;overflow-y:auto;padding:6px}
.cmd-item{
  width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;
  border:0;border-radius:var(--r-sm);padding:9px 11px;background:transparent;
  color:var(--fg);font-weight:400;text-align:left;min-height:38px;
}
.cmd-item:hover,.cmd-item[aria-selected="true"]{background:var(--acc-soft)}
.cmd-group{font-size:12px;color:var(--subtle);font-weight:500;padding:8px 11px 4px}

/* Toast */
#toast{
  position:fixed;right:20px;bottom:20px;z-index:40;
  background:var(--surface-2);border:1px solid var(--border-hi);color:var(--fg);
  padding:10px 14px;border-radius:var(--r-sm);font-size:13px;font-weight:500;
  opacity:0;transform:translateY(8px);pointer-events:none;max-width:min(400px,calc(100vw - 32px));
  transition:opacity .15s var(--ease),transform .15s var(--ease);
}
#toast.show{opacity:1;transform:translateY(0)}
#toast.bad{border-color:var(--bad);color:var(--bad);background:var(--surface)}

/* Login screen */
.login-shell{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
.login-card{width:min(440px,100%);background:var(--surface);border:1px solid var(--border-hi);border-radius:var(--r-md);padding:32px}
.login-card h1{margin:14px 0 6px;font-family:var(--font-serif);font-size:28px;font-weight:500;letter-spacing:-0.025em}
.login-card p{margin:0 0 18px;color:var(--muted);font-size:13.5px}
.login-help{margin-top:16px;padding-top:14px;border-top:1px solid var(--border);font-size:12.5px;color:var(--muted);line-height:1.55}
.login-help code{font-family:var(--mono);font-size:12px;background:var(--surface-2);padding:1px 5px;border-radius:var(--r-sm);color:var(--fg)}

/* Details / History */
details.hist{margin-top:16px;border-top:1px solid var(--border);padding-top:12px}
details.hist summary{cursor:pointer;font-size:13px;font-weight:500;color:var(--muted);list-style:none}
details.hist summary::-webkit-details-marker{display:none}
details.hist[open] summary{color:var(--fg);margin-bottom:10px}

/* Mobile */
@media(max-width:1180px){
  .star-card{width:min(340px,calc(100% - 28px))}
  .graph-wrap.has-card .graph-info{display:none}
}
@media(max-width:980px){
  .cols-2,.cols-equal{grid-template-columns:1fr}
  .cols-3{grid-template-columns:repeat(2,minmax(0,1fr))}
  .health-strip{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:860px){
  #app{grid-template-columns:1fr;grid-template-rows:52px 1fr calc(60px + env(safe-area-inset-bottom))}
  #app > aside{
    grid-row:3;grid-column:1;flex-direction:row;align-items:center;
    border-right:0;border-top:1px solid var(--border);
    padding:4px 6px calc(4px + env(safe-area-inset-bottom));gap:0;
  }
  .brand,.aside-foot{display:none}
  nav{flex-direction:row;justify-content:space-around;width:100%;overflow:visible;gap:2px}
  .nav-item{
    flex-direction:column;justify-content:center;gap:3px;
    padding:6px 4px;font-size:11px;min-height:50px;position:relative;flex:1;min-width:0;
  }
  .nav-item span.nav-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
  .nav-count{position:absolute;top:4px;right:8px;padding:0 5px;font-size:10px;line-height:15px}
  header{padding:0 12px}
  .header-brand{display:flex}
  .page-title{display:none}
  .search-trigger span.lbl,.search-trigger .kbd{display:none}
  .search-trigger{padding:0;width:34px;justify-content:center}
  .page{padding:16px 14px 28px}
  .metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
  .metric:nth-child(2n){border-right:0}
  .metric:nth-child(1),.metric:nth-child(2){border-bottom:1px solid var(--border)}
  .cols-3,.health-strip{grid-template-columns:1fr}
  .hide-sm{display:none}
  #sheet{top:auto;left:0;right:0;bottom:0;width:100%;max-height:88vh;border-left:0;border-top:1px solid var(--border);border-radius:var(--r-md) var(--r-md) 0 0;transform:translateY(100%)}
  #sheet.open{transform:translateY(0)}
  #toast{left:14px;right:14px;bottom:calc(72px + env(safe-area-inset-bottom))}
  .graph-bar{left:10px;right:10px;top:10px;padding:6px 8px}
  .graph-info{bottom:10px;left:10px}
  .star-card{left:10px;right:10px;bottom:10px;width:auto;max-height:52vh}
  .graph-wrap.has-card .graph-info{display:none}
}
@media(max-height:560px){
  .star-card{max-height:calc(100% - 76px)}
}
</style>
</head>
<body>
<div id="app">
  <aside aria-label="Workspace navigation">
    <div class="brand">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z"/><path d="M4 7.5 12 12l8-4.5"/><path d="M12 12v9"/></svg>
      <span>MemVault</span>
      <span class="brand-ver">v__VER__</span>
    </div>
    <nav id="nav"></nav>
    <div class="aside-foot" id="aside-foot"></div>
  </aside>
  <header>
    <div class="header-brand" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z"/><path d="M4 7.5 12 12l8-4.5"/><path d="M12 12v9"/></svg>
      <span>MemVault</span>
    </div>
    <h1 class="page-title" id="page-title">Overview</h1>
    <button class="search-trigger" id="btn-cmd" type="button" aria-label="Open quick jump">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <span class="lbl">Quick jump</span>
      <span class="kbd" id="cmd-kbd">Ctrl+K</span>
    </button>
    <button id="btn-new-proj" type="button" class="hide-sm">New project</button>
    <button id="btn-new-mem" type="button" class="primary">New memory</button>
    <button id="btn-theme" type="button" class="icon-btn" aria-label="Switch theme"></button>
  </header>
  <main id="main" tabindex="-1"></main>
</div>

<div id="sheet-backdrop"></div>
<div id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" hidden></div>

<div id="cmd-bg" class="modal-bg" hidden>
  <div class="cmd-box" role="dialog" aria-modal="true" aria-label="Quick jump">
    <div class="cmd-input-wrap">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="cmd-input" type="text" placeholder="Search views, projects, memories, or actions…" autocomplete="off">
    </div>
    <div id="cmd-list" class="cmd-list" role="listbox"></div>
  </div>
</div>

<div id="confirm-bg" class="modal-bg" hidden>
  <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-desc">
    <h3 id="confirm-title">Confirm action</h3>
    <p id="confirm-desc"></p>
    <div class="dialog-actions">
      <button id="confirm-cancel" type="button">Cancel</button>
      <button id="confirm-ok" type="button" class="danger-solid">Confirm</button>
    </div>
  </div>
</div>

<div id="toast" role="status" aria-live="polite"></div>

<script nonce="__N__">
(() => {
  'use strict';

  const $ = s => document.querySelector(s);
  const main = $('#main');
  const sheet = $('#sheet');
  const sheetBg = $('#sheet-backdrop');

  const KINDS = ['profile','preference','goal','decision','constraint','avoid','gotcha','lesson','todo','fact','note'];
  const LV = ['none','read','propose','write'];
  const ST = ['active','done','superseded','archived'];
  const PS = ['active','paused','done','archived'];
  const RELS = ['relates_to','depends_on','supersedes','blocks','derived_from'];

  // Luminous spectral star palette for Knowledge Universe nodes
  const KIND_COLOR = {
    profile:'#C3B3FF', preference:'#FFB088', goal:'#FFBE6B', decision:'#7AB8FF',
    constraint:'#FF7A73', avoid:'#E882A4', gotcha:'#FFD166', lesson:'#D6E076',
    todo:'#6AE4B5', fact:'#86E3F0', note:'#DCE6FF'
  };
  const REL_COLOR = {
    relates_to:'#8FA7D6', depends_on:'#7AB8FF', supersedes:'#FFD166', blocks:'#FF7A73', derived_from:'#6AE4B5'
  };
  const PROJ_COLORS = ['#7DB9FF','#FFBE6B','#6CE0C1','#F49A78','#B7A6FF','#FF8A80','#72DCE8','#FFE082'];

  const ICONS = {
    overview:'<rect x="3" y="3" width="7" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="15" width="7" height="6" rx="1.5"/>',
    memories:'<path d="M4 6h16M4 12h16M4 18h10"/>',
    graph:'<circle cx="12" cy="5" r="2.2"/><circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M10.7 7 6.1 16M13.3 7l4.6 9M7.3 18h9.4"/>',
    review:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    access:'<rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    system:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
    copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    inbox:'<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5.5 5h13L21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6z"/>',
    x:'<path d="M18 6 6 18M6 6l12 12"/>',
    vault:'<path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z"/><path d="M4 7.5 12 12l8-4.5"/><path d="M12 12v9"/>',
    upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    check:'<path d="m5 12 4.5 4.5L19 7"/>'
  };

  const NAV_DEFS = [
    ['overview', 'Overview', 'overview'],
    ['memories', 'Memories', 'memories'],
    ['graph', 'Graph', 'graph'],
    ['review', 'Review', 'review'],
    ['access', 'Access', 'access'],
    ['system', 'System', 'system']
  ];

  const S = {
    me: null, projects: [], entries: [], links: [], keys: [], sessions: [],
    pend: { entries: [], sessions: [], approvals: [] }, packs: [], tg: null, stats: null, backups: [], localBackups: [], localBackupDir: '',
    tab: 'overview', memSub: 'notes', sysSub: 'health', connTab: 'auto',
    q: '', fProj: '', fKind: '', fStatus: 'active', fSort: 'updated', projQ: '',
    selIds: new Set(), sel: null, linking: null, prev: '',
    hideP: new Set(), hideK: new Set(), arch: false, pendOn: true, priv: true, twinkle: !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),
    trunc: false, dirtyCheck: null, lastFocus: null, loadErr: '', dismissedUpdate: ''
  };
  const G = {
    nodes: [], edges: [], T: { x: 0, y: 0, k: 1 }, alpha: 0, raf: 0, cv: null, wrap: null,
    bgCv: null, bgW: 0, bgH: 0, stars: [], adj: new Map(), ro: null, anim: null,
    card: null, cardReq: 0, emptyEl: null, lastTwinkle: 0, lowSpec: (navigator.hardwareConcurrency || 4) <= 4,
    auto: true, hover: null, drag: null, info: null, banner: null
  };

  const isMac = /Mac|iPhone|iPad/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');
  $('#cmd-kbd').textContent = isMac ? 'Cmd+K' : 'Ctrl+K';

  function icon(name) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.75');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name] || '';
    return s;
  }

  function h(t, p, ...k) {
    const e = document.createElement(t);
    let val;
    if (p) {
      for (const a in p) {
        const x = p[a];
        if (a === 'checked' || a === 'disabled' || a === 'selected') { e[a] = !!x; continue; }
        if (x === false || x == null) continue;
        if (a === 'value') val = x;
        else if (a === 'class') e.className = x;
        else if (a.slice(0, 2) === 'on' && typeof x === 'function') e.addEventListener(a.slice(2), x);
        else if (a === 'style' && typeof x === 'object') Object.assign(e.style, x);
        else e.setAttribute(a, x === true ? '' : String(x));
      }
    }
    for (const c of k.flat(9)) {
      if (c == null || c === false) continue;
      e.append(c.nodeType ? c : String(c));
    }
    if (val !== undefined) e.value = val;
    return e;
  }

  const sel = (opts, v, on) => h('select', { value: v, onchange: on }, opts.map(o => typeof o === 'string' ? h('option', { value: o }, o) : h('option', { value: o.v }, o.l)));
  const clip = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const hash = s => { let x = 0; for (const c of String(s || '')) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
  const pcol = s => s === 'global' ? '#FFD08A' : PROJ_COLORS[hash(s) % PROJ_COLORS.length];
  const isStale = iso => (Date.now() - Date.parse(iso)) > 90 * 86400000;
  function ago(iso) {
    const t = Date.parse(iso);
    if (isNaN(t)) return '';
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 90) return 'just now';
    const m = s / 60; if (m < 90) return Math.round(m) + 'm ago';
    const hr = m / 60; if (hr < 36) return Math.round(hr) + 'h ago';
    const d = hr / 24; if (d < 60) return Math.round(d) + 'd ago';
    return Math.round(d / 30) + 'mo ago';
  }
  function fmtBytes(b) {
    if (!b) return '0 B';
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  }
  function parseArr(raw) {
    try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }

  let toastTimer = 0;
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = bad ? 'bad show' : 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ''; }, 3600);
  }
  async function copy(text, label) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        toast(label || 'Copied to clipboard');
        return;
      }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      toast(ok ? (label || 'Copied to clipboard') : 'Select and copy manually', !ok);
    } catch (e) {
      toast('Clipboard unavailable — select and copy manually', true);
    }
  }

  function applyTheme(mode) {
    localStorage.setItem('mv_theme', mode);
    const resolved = mode === 'system'
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : mode;
    document.documentElement.setAttribute('data-theme', resolved);
    $('#btn-theme').replaceChildren(icon(resolved === 'dark' ? 'sun' : 'moon'));
    $('#btn-theme').title = resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    if (S.tab === 'graph' && G.cv) drawGraph();
  }
  applyTheme(localStorage.getItem('mv_theme') || 'light');
  $('#btn-theme').onclick = () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  };

  function getToken() { return sessionStorage.getItem('mv_token') || sessionStorage.getItem('am_token') || ''; }
  function setToken(t) { sessionStorage.setItem('mv_token', t); sessionStorage.removeItem('am_token'); }
  function clearToken() { sessionStorage.removeItem('mv_token'); sessionStorage.removeItem('am_token'); }

  async function api(m, p, b) {
    const hd = { 'x-requested-with': 'memvault-ui' };
    const t = getToken();
    if (t) hd.authorization = 'Bearer ' + t;
    if (b !== undefined) hd['content-type'] = 'application/json';
    const r = await fetch(p, { method: m, headers: hd, body: b === undefined ? undefined : JSON.stringify(b) });
    let j = null;
    try { j = await r.json(); } catch (e) {}
    if (r.status === 401) { const err = new Error('Unauthorized'); err.auth = true; throw err; }
    if (!r.ok) throw new Error((j && (j.message || j.error)) || ('Request failed (HTTP ' + r.status + ')'));
    return j;
  }

  function confirmModal(opts) {
    return new Promise(resolve => {
      const bg = $('#confirm-bg');
      const okBtn = $('#confirm-ok');
      const cancelBtn = $('#confirm-cancel');
      const prevFocus = document.activeElement;
      $('#confirm-title').textContent = opts.title || 'Confirm action';
      $('#confirm-desc').textContent = opts.description || '';
      okBtn.textContent = opts.confirmLabel || 'Confirm';
      okBtn.className = opts.danger ? 'danger-solid' : 'primary';
      cancelBtn.textContent = opts.cancelLabel || 'Cancel';
      bg.hidden = false;
      okBtn.focus();
      const done = val => {
        bg.hidden = true;
        okBtn.onclick = null;
        cancelBtn.onclick = null;
        bg.onclick = null;
        window.removeEventListener('keydown', onKey, true);
        if (prevFocus && prevFocus.focus) prevFocus.focus();
        resolve(val);
      };
      const onKey = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
      };
      okBtn.onclick = () => done(true);
      cancelBtn.onclick = () => done(false);
      bg.onclick = e => { if (e.target === bg) done(false); };
      window.addEventListener('keydown', onKey, true);
    });
  }

  function renderSkeleton() {
    main.replaceChildren(h('div', { class: 'page', 'aria-busy': 'true', 'aria-label': 'Loading workspace' },
      h('div', { class: 'skel', style: { height: '88px', marginBottom: '18px' } }),
      h('div', { class: 'cols-2' },
        h('div', { class: 'skel', style: { height: '240px' } }),
        h('div', { class: 'skel', style: { height: '240px' } })
      ),
      h('div', { class: 'skel', style: { height: '160px', marginTop: '18px' } })
    ));
  }

  function showLogin(msg) {
    $('#app').style.display = 'none';
    let shell = document.getElementById('login-shell');
    if (!shell) {
      shell = h('div', { id: 'login-shell', class: 'login-shell' });
      document.body.append(shell);
    }
    const errEl = h('div', { class: 'field-err', role: 'alert' }, msg || '');
    const inp = h('input', {
      id: 'tok-in', type: 'password', autocomplete: 'off', placeholder: 'Paste mv_... owner token or MEMORY_TOKEN',
      onkeydown: e => { if (e.key === 'Enter') go(); }
    });
    const btn = h('button', { type: 'button', class: 'primary', style: { width: '100%', minHeight: '40px', marginTop: '10px' }, onclick: go }, 'Unlock MemVault');
    shell.replaceChildren(h('div', { class: 'login-card' },
      h('div', { class: 'brand', style: { padding: 0 } }, icon('vault'), h('span', 0, 'MemVault')),
      h('h1', 0, 'Unlock workspace'),
      h('p', 0, 'Enter your owner token to manage memories, scoped keys, and approvals. It stays in this tab\\'s session storage only.'),
      h('label', { class: 'field-label', for: 'tok-in', style: { marginTop: 0 } }, 'Owner token'),
      inp, errEl, btn,
      h('div', { class: 'login-help' },
        h('div', 0, h('b', 0, 'Where is my token?')),
        h('div', { style: { marginTop: '4px' } }, 'Localhost: run ', h('code', 0, 'agent-memvault token'), ' (saved in ', h('code', 0, '~/.memvault/config.json'), ').'),
        h('div', { style: { marginTop: '4px' } }, 'Cloudflare / Docker: use the ', h('code', 0, 'MEMORY_TOKEN'), ' you configured on deploy.')
      )
    ));
    inp.focus();
    function go() {
      const v = inp.value.trim().replace(/^Bearer\\s+/i, '').replace(/^(["'])(.*)\\1$/, '$2').trim();
      if (!v) { errEl.textContent = 'Enter your owner token first.'; inp.focus(); return; }
      setToken(v);
      shell.remove();
      $('#app').style.display = '';
      boot();
    }
  }

  async function refresh() {
    const [g, k, p, pk, ss, tg, st] = await Promise.all([
      api('GET', '/api/graph'),
      api('GET', '/api/keys'),
      api('GET', '/api/pending'),
      api('GET', '/api/packs'),
      api('GET', '/api/sessions?limit=80'),
      api('GET', '/api/telegram'),
      api('GET', '/api/stats').catch(() => null)
    ]);
    S.projects = g.projects || [];
    S.entries = g.entries || [];
    S.links = g.links || [];
    S.trunc = !!g.truncated;
    S.keys = k.keys || [];
    S.pend = p || { entries: [], sessions: [], approvals: [] };
    S.packs = pk.packs || [];
    S.sessions = ss.sessions || [];
    S.tg = tg;
    S.stats = st;
    if (st && st.services && st.services.r2_backups) {
      try { const bk = await api('GET', '/api/backups'); S.backups = bk.backups || []; } catch (e) { S.backups = []; }
    } else {
      S.backups = [];
    }
    if (st && st.services && st.services.local_backups) {
      try { const lb = await api('GET', '/api/local-backups'); S.localBackups = lb.backups || []; S.localBackupDir = lb.dir || ''; } catch (e) { S.localBackups = []; S.localBackupDir = ''; }
    } else {
      S.localBackups = [];
      S.localBackupDir = '';
    }
  }

  const updateBannerEl = () => {
    if (!S.me || !S.me.update_available || !S.me.latest_version) return null;
    if (S.dismissedUpdate === S.me.latest_version) return null;
    return h('div', {
      id: 'global-update-banner',
      class: 'panel',
      role: 'status',
      style: {
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
        gap: '12px', padding: '12px 16px', marginBottom: '16px', borderColor: 'var(--acc)',
        background: 'var(--acc-soft)'
      }
    },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 } },
        h('span', { class: 'dot', style: { background: 'var(--acc)', width: '8px', height: '8px' } }),
        h('b', 0, 'Update available'),
        h('span', { class: 'sm' }, 'You are using ', h('code', { class: 'mono xs' }, 'v' + (S.me.version || '')), ' · Newly published: ', h('code', { class: 'mono xs' }, 'v' + S.me.latest_version)),
        h('code', { class: 'mono xs muted' }, S.me.update_command || 'agent-memvault update')
      ),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'compact primary', onclick: () => copy(S.me.update_command || 'agent-memvault update', 'Update command copied') }, 'Copy command'),
        h('button', { type: 'button', class: 'compact', onclick: () => pollUpdate(true, true) }, 'Check again'),
        h('button', { type: 'button', class: 'compact ghost', onclick: () => { S.dismissedUpdate = S.me.latest_version; mountUpdateBanner(); } }, 'Dismiss')
      )
    );
  };

  const mountUpdateBanner = () => {
    const old = document.getElementById('global-update-banner');
    if (old) old.remove();
    const pageEl = main.querySelector('.page');
    const el = updateBannerEl();
    if (pageEl && el) pageEl.prepend(el);
  };

  let updateTimerId = 0;
  async function pollUpdate(force = false, notify = false) {
    try {
      const u = await api('GET', '/api/update' + (force ? '?force=1' : ''));
      if (!u || !S.me) return;
      const changed = S.me.update_available !== u.update_available || S.me.latest_version !== u.latest_version;
      S.me.latest_version = u.latest_version;
      S.me.update_available = u.update_available;
      S.me.update_command = u.update_command;
      if (changed) S.dismissedUpdate = '';
      if (S.tab !== 'graph') mountUpdateBanner();
      if (notify) {
        toast(u.update_available
          ? 'Update available: v' + u.current_version + ' → v' + u.latest_version
          : 'You are up to date (v' + (u.current_version || S.me.version || '') + ')');
      }
    } catch (e) {
      if (notify) toast('Could not check npm registry right now.', true);
    }
  }

  async function boot() {
    renderSkeleton();
    try {
      S.me = await api('GET', '/api/me');
      await refresh();
      S.loadErr = '';
      renderChrome();
      renderView();
      pollUpdate(false, false);
      if (!updateTimerId) updateTimerId = setInterval(() => pollUpdate(false, false), 15 * 60 * 1000);
    } catch (e) {
      if (e.auth) {
        const had = !!getToken();
        clearToken();
        showLogin(had ? 'Token rejected by this server. Run "agent-memvault token" locally, or check if MEMORY_TOKEN is overriding ~/.memvault/config.json.' : '');
        return;
      }
      S.loadErr = e.message || 'Unable to load workspace.';
      renderChrome();
      main.replaceChildren(h('div', { class: 'page' },
        h('div', { class: 'error-box', role: 'alert' },
          h('div', 0, h('b', 0, 'Workspace failed to load'), h('div', { class: 'sm muted' }, S.loadErr)),
          h('button', { onclick: boot }, 'Retry')
        )
      ));
    }
  }

  async function reload() {
    await refresh();
    if (S.tab === 'graph' && G.cv) {
      buildGraph();
      recDim();
      G.auto = false;
      kick(0.35);
      refreshStarCard();
      renderChrome();
    } else {
      renderChrome();
      renderView();
      pollUpdate(false, false);
    }
  }

  async function act(fn, okMsg) {
    try {
      await fn();
      if (okMsg) toast(okMsg);
      await reload();
    } catch (e) {
      toast(e.message, true);
    }
  }

  const pendCount = () => (S.pend.entries || []).length + (S.pend.sessions || []).length + (S.pend.approvals || []).length;

  function renderChrome() {
    const n = pendCount();
    $('#nav').replaceChildren(...NAV_DEFS.map(([id, label, ic]) =>
      h('button', {
        type: 'button',
        class: 'nav-item',
        'aria-current': S.tab === id ? 'page' : false,
        onclick: async () => {
          if (await maybeCloseSheet()) { S.tab = id; renderChrome(); renderView(); }
        }
      },
        icon(ic),
        h('span', { class: 'nav-label' }, label),
        id === 'review' && n ? h('span', { class: 'nav-count', 'aria-label': n + ' pending' }, String(n)) : null
      )
    ));
    const cur = NAV_DEFS.find(d => d[0] === S.tab);
    $('#page-title').textContent = cur ? cur[1] : 'MemVault';
    const who = S.me && S.me.email ? S.me.email : (getToken() ? 'Owner token' : 'Access session');
    $('#aside-foot').replaceChildren(
      h('div', { class: 'whoami' }, h('span', { class: 'whoami-dot' }), h('span', { class: 'whoami-text', title: who }, who)),
      getToken() ? h('button', { type: 'button', class: 'compact ghost', style: { justifyContent: 'flex-start' }, onclick: () => { clearToken(); location.reload(); } }, 'Lock session') : null
    );
  }

  function goTab(id, opts) {
    S.tab = id;
    if (opts && opts.memSub) S.memSub = opts.memSub;
    if (opts && opts.sysSub) S.sysSub = opts.sysSub;
    if (opts && opts.fProj !== undefined) S.fProj = opts.fProj;
    if (opts && opts.fStatus !== undefined) S.fStatus = opts.fStatus;
    renderChrome();
    renderView();
    main.scrollTop = 0;
  }

  function renderView() {
    cancelAnimationFrame(G.raf);
    G.raf = 0;
    if (G.ro) { try { G.ro.disconnect(); } catch (e) {} G.ro = null; }
    G.cv = null;
    G.wrap = null;
    G.card = null;
    G.emptyEl = null;
    G.anim = null;
    G.bgCv = null;
    ({
      overview: vOverview,
      memories: vMemories,
      graph: vGraph,
      review: vReview,
      access: vAccess,
      system: vSystem
    })[S.tab]();
    if (S.tab !== 'graph') mountUpdateBanner();
  }

  /* Drawer / Sheet with unsaved-changes guard */
  function openSheet(title, bodyNodes, footNodes, dirtyFn) {
    S.lastFocus = document.activeElement;
    S.dirtyCheck = dirtyFn || null;
    sheet.replaceChildren(
      h('div', { class: 'sheet-head' },
        h('h3', { id: 'sheet-title' }, title),
        h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': 'Close panel', onclick: () => maybeCloseSheet() }, icon('x'))
      ),
      h('div', { class: 'sheet-body' }, bodyNodes),
      footNodes ? h('div', { class: 'sheet-foot' }, footNodes) : null
    );
    sheet.hidden = false;
    sheetBg.classList.add('open');
    requestAnimationFrame(() => sheet.classList.add('open'));
    const focusable = sheet.querySelector('input,select,textarea,button');
    if (focusable) focusable.focus();
  }
  async function maybeCloseSheet(force) {
    if (sheet.hidden) return true;
    if (!force && S.dirtyCheck && S.dirtyCheck()) {
      const ok = await confirmModal({
        title: 'Discard unsaved changes?',
        description: 'You edited fields in this panel that have not been saved yet.',
        confirmLabel: 'Discard changes',
        cancelLabel: 'Keep editing',
        danger: true
      });
      if (!ok) return false;
    }
    S.dirtyCheck = null;
    S.linking = null;
    sheet.classList.remove('open');
    sheetBg.classList.remove('open');
    setTimeout(() => { if (!sheet.classList.contains('open')) sheet.hidden = true; }, 190);
    if (S.lastFocus && S.lastFocus.focus) S.lastFocus.focus();
    kick();
    return true;
  }
  sheetBg.onclick = () => maybeCloseSheet();

  function emptyState(title, desc, actionLabel, onAction) {
    return h('div', { class: 'empty' },
      icon('inbox'),
      h('h4', 0, title),
      h('p', 0, desc),
      actionLabel ? h('button', { type: 'button', class: 'primary compact', onclick: onAction }, actionLabel) : null
    );
  }

  function makeSwitch(checked, title, desc, onChange) {
    const inp = h('input', { type: 'checkbox', checked, onchange: e => onChange(e.target.checked) });
    return h('div', { class: 'switch-row' },
      h('div', 0, h('b', 0, title), desc ? h('span', 0, desc) : null),
      h('label', { class: 'switch', 'aria-label': title }, inp, h('span', { class: 'switch-track' }))
    );
  }

  async function downloadExport() {
    try {
      const hd = { 'x-requested-with': 'memvault-ui' };
      const t = getToken();
      if (t) hd.authorization = 'Bearer ' + t;
      const r = await fetch('/export', { headers: hd });
      if (!r.ok) throw new Error('Export failed (HTTP ' + r.status + ')');
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: 'memvault-export-' + new Date().toISOString().slice(0, 10) + '.json' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Export downloaded');
    } catch (e) { toast(e.message, true); }
  }

  async function downloadR2Backup(key) {
    try {
      const hd = { 'x-requested-with': 'memvault-ui' };
      const t = getToken();
      if (t) hd.authorization = 'Bearer ' + t;
      const r = await fetch('/api/backups/download?key=' + encodeURIComponent(key), { headers: hd });
      if (!r.ok) throw new Error('Download failed (HTTP ' + r.status + ')');
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: key.split('/').pop() || 'memvault-backup.json' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Backup downloaded');
    } catch (e) { toast(e.message, true); }
  }
  async function downloadLocalBackup(name) {
    try {
      const hd = { 'x-requested-with': 'memvault-ui' };
      const t = getToken();
      if (t) hd.authorization = 'Bearer ' + t;
      const r = await fetch('/api/local-backups/download?name=' + encodeURIComponent(name), { headers: hd });
      if (!r.ok) throw new Error('Download failed (HTTP ' + r.status + ')');
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Backup downloaded');
    } catch (e) { toast(e.message, true); }
  }

  /* ==================== OVERVIEW ==================== */
  function vOverview() {
    const activeNotes = S.entries.filter(e => e.status === 'active' && e.review === 'approved').length;
    const staleNotes = S.entries.filter(e => e.status === 'active' && e.review === 'approved' && isStale(e.updated_at)).length;
    const activeKeys = S.keys.filter(k => !k.revoked_at && !(k.expires_at && Date.parse(k.expires_at) < Date.now())).length;
    const oauthKeys = S.keys.filter(k => k.oauth && !k.revoked_at).length;
    const globalCount = S.entries.filter(e => e.scope === 'global' && e.status === 'active').length;
    const pendingN = pendCount();
    const mcpUrl = location.origin + '/mcp';
    const tgActive = S.tg && S.tg.configured && S.tg.chat_id_set && S.tg.settings.tg_enabled !== '0';

    const isLocalHost = /^https?:\\/\\/(127\\.0\\.0\\.1|localhost|\\[::1\\])(:\\d+)?\\b/i.test(location.origin);
    const remoteArgs = isLocalHost ? '' : ' --url ' + mcpUrl + ' --token YOUR_TOKEN';
    const agentPrompt = [
      'Please connect this coding tool to my MemVault MCP server.',
      '',
      'Server URL: ' + mcpUrl,
      isLocalHost
        ? 'Auth token: Run \`agent-memvault token --raw\` locally (or use a scoped \`amk_\` key if I paste one).'
        : 'Auth token: Ask me to provide my scoped \`amk_\` key (Access -> New key in ' + location.origin + '/app) or my MEMORY_TOKEN.',
      'Server name: memvault',
      '',
      'Steps:',
      '1. If running locally, check \`agent-memvault doctor\` first.',
      isLocalHost
        ? '2. Connect with \`agent-memvault connect all\` (or configure this specific tool with the exact Bearer header).'
        : '2. Connect this tool to ' + mcpUrl + ' with header \`Authorization: Bearer <TOKEN>\`.',
      '3. Verify by calling \`whoami\` and \`get_context\` for this repository.',
      '4. Do NOT echo my token back into logs, commits, or memory notes.'
    ].join('\\n');

    const snippets = {
      auto: {
        label: 'Auto (All)',
        desc: 'Detects and connects every installed CLI & IDE on your machine with zero manual file edits.',
        code: 'agent-memvault connect all' + remoteArgs
      },
      'claude-code': {
        label: 'Claude Code',
        desc: 'Replace YOUR_TOKEN with agent-memvault token --raw (local) or a scoped amk_ key from Access -> New key.',
        code: 'claude mcp add --transport http memvault ' + mcpUrl + ' --header "Authorization: Bearer YOUR_TOKEN"'
      },
      agy: {
        label: 'Antigravity',
        desc: 'Flags must come BEFORE memvault. Or run agent-memvault connect agy.',
        code: 'agy mcp add --type http --header "Authorization: Bearer YOUR_TOKEN" memvault ' + mcpUrl
      },
      opencode: {
        label: 'OpenCode',
        desc: 'Connect via CLI or run agent-memvault connect opencode to safely update opencode.json.',
        code: 'opencode mcp add memvault --url ' + mcpUrl + ' --header "Authorization: Bearer YOUR_TOKEN"'
      },
      codex: {
        label: 'Codex',
        desc: 'Writes ~/.codex/config.toml directly (no env var needed). Replace YOUR_TOKEN with your mv_ or amk_ token.',
        code: 'agent-memvault connect codex' + remoteArgs
      },
      cursor: {
        label: 'Cursor',
        desc: 'Merges ~/.cursor/mcp.json cleanly using the url field (add to mcpServers).',
        code: JSON.stringify({ mcpServers: { memvault: { url: mcpUrl, headers: { Authorization: 'Bearer YOUR_TOKEN' } } } }, null, 2)
      },
      windsurf: {
        label: 'Windsurf',
        desc: 'Merges ~/.codeium/windsurf/mcp_config.json cleanly using serverUrl.',
        code: JSON.stringify({ mcpServers: { memvault: { serverUrl: mcpUrl, headers: { Authorization: 'Bearer YOUR_TOKEN' } } } }, null, 2)
      },
      'claude-ai': {
        label: 'Web apps',
        desc: 'Claude.ai, ChatGPT & Lovable require HTTPS. Select OAuth 2.1 (no token pasting needed).',
        code: 'Server URL: ' + mcpUrl + '\\nAuth: OAuth 2.1 (PKCE + Dynamic Registration)\\nScope: memory'
      },
      prompt: {
        label: 'Agent prompt',
        desc: 'Paste this prompt into any AI coding agent so it connects MemVault for you automatically.',
        code: agentPrompt
      }
    };
    const cur = snippets[S.connTab] || snippets.auto;

    const projFilter = S.projQ.trim().toLowerCase();
    const allProjs = [
      { slug: 'global', name: 'Global rules & profile', status: 'active', n: globalCount, goal: 'Cross-project instructions, user preferences, and shared guardrails.' },
      ...S.projects
    ].filter(p => !projFilter || (p.name + ' ' + p.slug + ' ' + (p.goal || '')).toLowerCase().includes(projFilter));

    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'metrics' },
        h('button', { type: 'button', class: 'metric', onclick: () => goTab('memories', { memSub: 'notes', fProj: '', fStatus: 'active' }) },
          h('div', { class: 'metric-label' }, 'Active memories'),
          h('div', { class: 'metric-val' }, String(activeNotes)),
          h('div', { class: 'metric-sub' }, staleNotes ? staleNotes + ' older than 90 days' : S.entries.length + ' total stored')
        ),
        h('button', { type: 'button', class: 'metric', onclick: () => goTab('memories', { memSub: 'notes', fProj: 'global', fStatus: 'active' }) },
          h('div', { class: 'metric-label' }, 'Projects'),
          h('div', { class: 'metric-val' }, String(S.projects.length)),
          h('div', { class: 'metric-sub' }, globalCount + (globalCount === 1 ? ' global note' : ' global notes'))
        ),
        h('button', { type: 'button', class: 'metric', onclick: () => goTab('access') },
          h('div', { class: 'metric-label' }, 'Active keys'),
          h('div', { class: 'metric-val' }, String(activeKeys)),
          h('div', { class: 'metric-sub' }, oauthKeys + ' via OAuth')
        ),
        h('button', { type: 'button', class: 'metric', onclick: () => goTab('review') },
          h('div', { class: 'metric-label' }, 'Pending review'),
          h('div', { class: 'metric-val' + (pendingN ? ' warn' : '') }, String(pendingN)),
          h('div', { class: 'metric-sub' }, tgActive ? 'Telegram guard active' : 'Telegram guard off')
        )
      ),
      h('div', { class: 'cols-2' },
        h('section', { class: 'panel' },
          h('div', { class: 'panel-head' },
            h('h3', 0, 'Connect an MCP client'),
            h('span', { class: 'tag acc' }, 'OAuth 2.1 ready')
          ),
          h('div', { class: 'tabs', role: 'tablist', style: { marginBottom: '12px' } },
            Object.keys(snippets).map(k => h('button', {
              type: 'button', role: 'tab', 'aria-selected': S.connTab === k ? 'true' : 'false',
              onclick: () => { S.connTab = k; vOverview(); }
            }, snippets[k].label))
          ),
          h('p', { class: 'sm muted', style: { margin: '0 0 4px', maxWidth: '64ch' } }, cur.desc),
          h('pre', { class: 'code' }, cur.code),
          h('div', { class: 'actions', style: { marginTop: '12px' } },
            h('button', { type: 'button', class: 'primary compact', onclick: () => copy(cur.code, 'Copied') }, icon('copy'), 'Copy snippet'),
            h('button', { type: 'button', class: 'compact', onclick: () => copy(mcpUrl, 'MCP endpoint copied') }, 'Copy endpoint'),
            h('button', { type: 'button', class: 'compact', onclick: () => goTab('access') }, 'Mint scoped key')
          ),
          h('p', { class: 'xs muted', style: { margin: '12px 0 0', lineHeight: '1.55' } },
            h('b', 0, 'Need YOUR_TOKEN? '),
            'Mint a scoped ', h('code', { class: 'mono xs' }, 'amk_'), ' key in ', h('b', 0, 'Access → New key'),
            ', or run ', h('code', { class: 'mono xs' }, 'agent-memvault token'), ' for your local ', h('code', { class: 'mono xs' }, 'mv_'), ' owner token.'
          )
        ),
        h('section', { class: 'panel' },
          h('div', { class: 'panel-head' },
            h('h3', 0, 'Recent session handoffs'),
            h('button', { type: 'button', class: 'compact ghost', onclick: () => goTab('memories', { memSub: 'sessions' }) }, 'View all')
          ),
          S.sessions.length
            ? h('div', { class: 'stack', style: { gap: 0 } }, S.sessions.slice(0, 4).map((s, idx) =>
                h('div', {
                  style: { padding: '11px 0', borderTop: idx ? '1px solid var(--border)' : '0', cursor: 'pointer' },
                  onclick: () => openSessionEditor(s)
                },
                  h('div', { class: 'split', style: { marginBottom: '3px' } },
                    h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 } },
                      h('span', { class: 'mono', style: { fontWeight: 600, color: 'var(--fg)' } }, s.project),
                      h('span', { class: 'tag' }, s.agent)
                    ),
                    h('span', { class: 'xs subtle num' }, ago(s.created_at))
                  ),
                  h('div', { class: 'sm muted' }, clip(s.summary, 130))
                )
              ))
            : h('p', { class: 'sm muted', style: { margin: '4px 0 12px' } }, 'No session handoffs yet. Agents record these when wrapping up work with save_session.'),
          h('div', { class: 'actions', style: { marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border)' } },
            h('button', { type: 'button', class: 'compact', onclick: downloadExport }, 'Export JSON'),
            h('button', { type: 'button', class: 'compact', onclick: () => goTab('system', { sysSub: 'health' }) }, 'Health & backups')
          )
        )
      ),
      h('div', { class: 'section-head' },
        h('h3', 0, 'Projects'),
        h('div', { class: 'actions' },
          h('input', { type: 'search', value: S.projQ, placeholder: 'Filter projects…', style: { width: '210px', minHeight: '30px' }, oninput: e => { S.projQ = e.target.value; vOverview(); const inp = main.querySelector('input[type="search"]'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } } }),
          h('button', { type: 'button', class: 'compact', onclick: () => openProject(null) }, 'New project')
        )
      ),
      allProjs.length
        ? h('div', { class: 'cols-3' }, allProjs.slice(0, 15).map(p =>
            h('div', { class: 'proj-card', role: 'button', tabindex: '0', onclick: () => openProject(p.slug), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProject(p.slug); } } },
              h('div', { class: 'split' },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 } },
                  h('span', { class: 'dot', style: { background: pcol(p.slug) } }),
                  h('b', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, p.name)
                ),
                p.status !== 'active' ? h('span', { class: 'tag' }, p.status) : null
              ),
              h('div', { class: 'proj-goal' }, p.goal || 'No goal recorded yet.'),
              h('div', { class: 'split', style: { marginTop: 'auto', paddingTop: '6px' } },
                h('div', { class: 'meta-line' },
                  h('span', { class: 'mono xs' }, p.slug),
                  h('span', { class: 'xs num' }, p.n + (p.n === 1 ? ' note' : ' notes'))
                ),
                h('button', { type: 'button', class: 'compact ghost', onclick: ev => { ev.stopPropagation(); openNewMemory(p.slug); } }, 'Add note')
              )
            )
          ))
        : emptyState('No matching projects', 'Try clearing your filter or create a new project scope.', 'New project', () => openProject(null))
    ));
  }

  /* ==================== MEMORIES & SESSIONS ==================== */
  function vMemories() {
    const subTabs = h('div', { class: 'tabs', role: 'tablist' },
      h('button', { type: 'button', role: 'tab', 'aria-selected': S.memSub === 'notes' ? 'true' : 'false', onclick: () => { S.memSub = 'notes'; vMemories(); } }, 'Memories (' + S.entries.length + ')'),
      h('button', { type: 'button', role: 'tab', 'aria-selected': S.memSub === 'sessions' ? 'true' : 'false', onclick: () => { S.memSub = 'sessions'; vMemories(); } }, 'Sessions (' + S.sessions.length + ')')
    );

    if (S.memSub === 'sessions') {
      const rows = S.sessions.filter(s => !S.fProj || s.project === S.fProj);
      main.replaceChildren(h('div', { class: 'page' },
        h('div', { class: 'split', style: { marginBottom: '16px' } },
          subTabs,
          sel([{ v: '', l: 'All projects' }, { v: 'global', l: 'global' }, ...S.projects.map(p => ({ v: p.slug, l: p.name }))], S.fProj, e => { S.fProj = e.target.value; vMemories(); })
        ),
        rows.length
          ? h('div', { class: 'list' }, rows.map(s => {
              const comp = parseArr(s.completed);
              const next = parseArr(s.next_steps);
              return h('div', { class: 'list-row clickable', onclick: () => openSessionEditor(s) },
                h('div', { class: 'split', style: { marginBottom: '6px' } },
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                    h('span', { class: 'mono', style: { fontWeight: 600 } }, s.project),
                    h('span', { class: 'tag' }, s.agent),
                    s.review !== 'approved' ? h('span', { class: 'tag warn' }, s.review) : null
                  ),
                  h('div', { class: 'actions' },
                    h('span', { class: 'xs subtle num' }, ago(s.created_at)),
                    h('button', { type: 'button', class: 'compact danger', onclick: async ev => {
                      ev.stopPropagation();
                      const ok = await confirmModal({ title: 'Delete session #' + s.id + '?', description: 'This session handoff will be removed permanently.', confirmLabel: 'Delete permanently', danger: true });
                      if (ok) act(() => api('DELETE', '/api/sessions/' + s.id), 'Deleted session');
                    } }, 'Delete')
                  )
                ),
                h('div', { style: { maxWidth: '78ch', marginBottom: '6px' } }, s.summary),
                h('div', { class: 'meta-line' },
                  comp.length ? h('span', 0, comp.length + ' completed') : null,
                  next.length ? h('span', 0, next.length + ' next steps') : null
                )
              );
            }))
          : emptyState('No sessions found', 'When an agent finishes work and calls save_session, handoffs appear here for review and editing.')
      ));
      return;
    }

    const listHost = h('div');
    const bulkHost = h('div');
    const searchIn = h('input', { id: 'mem-search', type: 'search', class: 'grow', placeholder: 'Search titles, contents, tags, or projects…', value: S.q, oninput: e => { S.q = e.target.value; paint(); } });
    const fp = sel([{ v: '', l: 'All projects' }, { v: 'global', l: 'global' }, ...S.projects.map(p => ({ v: p.slug, l: p.name }))], S.fProj, e => { S.fProj = e.target.value; paint(); });
    const fk = sel([{ v: '', l: 'All kinds' }, ...KINDS.map(k => ({ v: k, l: k }))], S.fKind, e => { S.fKind = e.target.value; paint(); });
    const fs = sel([
      { v: 'active', l: 'Active' },
      { v: 'stale', l: 'Stale (>90d)' },
      { v: 'done', l: 'Done' },
      { v: 'archived', l: 'Archived' },
      { v: 'superseded', l: 'Superseded' },
      { v: 'all', l: 'All statuses' }
    ], S.fStatus, e => { S.fStatus = e.target.value; paint(); });
    const so = sel([{ v: 'updated', l: 'Newest first' }, { v: 'oldest', l: 'Oldest first' }, { v: 'title', l: 'Title A–Z' }], S.fSort, e => { S.fSort = e.target.value; paint(); });

    async function doBulk(action) {
      const ids = [...S.selIds];
      if (!ids.length) return;
      if (action === 'delete') {
        const ok = await confirmModal({
          title: 'Delete ' + ids.length + ' ' + (ids.length === 1 ? 'memory' : 'memories') + ' permanently?',
          description: 'Version history and vector embeddings for these notes will also be purged. This cannot be undone.',
          confirmLabel: 'Delete permanently',
          danger: true
        });
        if (!ok) return;
      }
      const labels = { done: 'Marked done', archive: 'Archived', restore: 'Restored', delete: 'Deleted' };
      act(async () => { await api('POST', '/api/entries/bulk', { action, ids }); S.selIds.clear(); }, (labels[action] || 'Updated') + ' ' + ids.length + ' note' + (ids.length === 1 ? '' : 's'));
    }

    function paint() {
      const q = S.q.trim().toLowerCase();
      let rows = S.entries.filter(e => {
        if (S.fProj && e.scope !== S.fProj) return false;
        if (S.fKind && e.kind !== S.fKind) return false;
        if (S.fStatus === 'stale') { if (e.status !== 'active' || !isStale(e.updated_at)) return false; }
        else if (S.fStatus !== 'all' && e.status !== S.fStatus) return false;
        if (q && !(e.title + ' ' + e.snip + ' ' + e.tags + ' ' + e.scope + ' ' + e.kind + ' ' + e.agent).toLowerCase().includes(q)) return false;
        return true;
      });
      if (S.fSort === 'oldest') rows.sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
      else if (S.fSort === 'title') rows.sort((a, b) => String(a.title).localeCompare(String(b.title)));
      else rows.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
      const shown = rows.slice(0, 400);

      if (S.selIds.size) {
        bulkHost.replaceChildren(h('div', { class: 'bulk-bar' },
          h('b', { class: 'num sm' }, S.selIds.size + ' selected'),
          h('button', { type: 'button', class: 'compact', onclick: () => doBulk('done') }, 'Mark done'),
          h('button', { type: 'button', class: 'compact', onclick: () => doBulk('archive') }, 'Archive'),
          h('button', { type: 'button', class: 'compact', onclick: () => doBulk('restore') }, 'Restore'),
          h('button', { type: 'button', class: 'compact danger', onclick: () => doBulk('delete') }, 'Delete permanently'),
          h('button', { type: 'button', class: 'compact ghost', style: { marginLeft: 'auto' }, onclick: () => { S.selIds.clear(); paint(); } }, 'Clear selection')
        ));
      } else bulkHost.replaceChildren();

      if (!shown.length) {
        const hasFilters = !!(q || S.fProj || S.fKind || S.fStatus !== 'active');
        listHost.replaceChildren(emptyState(
          hasFilters ? 'No memories match these filters' : 'No memories saved yet',
          hasFilters ? 'Adjust your search or status filter to see more notes.' : 'Create your first durable decision, constraint, or project rule.',
          hasFilters ? 'Clear filters' : 'New memory',
          hasFilters ? () => { S.q = ''; S.fProj = ''; S.fKind = ''; S.fStatus = 'active'; vMemories(); } : () => openNewMemory(S.fProj || undefined)
        ));
        return;
      }

      const allChecked = shown.every(r => S.selIds.has(r.id));
      const tableChildren = [
        h('div', { class: 'table-wrap' },
          h('table', 0,
            h('thead', 0, h('tr', 0,
              h('th', { style: { width: '36px' } }, h('input', { type: 'checkbox', 'aria-label': 'Select all visible memories', checked: allChecked, onchange: e => { if (e.target.checked) shown.forEach(r => S.selIds.add(r.id)); else S.selIds.clear(); paint(); } })),
              h('th', 0, 'Memory'),
              h('th', { class: 'hide-sm' }, 'Project'),
              h('th', { class: 'hide-sm' }, 'Kind'),
              h('th', { style: { textAlign: 'right' } }, 'Updated')
            )),
            h('tbody', 0, shown.map(e => h('tr', {
              class: 'clickable' + (S.selIds.has(e.id) ? ' selected' : ''),
              onclick: ev => { if (ev.target.type === 'checkbox') return; openNote(e.id); }
            },
              h('td', 0, h('input', { type: 'checkbox', 'aria-label': 'Select ' + e.title, checked: S.selIds.has(e.id), onchange: ev => { ev.target.checked ? S.selIds.add(e.id) : S.selIds.delete(e.id); paint(); } })),
              h('td', 0,
                h('div', { class: 'cell-title' },
                  h('span', 0, e.title),
                  e.pinned ? h('span', { class: 'tag acc' }, 'Pinned') : null,
                  e.visibility === 'private' ? h('span', { class: 'tag' }, 'Private') : null,
                  e.review !== 'approved' ? h('span', { class: 'tag warn' }, e.review) : null,
                  e.status !== 'active' ? h('span', { class: 'tag' }, e.status) : null,
                  e.status === 'active' && isStale(e.updated_at) ? h('span', { class: 'tag warn' }, 'Stale') : null
                ),
                h('div', { class: 'cell-sub' }, e.snip)
              ),
              h('td', { class: 'mono hide-sm', style: { whiteSpace: 'nowrap', color: 'var(--muted)' } }, e.scope),
              h('td', { class: 'hide-sm' }, h('span', { class: 'tag' }, e.kind)),
              h('td', { class: 'num subtle xs', style: { textAlign: 'right', whiteSpace: 'nowrap' } }, ago(e.updated_at))
            )))
          )
        )
      ];
      if (rows.length > shown.length) {
        tableChildren.push(h('p', { class: 'xs subtle', style: { marginTop: '8px' } }, 'Showing ' + shown.length + ' of ' + rows.length + ' matching memories. Narrow your filters to see the rest.'));
      }
      listHost.replaceChildren(...tableChildren);
    }

    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'split', style: { marginBottom: '14px' } },
        subTabs,
        h('span', { class: 'xs subtle num' }, S.entries.length + (S.entries.length === 1 ? ' memory stored' : ' memories stored'))
      ),
      h('div', { class: 'toolbar' },
        searchIn,
        h('div', { style: { minWidth: '150px' } }, fp),
        h('div', { style: { minWidth: '130px' } }, fk),
        h('div', { style: { minWidth: '135px' } }, fs),
        h('div', { style: { minWidth: '130px' } }, so)
      ),
      bulkHost,
      listHost
    ));
    paint();
  }

  /* ==================== NOTE / PROJECT / SESSION DRAWERS ==================== */
  async function openNote(id) {
    let d;
    try { d = await api('GET', '/api/entries/' + id); } catch (e) { return toast(e.message, true); }
    const e = d.entry;
    const f = {
      title: h('input', { value: e.title }),
      kind: sel(KINDS, e.kind),
      status: sel(ST, e.status),
      project: sel([...S.projects.map(p => p.slug), 'global'], e.scope),
      tags: h('input', { value: e.tags, placeholder: 'architecture, auth, sqlite' }),
      content: h('textarea', { rows: 10, value: e.content }),
      pin: h('input', { type: 'checkbox', checked: !!e.pinned }),
      priv: h('input', { type: 'checkbox', checked: e.visibility === 'private' })
    };
    const orig = () => ({
      t: e.title, k: e.kind, s: e.status, p: e.scope, tg: e.tags, c: e.content, pin: !!e.pinned, priv: e.visibility === 'private'
    });
    const isDirty = () => {
      const o = orig();
      return f.title.value !== o.t || f.kind.value !== o.k || f.status.value !== o.s ||
        f.project.value !== o.p || f.tags.value !== o.tg || f.content.value !== o.c ||
        f.pin.checked !== o.pin || f.priv.checked !== o.priv;
    };
    const errEl = h('div', { class: 'field-err', role: 'alert' });
    const lr = sel(RELS, 'relates_to');
    const save = async () => {
      if (!f.title.value.trim()) { errEl.textContent = 'Title is required.'; f.title.focus(); return; }
      if (!f.content.value.trim()) { errEl.textContent = 'Content is required.'; f.content.focus(); return; }
      errEl.textContent = '';
      try {
        await api('PATCH', '/api/entries/' + id, {
          title: f.title.value, content: f.content.value, kind: f.kind.value,
          status: f.status.value, project: f.project.value, tags: f.tags.value,
          pinned: f.pin.checked, visibility: f.priv.checked ? 'private' : 'normal',
          expected_version: e.version
        });
        toast('Saved changes');
        S.dirtyCheck = null;
        await reload();
        openNote(id);
      } catch (err) { errEl.textContent = err.message; toast(err.message, true); }
    };

    const body = [
      h('div', { class: 'meta-line', style: { marginBottom: '4px' } },
        h('span', { class: 'num' }, 'Version ' + e.version),
        h('span', 0, 'Author: ' + e.agent),
        h('span', { class: 'num' }, 'Updated ' + ago(e.updated_at)),
        e.review !== 'approved' ? h('span', { class: 'tag warn' }, e.review) : null
      ),
      h('label', { class: 'field-label' }, 'Title'), f.title,
      h('div', { class: 'cols-equal', style: { gap: '10px' } },
        h('div', 0, h('label', { class: 'field-label' }, 'Kind'), f.kind),
        h('div', 0, h('label', { class: 'field-label' }, 'Status'), f.status)
      ),
      h('div', { class: 'cols-equal', style: { gap: '10px' } },
        h('div', 0, h('label', { class: 'field-label' }, 'Project'), f.project),
        h('div', 0, h('label', { class: 'field-label' }, 'Tags'), f.tags)
      ),
      h('label', { class: 'field-label' }, 'Content'), f.content,
      h('div', { class: 'actions', style: { marginTop: '12px', gap: '18px' } },
        h('label', { class: 'check-row' }, f.pin, 'Pinned'),
        h('label', { class: 'check-row' }, f.priv, 'Private (hidden from agents)')
      ),
      errEl,
      e.review === 'pending' ? h('div', { class: 'actions', style: { marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border)' } },
        h('button', { type: 'button', class: 'primary compact', onclick: () => act(() => api('POST', '/api/pending/entry/' + id + '/approve'), 'Approved').then(() => openNote(id)) }, 'Approve'),
        h('button', { type: 'button', class: 'danger compact', onclick: () => act(() => api('POST', '/api/pending/entry/' + id + '/reject'), 'Rejected').then(() => maybeCloseSheet(true)) }, 'Reject')
      ) : null,
      S.tab === 'graph' ? h('div', { style: { marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border)' } },
        h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Create link'),
        h('div', { class: 'actions' },
          h('div', { style: { flex: 1 } }, lr),
          h('button', { type: 'button', class: 'compact', onclick: () => {
            S.linking = { src: id, rel: lr.value };
            sheet.classList.remove('open');
            sheetBg.classList.remove('open');
            setTimeout(() => { sheet.hidden = true; }, 190);
            closeStarCard(false);
            updateGraphBanner();
            kick();
          } }, 'Pick target node')
        )
      ) : null,
      d.links.length ? h('div', { style: { marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border)' } },
        h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Links (' + d.links.length + ')'),
        h('div', { class: 'stack', style: { gap: '6px' } }, d.links.map(l =>
          h('div', { class: 'split', style: { padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-sm)' } },
            h('span', { class: 'sm', style: { cursor: 'pointer', minWidth: 0 }, onclick: () => openNote(l.src === id ? l.dst : l.src) },
              h('span', { class: 'tag', style: { marginRight: '6px' } }, l.rel),
              clip(l.other_title, 34)
            ),
            h('button', { type: 'button', class: 'compact ghost danger', onclick: () => act(() => api('DELETE', '/api/links/' + l.id), 'Removed link').then(() => openNote(id)) }, 'Remove')
          )
        ))
      ) : null,
      d.versions.length ? h('details', { class: 'hist' },
        h('summary', 0, 'Version history (' + d.versions.length + ')'),
        h('div', { class: 'stack', style: { gap: '8px' } }, d.versions.map(v =>
          h('div', { style: { padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 'var(--r-sm)', background: 'var(--bg)' } },
            h('div', { class: 'split', style: { marginBottom: '4px' } },
              h('span', { class: 'xs muted num' }, 'Version ' + v.version + ' by ' + v.agent),
              h('span', { class: 'xs subtle num' }, ago(v.created_at))
            ),
            h('div', { style: { fontWeight: 600, fontSize: '13px', marginBottom: '4px' } }, v.title),
            h('pre', { class: 'code', style: { maxHeight: '110px', marginTop: 0 } }, clip(v.content, 400)),
            h('button', { type: 'button', class: 'compact', style: { marginTop: '8px' }, onclick: () => { f.title.value = v.title; f.content.value = v.content; toast('Loaded version ' + v.version + ' into editor'); } }, 'Load into editor')
          )
        ))
      ) : null
    ];

    const foot = [
      h('div', { class: 'actions' },
        e.status === 'archived'
          ? h('button', { type: 'button', class: 'compact', onclick: () => act(() => api('PATCH', '/api/entries/' + id, { status: 'active' }), 'Restored').then(() => openNote(id)) }, 'Restore')
          : h('button', { type: 'button', class: 'compact', onclick: () => act(() => api('PATCH', '/api/entries/' + id, { status: 'archived' }), 'Archived').then(() => openNote(id)) }, 'Archive'),
        h('button', { type: 'button', class: 'compact ghost', onclick: async () => {
          const ok = await confirmModal({
            title: 'Redact memory #' + id + '?',
            description: 'Scrubs content and deletes all previous version snapshots so personal data cannot linger in history.',
            confirmLabel: 'Redact and purge history',
            danger: true
          });
          if (ok) act(() => api('POST', '/api/entries/' + id + '/redact', { purge_history: true }), 'Redacted memory').then(() => openNote(id));
        } }, 'Redact'),
        h('button', { type: 'button', class: 'compact danger', onclick: async () => {
          const ok = await confirmModal({
            title: 'Delete memory #' + id + ' permanently?',
            description: 'Deletes the note, its links, version history, and vector embedding. This cannot be undone.',
            confirmLabel: 'Delete permanently',
            danger: true
          });
          if (ok) act(() => api('DELETE', '/api/entries/' + id), 'Deleted memory').then(() => maybeCloseSheet(true));
        } }, 'Delete')
      ),
      h('button', { type: 'button', class: 'primary', onclick: save }, 'Save changes')
    ];

    openSheet('Memory #' + e.id, body, foot, isDirty);
  }

  function openNewMemory(defaultProject) {
    const f = {
      project: sel([...S.projects.map(x => x.slug), 'global'], defaultProject || (S.projects[0] && S.projects[0].slug) || 'global'),
      kind: sel(KINDS, 'decision'),
      title: h('input', { placeholder: 'Concise summary of the decision or rule' }),
      tags: h('input', { placeholder: 'Optional comma-separated tags' }),
      content: h('textarea', { rows: 8, placeholder: 'Capture the decision, rationale, constraint, or lesson learned…' }),
      pin: h('input', { type: 'checkbox' }),
      priv: h('input', { type: 'checkbox' })
    };
    const errEl = h('div', { class: 'field-err', role: 'alert' });
    const isDirty = () => !!(f.title.value.trim() || f.content.value.trim());
    const save = async () => {
      if (!f.title.value.trim()) { errEl.textContent = 'Title is required.'; f.title.focus(); return; }
      if (!f.content.value.trim()) { errEl.textContent = 'Content is required.'; f.content.focus(); return; }
      errEl.textContent = '';
      try {
        await api('POST', '/api/entries', {
          project: f.project.value, kind: f.kind.value, title: f.title.value,
          content: f.content.value, tags: f.tags.value,
          pinned: f.pin.checked, visibility: f.priv.checked ? 'private' : 'normal'
        });
        toast('Saved memory');
        S.dirtyCheck = null;
        await maybeCloseSheet(true);
        await reload();
      } catch (err) { errEl.textContent = err.message; toast(err.message, true); }
    };
    openSheet('New memory', [
      h('div', { class: 'cols-equal', style: { gap: '10px' } },
        h('div', 0, h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Project'), f.project),
        h('div', 0, h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Kind'), f.kind)
      ),
      h('label', { class: 'field-label' }, 'Title'), f.title,
      h('label', { class: 'field-label' }, 'Tags'), f.tags,
      h('label', { class: 'field-label' }, 'Content'), f.content,
      h('div', { class: 'actions', style: { marginTop: '12px', gap: '18px' } },
        h('label', { class: 'check-row' }, f.pin, 'Pinned'),
        h('label', { class: 'check-row' }, f.priv, 'Private (hidden from agents)')
      ),
      errEl
    ], [
      h('button', { type: 'button', onclick: () => maybeCloseSheet() }, 'Cancel'),
      h('button', { type: 'button', class: 'primary', onclick: save }, 'Save memory')
    ], isDirty);
  }

  function openProject(slug) {
    if (slug === 'global') {
      openSheet('Global rules & profile', [
        h('p', { class: 'muted', style: { marginTop: 0 } }, 'Notes stored under global apply across every project unless a key has global notes disabled.'),
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'primary', onclick: () => openNewMemory('global') }, 'New memory'),
          h('button', { type: 'button', onclick: () => { maybeCloseSheet(true); goTab('memories', { memSub: 'notes', fProj: 'global', fStatus: 'active' }); } }, 'Browse global notes')
        )
      ]);
      return;
    }
    const p = slug ? S.projects.find(x => x.slug === slug) : null;
    const f = {
      slug: h('input', { value: p ? p.slug : '', placeholder: 'repo-or-folder-name', disabled: !!p }),
      name: h('input', { value: p ? p.name : '', placeholder: 'Human-friendly project name' }),
      goal: h('textarea', { rows: 3, value: p ? p.goal || '' : '', placeholder: 'What are we building in this project?' }),
      status: sel(PS, p ? p.status : 'active'),
      grp: h('input', { value: p ? p.grp || '' : '', placeholder: 'Optional group' }),
      aliases: h('input', { placeholder: 'Add aliases, comma separated' })
    };
    const errEl = h('div', { class: 'field-err', role: 'alert' });
    const save = async () => {
      if (!p && !f.slug.value.trim()) { errEl.textContent = 'Project slug is required.'; f.slug.focus(); return; }
      errEl.textContent = '';
      try {
        const body = {
          name: f.name.value, goal: f.goal.value, status: f.status.value, group: f.grp.value,
          aliases: f.aliases.value.split(',').map(x => x.trim()).filter(Boolean)
        };
        if (p) await api('PATCH', '/api/projects/' + p.slug, body);
        else { body.slug = f.slug.value; await api('POST', '/api/projects', body); }
        toast(p ? 'Saved changes' : 'Created project');
        await maybeCloseSheet(true);
        await reload();
      } catch (err) { errEl.textContent = err.message; toast(err.message, true); }
    };
    openSheet(p ? p.name : 'New project', [
      p ? h('div', { class: 'meta-line', style: { marginBottom: '12px' } }, h('span', { class: 'mono' }, p.slug), h('span', { class: 'num' }, p.n + (p.n === 1 ? ' note' : ' notes'))) : null,
      h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Slug'), f.slug,
      h('label', { class: 'field-label' }, 'Name'), f.name,
      h('label', { class: 'field-label' }, 'Goal'), f.goal,
      h('div', { class: 'cols-equal', style: { gap: '10px' } },
        h('div', 0, h('label', { class: 'field-label' }, 'Status'), f.status),
        h('div', 0, h('label', { class: 'field-label' }, 'Group'), f.grp)
      ),
      h('label', { class: 'field-label' }, 'Add aliases'), f.aliases,
      errEl
    ], [
      p ? h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'compact', onclick: () => openNewMemory(p.slug) }, 'New memory'),
        h('button', { type: 'button', class: 'compact ghost', onclick: () => { maybeCloseSheet(true); goTab('memories', { memSub: 'notes', fProj: p.slug, fStatus: 'active' }); } }, 'View notes')
      ) : h('button', { type: 'button', onclick: () => maybeCloseSheet(true) }, 'Cancel'),
      h('button', { type: 'button', class: 'primary', onclick: save }, p ? 'Save changes' : 'Create project')
    ]);
  }

  function openSessionEditor(s) {
    const f = {
      summary: h('textarea', { rows: 5, value: s.summary || '' }),
      completed: h('textarea', { rows: 4, value: parseArr(s.completed).join('\\n'), placeholder: 'One item per line' }),
      next: h('textarea', { rows: 4, value: parseArr(s.next_steps).join('\\n'), placeholder: 'One item per line' }),
      questions: h('textarea', { rows: 3, value: parseArr(s.open_questions).join('\\n'), placeholder: 'One item per line' })
    };
    const lines = el => el.value.split('\\n').map(x => x.trim()).filter(Boolean);
    const errEl = h('div', { class: 'field-err', role: 'alert' });
    const save = async () => {
      if (!f.summary.value.trim()) { errEl.textContent = 'Summary is required.'; return; }
      try {
        await api('PATCH', '/api/sessions/' + s.id, {
          summary: f.summary.value, completed: lines(f.completed),
          next_steps: lines(f.next), open_questions: lines(f.questions)
        });
        toast('Saved changes');
        await maybeCloseSheet(true);
        await reload();
      } catch (err) { errEl.textContent = err.message; toast(err.message, true); }
    };
    openSheet('Session #' + s.id, [
      h('div', { class: 'meta-line', style: { marginBottom: '12px' } },
        h('span', { class: 'mono' }, s.project),
        h('span', { class: 'tag' }, s.agent),
        h('span', { class: 'num' }, ago(s.created_at))
      ),
      h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Summary'), f.summary,
      h('label', { class: 'field-label' }, 'Completed (one per line)'), f.completed,
      h('label', { class: 'field-label' }, 'Next steps (one per line)'), f.next,
      h('label', { class: 'field-label' }, 'Open questions (one per line)'), f.questions,
      errEl
    ], [
      h('button', { type: 'button', class: 'danger compact', onclick: async () => {
        const ok = await confirmModal({ title: 'Delete session #' + s.id + '?', description: 'This session handoff will be removed permanently.', confirmLabel: 'Delete permanently', danger: true });
        if (ok) act(() => api('DELETE', '/api/sessions/' + s.id), 'Deleted session').then(() => maybeCloseSheet(true));
      } }, 'Delete'),
      h('button', { type: 'button', class: 'primary', onclick: save }, 'Save changes')
    ]);
  }

  /* ==================== KNOWLEDGE UNIVERSE (GLOWING STAR GRAPH) ==================== */
  const STAR_SPRITES = new Map();
  const hexRgb = hex => {
    const s = String(hex || '#DCE6FF').replace('#', '');
    const n = s.length === 3 ? s.split('').map(c => c + c).join('') : s.padEnd(6, 'F').slice(0, 6);
    const v = parseInt(n, 16);
    return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
  };
  function getStarSprite(hex, isSun) {
    const key = (isSun ? 's:' : 'e:') + hex;
    const hit = STAR_SPRITES.get(key);
    if (hit) return hit;
    const sz = isSun ? 128 : 64;
    const c = document.createElement('canvas');
    c.width = c.height = sz;
    const cx = c.getContext('2d'), m = sz / 2;
    const { r, g, b } = hexRgb(hex);
    const gr = cx.createRadialGradient(m, m, 0, m, m, m);
    if (isSun) {
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.11, 'rgba(255,252,245,0.98)');
      gr.addColorStop(0.24, 'rgba(' + r + ',' + g + ',' + b + ',0.78)');
      gr.addColorStop(0.46, 'rgba(' + r + ',' + g + ',' + b + ',0.25)');
      gr.addColorStop(0.76, 'rgba(' + r + ',' + g + ',' + b + ',0.06)');
      gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    } else {
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.15, 'rgba(255,254,250,0.95)');
      gr.addColorStop(0.30, 'rgba(' + r + ',' + g + ',' + b + ',0.72)');
      gr.addColorStop(0.56, 'rgba(' + r + ',' + g + ',' + b + ',0.20)');
      gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    }
    cx.fillStyle = gr;
    cx.fillRect(0, 0, sz, sz);
    if (isSun) {
      const spH = cx.createLinearGradient(0, m, sz, m);
      spH.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      spH.addColorStop(0.38, 'rgba(' + r + ',' + g + ',' + b + ',0.22)');
      spH.addColorStop(0.5, 'rgba(255,255,255,0.78)');
      spH.addColorStop(0.62, 'rgba(' + r + ',' + g + ',' + b + ',0.22)');
      spH.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      cx.fillStyle = spH;
      cx.fillRect(4, m - 0.9, sz - 8, 1.8);
      const spV = cx.createLinearGradient(m, 0, m, sz);
      spV.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      spV.addColorStop(0.38, 'rgba(' + r + ',' + g + ',' + b + ',0.22)');
      spV.addColorStop(0.5, 'rgba(255,255,255,0.78)');
      spV.addColorStop(0.62, 'rgba(' + r + ',' + g + ',' + b + ',0.22)');
      spV.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      cx.fillStyle = spV;
      cx.fillRect(m - 0.9, 4, 1.8, sz - 8);
    }
    STAR_SPRITES.set(key, c);
    return c;
  }
  function seededRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function ensureBackdrop(w, hh) {
    if (G.bgCv && G.bgW === w && G.bgH === hh) return;
    const c = document.createElement('canvas');
    c.width = w; c.height = hh;
    const cx = c.getContext('2d');
    const bg = cx.createRadialGradient(w * 0.5, hh * 0.44, 0, w * 0.5, hh * 0.5, Math.max(w, hh) * 0.78);
    bg.addColorStop(0, '#0C1428');
    bg.addColorStop(0.46, '#060B18');
    bg.addColorStop(1, '#03050C');
    cx.fillStyle = bg;
    cx.fillRect(0, 0, w, hh);
    // Subtle nebula washes baked once (zero per-frame blur cost!)
    const drawCloud = (px, py, rad, col) => {
      const ng = cx.createRadialGradient(w * px, hh * py, 0, w * px, hh * py, Math.max(w, hh) * rad);
      ng.addColorStop(0, col);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = ng;
      cx.fillRect(0, 0, w, hh);
    };
    drawCloud(0.24, 0.28, 0.46, 'rgba(58,88,162,0.16)');
    drawCloud(0.76, 0.70, 0.44, 'rgba(180,83,56,0.09)');
    drawCloud(0.68, 0.22, 0.34, 'rgba(46,120,122,0.09)');
    // Static distant dust stars baked once into the backdrop
    const rng = seededRng(20261220);
    const dustCount = G.lowSpec ? 95 : 155;
    for (let i = 0; i < dustCount; i++) {
      const sx = rng() * w, sy = rng() * hh;
      const sr = 0.5 + rng() * 1.05;
      const sa = 0.16 + rng() * 0.38;
      cx.fillStyle = 'rgba(218,230,255,' + sa.toFixed(3) + ')';
      cx.beginPath(); cx.arc(sx, sy, sr, 0, 6.283); cx.fill();
    }
    // Lightweight parallax foreground stars for subtle depth & gentle twinkle
    const twCount = G.lowSpec ? 34 : 58;
    const palette = ['#EAF2FF','#CFE0FF','#FFE6BD','#FFD1DC','#C8F5EE'];
    G.stars = [];
    for (let i = 0; i < twCount; i++) {
      G.stars.push({
        u: rng(), v: rng(),
        r: 0.75 + rng() * 1.35,
        depth: 0.04 + rng() * 0.10,
        phase: rng() * 6.283,
        speed: 0.0008 + rng() * 0.0014,
        base: 0.30 + rng() * 0.48,
        col: palette[Math.floor(rng() * palette.length)]
      });
    }
    G.bgCv = c; G.bgW = w; G.bgH = hh;
  }
  function motionActive() {
    return S.twinkle && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function entryVisible(e) {
    return !S.hideP.has(e.scope) && !S.hideK.has(e.kind) && e.review !== 'rejected' &&
      (S.arch || (e.status !== 'archived' && e.status !== 'superseded')) &&
      (S.pendOn || e.review === 'approved') && (S.priv || e.visibility !== 'private');
  }
  function buildGraph() {
    const old = new Map(G.nodes.map(n => [n.id, n]));
    const nodes = [], by = new Map();
    const mk = (n, nx, ny) => {
      const o = old.get(n.id);
      n.x = o ? o.x : nx; n.y = o ? o.y : ny; n.vx = 0; n.vy = 0;
      n.ph = o ? o.ph : ((hash(n.id) % 628) / 100);
      nodes.push(n); by.set(n.id, n); return n;
    };
    const pl = S.projects.filter(p => !S.hideP.has(p.slug)).map(p => ({ slug: p.slug, label: p.name, n: p.n }));
    if (S.entries.some(e => e.scope === 'global') && !S.hideP.has('global')) {
      pl.push({ slug: 'global', label: 'Global', n: S.entries.filter(e => e.scope === 'global').length });
    }
    pl.forEach((p, i) => {
      const a = (i / Math.max(1, pl.length)) * 6.283;
      const R = 132 * Math.sqrt(pl.length) + 74;
      mk({ id: 'p:' + p.slug, t: 'p', slug: p.slug, label: p.label, r: Math.min(22, 11 + Math.sqrt(p.n || 1) * 1.9), color: pcol(p.slug) }, Math.cos(a) * R, Math.sin(a) * R);
    });
    const edges = [];
    const adj = new Map();
    const addAdj = (u, v) => {
      let s = adj.get(u); if (!s) { s = new Set(); adj.set(u, s); } s.add(v);
      let s2 = adj.get(v); if (!s2) { s2 = new Set(); adj.set(v, s2); } s2.add(u);
    };
    for (const e of S.entries) {
      if (!entryVisible(e)) continue;
      const pn = by.get('p:' + e.scope);
      const ang = (hash('a:' + e.id) % 628) / 100;
      const dist = 62 + (hash('d:' + e.id) % 48);
      const n = mk({ id: 'e:' + e.id, t: 'e', e, r: e.pinned ? 8.2 : 6.0, color: KIND_COLOR[e.kind] || '#DCE6FF' }, (pn ? pn.x : 0) + Math.cos(ang) * dist, (pn ? pn.y : 0) + Math.sin(ang) * dist);
      if (pn) { edges.push({ a: n, b: pn, len: 68 + pn.r, k: 0.085, rel: 'in' }); addAdj(n.id, pn.id); }
    }
    for (const l of S.links) {
      const a = by.get('e:' + l.src), b = by.get('e:' + l.dst);
      if (a && b) { edges.push({ a, b, len: 108, k: 0.02, rel: l.rel }); addAdj(a.id, b.id); }
    }
    G.nodes = nodes; G.edges = edges; G.adj = adj; G.alpha = Math.max(G.alpha, 0.9);
    if (G.emptyEl) G.emptyEl.hidden = nodes.length > 0;
  }
  function tick() {
    const N = G.nodes, al = G.alpha, P = N.filter(n => n.t === 'p');
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      let dx = P[j].x - P[i].x, dy = P[j].y - P[i].y;
      const d2 = dx * dx + dy * dy + 1, d = Math.sqrt(d2);
      if (d < 720) { const f = (52000 / d2) * al; dx /= d; dy /= d; P[i].vx -= dx * f; P[i].vy -= dy * f; P[j].vx += dx * f; P[j].vy += dy * f; }
    }
    const cs = 50, g = new Map();
    for (const n of N) if (n.t === 'e') {
      const k = Math.floor(n.x / cs) + ',' + Math.floor(n.y / cs);
      (g.get(k) || g.set(k, []).get(k)).push(n);
    }
    for (const n of N) {
      if (n.t !== 'e') continue;
      const cx = Math.floor(n.x / cs), cy = Math.floor(n.y / cs);
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
        const c = g.get((cx + i) + ',' + (cy + j));
        if (!c) continue;
        for (const m of c) {
          if (m === n) continue;
          let dx = n.x - m.x, dy = n.y - m.y, d2 = dx * dx + dy * dy;
          if (d2 >= cs * cs) continue;
          if (d2 < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 0.5; }
          const d = Math.sqrt(d2), f = (cs - d) * 0.038;
          n.vx += (dx / d) * f; n.vy += (dy / d) * f;
        }
      }
    }
    for (const e of G.edges) {
      const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - e.len) * e.k * Math.max(al, 0.14), fx = (dx / d) * f, fy = (dy / d) * f, mb = e.rel === 'in' ? 0.12 : 1;
      e.a.vx += fx; e.a.vy += fy; e.b.vx -= fx * mb; e.b.vy -= fy * mb;
    }
    for (const n of N) {
      const gr = n.t === 'p' ? 0.0023 : 0.0006;
      n.vx -= n.x * gr; n.vy -= n.y * gr; n.vx *= 0.8; n.vy *= 0.8;
      if (n !== G.drag) { n.x += n.vx; n.y += n.vy; }
    }
    G.alpha *= 0.985;
  }
  function kick(a) {
    G.alpha = Math.max(G.alpha, a || 0);
    if (!G.raf && G.cv && !document.hidden) G.raf = requestAnimationFrame(graphLoop);
  }
  function graphLoop(ts) {
    G.raf = 0;
    if (!G.cv || document.hidden) return;
    let moving = false;
    for (let i = 0; i < 2 && G.alpha >= 0.02; i++) { tick(); moving = true; }
    if (G.anim) {
      const p = Math.min(1, (ts - G.anim.t0) / G.anim.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      G.T.x = G.anim.sx + (G.anim.tx - G.anim.sx) * ease;
      G.T.y = G.anim.sy + (G.anim.ty - G.anim.sy) * ease;
      G.T.k = G.anim.sk + (G.anim.tk - G.anim.sk) * ease;
      moving = true;
      if (p >= 1) G.anim = null;
    }
    const tw = motionActive();
    // Throttle ambient twinkle frames when idle (~22fps low-spec, ~30fps regular) so CPU stays tiny
    const minInterval = G.lowSpec ? 46 : 33;
    const shouldDraw = moving || !tw || (ts - G.lastTwinkle >= minInterval) || !G.lastTwinkle;
    if (shouldDraw) {
      G.lastTwinkle = ts || performance.now();
      drawGraph(G.lastTwinkle);
      if (!moving && G.auto) { G.auto = false; fitGraph(); }
    }
    if (moving || (tw && G.nodes.length > 0)) {
      G.raf = requestAnimationFrame(graphLoop);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(G.raf); G.raf = 0; }
    else if (S.tab === 'graph' && G.cv) kick();
  });
  function focusNode(n) {
    if (!n || !G.cv) return;
    const w = G.cv.clientWidth || 800, hh = G.cv.clientHeight || 600;
    const wide = w > 860;
    const targetOffsetX = wide ? -Math.min(165, w * 0.16) : 0;
    const targetOffsetY = wide ? 22 : -Math.min(125, hh * 0.20);
    const tk = Math.max(G.T.k, n.t === 'p' ? 0.95 : 1.15);
    const tx = targetOffsetX - n.x * tk;
    const ty = targetOffsetY - n.y * tk;
    G.auto = false;
    if (!motionActive()) { G.T = { x: tx, y: ty, k: tk }; G.anim = null; drawGraph(performance.now()); return; }
    G.anim = { t0: performance.now(), dur: 300, sx: G.T.x, sy: G.T.y, sk: G.T.k, tx, ty, tk };
    kick();
  }
  function fitGraph() {
    const ns = G.nodes;
    if (!ns.length || !G.cv) { if (G.cv) drawGraph(performance.now()); return; }
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const n of ns) { a = Math.min(a, n.x); b = Math.min(b, n.y); c = Math.max(c, n.x); d = Math.max(d, n.y); }
    const w = G.cv.clientWidth || 800, hh = G.cv.clientHeight || 600;
    const k = Math.min(2.1, Math.max(0.14, Math.min((w - 110) / (c - a + 100), (hh - 170) / (d - b + 110))));
    G.anim = null;
    G.T = { k, x: -((a + c) / 2) * k, y: -((b + d) / 2) * k + 18 };
    drawGraph(performance.now());
  }
  const keyCanRead = (key, scope) => {
    const l = scope === 'global' ? key.global_access : (key.grants[scope] !== undefined ? key.grants[scope] : key.grants['*']);
    return LV.indexOf(l || 'none') >= 1;
  };
  function recDim() {
    const q = S.q.trim().toLowerCase(), key = S.prev && S.keys.find(k => k.id === S.prev);
    let vis = 0; const hit = new Set();
    for (const n of G.nodes) if (n.t === 'e') {
      const e = n.e; let d = false;
      n.m = !!q && (e.title + ' ' + e.snip + ' ' + e.tags + ' ' + e.scope + ' ' + e.kind).toLowerCase().includes(q);
      if (q && !n.m) d = true;
      if (key) { if (e.review === 'approved' && e.visibility !== 'private' && e.status === 'active' && keyCanRead(key, e.scope)) vis++; else d = true; }
      n.dim = d; if (n.m) hit.add(e.scope);
    }
    for (const n of G.nodes) if (n.t === 'p') n.dim = (!!key && !keyCanRead(key, n.slug)) || (!!q && !hit.has(n.slug) && !n.label.toLowerCase().includes(q));
    if (G.info) {
      const noteN = G.nodes.filter(n => n.t === 'e').length;
      const parts = [noteN + (noteN === 1 ? ' star' : ' stars'), S.projects.length + ' constellations', S.links.length + ' links'];
      if (key) parts.push(vis + ' readable by ' + key.name);
      else parts.push('Click any star to read');
      if (S.trunc) parts.push('capped at 4000');
      G.info.textContent = parts.join('   ·   ');
    }
  }
  function drawGraph(nowTs) {
    const cv = G.cv; if (!cv) return;
    const w = cv.clientWidth, hh = cv.clientHeight;
    if (!w || !hh) return;
    const maxDpr = (G.lowSpec || G.nodes.length > 350) ? 1.25 : 1.75;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const pw = Math.round(w * dpr), ph = Math.round(hh * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    ensureBackdrop(w, hh);
    const x = cv.getContext('2d'), T = G.T;
    const t = nowTs || performance.now();
    const twOn = motionActive();
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 1. Pre-baked deep-space backdrop + nebula clouds + dust stars
    x.drawImage(G.bgCv, 0, 0, w, hh);
    // 2. Subtle parallax twinkling stars
    for (let i = 0; i < G.stars.length; i++) {
      const st = G.stars[i];
      let px = (st.u * w + T.x * st.depth) % w;
      let py = (st.v * hh + T.y * st.depth) % hh;
      if (px < 0) px += w;
      if (py < 0) py += hh;
      const tw = twOn ? (0.68 + 0.32 * Math.sin(t * st.speed + st.phase)) : 1;
      x.globalAlpha = st.base * tw;
      x.fillStyle = st.col;
      x.beginPath(); x.arc(px, py, st.r, 0, 6.283); x.fill();
    }
    x.globalAlpha = 1;

    // Focus neighborhood (selected star takes priority, else hovered star)
    const focusId = S.sel || (G.hover && G.hover.id) || null;
    const focusAdj = focusId ? G.adj.get(focusId) : null;
    const isNear = id => !focusId || id === focusId || (focusAdj && focusAdj.has(id));

    x.save();
    x.translate(w / 2 + T.x, hh / 2 + T.y);
    x.scale(T.k, T.k);

    // 3. Constellation filaments
    for (let i = 0; i < G.edges.length; i++) {
      const e = G.edges[i];
      const touches = focusId && (e.a.id === focusId || e.b.id === focusId);
      const dim = e.a.dim || e.b.dim || (focusId && !touches);
      if (e.rel === 'in') {
        x.globalAlpha = dim ? 0.04 : (touches ? 0.52 : 0.16);
        x.strokeStyle = touches ? '#9EC5FF' : '#95B2E6';
        x.lineWidth = (touches ? 1.35 : 0.85) / T.k;
        x.setLineDash([]);
      } else {
        x.globalAlpha = dim ? 0.06 : (touches ? 0.96 : 0.56);
        x.strokeStyle = REL_COLOR[e.rel] || '#8FA7D6';
        x.lineWidth = (touches ? 2.0 : 1.3) / T.k;
        x.setLineDash(e.rel === 'supersedes' ? [5 / T.k, 3.5 / T.k] : []);
      }
      x.beginPath(); x.moveTo(e.a.x, e.a.y); x.lineTo(e.b.x, e.b.y); x.stroke();
    }
    x.setLineDash([]);

    // 4. Glowing orbs / stars (pre-baked radial sprites + additive blending, zero shadowBlur!)
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < G.nodes.length; i++) {
      const n = G.nodes[i], e = n.e;
      const old = e && (e.status === 'archived' || e.status === 'superseded' || e.status === 'done');
      const isFocus = n.id === S.sel || n === G.hover || (S.linking && S.linking.src === (e && e.id));
      const near = isNear(n.id);
      const baseAlpha = n.dim ? 0.12 : (old ? 0.42 : (focusId && !near ? 0.28 : 1));
      const pulse = twOn ? (1 + 0.08 * Math.sin(t * 0.0018 + n.ph)) : 1;
      const boost = isFocus ? 1.38 : (n.m ? 1.24 : 1);
      const glowR = n.r * (n.t === 'p' ? 4.4 : 3.7) * pulse * boost;
      x.globalAlpha = Math.min(1, baseAlpha * (isFocus ? 1 : (n.t === 'p' ? 0.94 : 0.88)));
      const sprite = getStarSprite(n.color, n.t === 'p');
      x.drawImage(sprite, n.x - glowR, n.y - glowR, glowR * 2, glowR * 2);
    }
    x.globalCompositeOperation = 'source-over';

    // 5. Crisp solid cores, status halos, and readable labels
    x.textAlign = 'center';
    for (let i = 0; i < G.nodes.length; i++) {
      const n = G.nodes[i], e = n.e;
      const old = e && (e.status === 'archived' || e.status === 'superseded' || e.status === 'done');
      const isSel = n.id === S.sel;
      const isLinkSrc = S.linking && S.linking.src === (e && e.id);
      const isHov = n === G.hover;
      const near = isNear(n.id);
      x.globalAlpha = n.dim ? 0.14 : (old ? 0.45 : (focusId && !near ? 0.34 : 1));
      // Tiny luminous white-tinted star core
      x.fillStyle = isSel || isHov ? '#FFFFFF' : '#F4F8FF';
      const coreR = Math.max(2.1, n.r * (n.t === 'p' ? 0.48 : 0.44) * (isSel || isHov ? 1.2 : 1));
      x.beginPath(); x.arc(n.x, n.y, coreR, 0, 6.283); x.fill();

      const ring = (c, wd, gap, dash) => {
        x.strokeStyle = c; x.lineWidth = wd / T.k; x.setLineDash(dash ? [3.5 / T.k, 2.5 / T.k] : []);
        x.beginPath(); x.arc(n.x, n.y, n.r + gap / T.k, 0, 6.283); x.stroke(); x.setLineDash([]);
      };
      if (e) {
        if (e.review === 'pending') ring('#FFD166', 1.8, 4.5, true);
        if (e.visibility === 'private') ring('#C3B3FF', 1.5, 5.2, true);
        if (e.pinned) ring('#FFBE6B', 1.35, 3.2, false);
      }
      if (isSel || isLinkSrc) ring('#FFFFFF', 2.0, 7.5, false);
      else if (isHov) ring('#BFD6FF', 1.4, 6, false);

      const showLabel = n.t === 'p' || T.k > 1.05 || isSel || isHov || n.m || (focusId && focusAdj && focusAdj.has(n.id) && T.k > 0.45);
      if (showLabel && !n.dim && (!focusId || near)) {
        const txt = n.t === 'p' ? n.label : clip(e.title, 28);
        const fs = n.t === 'p' ? Math.max(11.5, 13 / T.k) : Math.max(10, 11 / T.k);
        x.font = (n.t === 'p' ? '600 ' : '500 ') + fs + 'px "DM Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
        x.lineWidth = 3.5 / T.k; x.strokeStyle = 'rgba(4,7,16,0.88)';
        const ly = n.y + n.r + (n.t === 'p' ? 16 : 14) / T.k;
        x.strokeText(txt, n.x, ly);
        x.fillStyle = isSel || isHov ? '#FFFFFF' : (n.t === 'p' ? '#EEF4FF' : '#CFE0FF');
        x.fillText(txt, n.x, ly);
      }
    }
    x.restore();
    x.globalAlpha = 1;
  }
  function hitNode(px, py) {
    const cv = G.cv, T = G.T, wx = (px - cv.clientWidth / 2 - T.x) / T.k, wy = (py - cv.clientHeight / 2 - T.y) / T.k, pad = 12 / T.k;
    let best = null, bd = 1e9;
    for (let i = G.nodes.length - 1; i >= 0; i--) {
      const n = G.nodes[i], d = Math.hypot(n.x - wx, n.y - wy) - n.r;
      if (d < pad && d < bd) { bd = d; best = n; }
    }
    return best;
  }
  function zoomAt(px, py, f) {
    const T = G.T, cx = G.cv.clientWidth / 2, cy = G.cv.clientHeight / 2, nk = Math.min(4, Math.max(0.08, T.k * f)), r = nk / T.k;
    G.anim = null;
    T.x = (px - cx) - (px - cx - T.x) * r; T.y = (py - cy) - (py - cy - T.y) * r; T.k = nk; kick();
  }
  function updateGraphBanner() {
    if (!G.banner) return;
    if (S.linking) {
      const relSel = sel(RELS, S.linking.rel, e => { S.linking.rel = e.target.value; });
      relSel.setAttribute('aria-label', 'Link relationship');
      relSel.style.cssText = 'width:auto;min-width:120px;min-height:28px;padding:2px 8px;font-size:12px;background:rgba(18,26,46,.95);color:#EAF0FF;border:1px solid rgba(255,190,107,.45);border-radius:6px';
      G.banner.hidden = false;
      G.banner.replaceChildren(
        h('span', 0, 'Link as'),
        relSel,
        h('span', 0, '— click a target star'),
        h('button', { type: 'button', class: 'compact', onclick: () => { S.linking = null; updateGraphBanner(); kick(); } }, 'Cancel')
      );
    } else G.banner.hidden = true;
  }
  function closeStarCard(clearSel) {
    G.cardReq++;
    if (G.card) { G.card.hidden = true; G.card.replaceChildren(); }
    if (G.wrap) G.wrap.classList.remove('has-card');
    if (clearSel) { S.sel = null; kick(); }
  }
  function refreshStarCard() {
    if (!S.sel || !G.card) return;
    if (S.sel.startsWith('e:')) {
      const id = parseInt(S.sel.slice(2), 10);
      if (S.entries.some(e => e.id === id)) showStarEntryCard(id);
      else closeStarCard(true);
    } else if (S.sel.startsWith('p:')) {
      const slug = S.sel.slice(2);
      if (slug === 'global' || S.projects.some(p => p.slug === slug)) showStarProjectCard(slug);
      else closeStarCard(true);
    }
  }
  function jumpToStar(id) {
    const n = G.nodes.find(x => x.id === 'e:' + id);
    if (!n) { openNote(id); return; }
    S.sel = n.id;
    focusNode(n);
    showStarEntryCard(id);
  }
  async function showStarEntryCard(id) {
    if (!G.card) return;
    const summary = S.entries.find(x => x.id === id);
    if (!summary) return closeStarCard(true);
    const reqId = ++G.cardReq;
    const paint = (e, links) => {
      const tags = String(e.tags || '').split(',').map(t => t.trim()).filter(Boolean);
      const col = KIND_COLOR[e.kind] || '#DCE6FF';
      const contentText = e.content !== undefined ? e.content : (e.snip || '');
      G.card.replaceChildren(
        h('div', { class: 'star-card-head' },
          h('div', { style: { minWidth: 0, flex: 1 } },
            h('div', { class: 'star-card-kicker' },
              h('span', { class: 'dot', style: { background: col, width: '8px', height: '8px' } }),
              h('span', 0, e.kind),
              h('span', { style: { opacity: .45 } }, '·'),
              h('span', { class: 'mono', style: { color: '#C5D6F7' } }, e.scope),
              e.pinned ? h('span', { class: 'star-chip pin' }, 'Pinned') : null,
              e.visibility === 'private' ? h('span', { class: 'star-chip priv' }, 'Private') : null,
              e.review !== 'approved' ? h('span', { class: 'star-chip warn' }, e.review) : null,
              e.status !== 'active' ? h('span', { class: 'star-chip' }, e.status) : null
            ),
            h('h3', { class: 'star-card-title' }, e.title)
          ),
          h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': 'Close memory card', onclick: () => closeStarCard(true) }, icon('x'))
        ),
        h('div', { class: 'star-card-body' },
          h('p', { class: 'star-card-content' }, contentText || (e.content === undefined ? 'Loading full memory…' : 'Empty note.')),
          tags.length ? h('div', { class: 'star-card-tags' }, tags.map(t => h('span', { class: 'star-chip' }, '#' + t))) : null,
          h('div', { class: 'star-card-meta' },
            h('span', { class: 'num' }, '#' + e.id),
            e.version ? h('span', { class: 'num' }, 'v' + e.version) : null,
            e.agent ? h('span', 0, 'by ' + e.agent) : null,
            h('span', { class: 'num' }, 'Updated ' + ago(e.updated_at))
          ),
          links && links.length ? h('div', { class: 'star-links' },
            h('div', { class: 'star-links-lbl' }, 'Connected stars (' + links.length + ')'),
            links.slice(0, 8).map(l => h('button', {
              type: 'button', class: 'star-link-btn',
              onclick: () => jumpToStar(l.src === id ? l.dst : l.src)
            },
              h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, l.other_title),
              h('span', { class: 'star-link-rel' }, l.rel)
            ))
          ) : null
        ),
        h('div', { class: 'star-card-foot' },
          h('button', { type: 'button', class: 'primary compact', onclick: () => openNote(id) }, 'Edit'),
          h('button', { type: 'button', class: 'compact', onclick: () => copy(contentText, 'Memory content copied') }, icon('copy'), 'Copy'),
          h('button', { type: 'button', class: 'compact', onclick: () => {
            S.linking = { src: id, rel: 'relates_to' };
            closeStarCard(false);
            updateGraphBanner();
            kick();
          } }, 'Link star'),
          e.review === 'pending' ? [
            h('button', { type: 'button', class: 'compact', onclick: () => act(() => api('POST', '/api/pending/entry/' + id + '/approve'), 'Approved').then(() => showStarEntryCard(id)) }, 'Approve'),
            h('button', { type: 'button', class: 'danger compact', onclick: () => act(() => api('POST', '/api/pending/entry/' + id + '/reject'), 'Rejected').then(() => closeStarCard(true)) }, 'Reject')
          ] : null
        )
      );
      G.card.hidden = false;
      if (G.wrap) G.wrap.classList.add('has-card');
    };
    paint(summary, null);
    try {
      const d = await api('GET', '/api/entries/' + id);
      if (reqId !== G.cardReq || !G.card) return;
      paint(d.entry, d.links || []);
    } catch (err) {
      if (reqId === G.cardReq) toast(err.message, true);
    }
  }
  function showStarProjectCard(slug) {
    if (!G.card) return;
    G.cardReq++;
    const p = slug === 'global'
      ? { slug: 'global', name: 'Global rules & profile', status: 'active', goal: 'Cross-project instructions, user preferences, and shared guardrails.', n: S.entries.filter(e => e.scope === 'global').length }
      : S.projects.find(x => x.slug === slug);
    if (!p) return closeStarCard(true);
    const col = pcol(slug);
    const members = S.entries.filter(e => e.scope === slug && entryVisible(e)).slice(0, 8);
    G.card.replaceChildren(
      h('div', { class: 'star-card-head' },
        h('div', { style: { minWidth: 0, flex: 1 } },
          h('div', { class: 'star-card-kicker' },
            h('span', { class: 'dot', style: { background: col, width: '9px', height: '9px' } }),
            h('span', 0, 'constellation'),
            h('span', { style: { opacity: .45 } }, '·'),
            h('span', { class: 'mono', style: { color: '#C5D6F7' } }, p.slug),
            p.status !== 'active' ? h('span', { class: 'star-chip' }, p.status) : null
          ),
          h('h3', { class: 'star-card-title' }, p.name)
        ),
        h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': 'Close project card', onclick: () => closeStarCard(true) }, icon('x'))
      ),
      h('div', { class: 'star-card-body' },
        h('p', { class: 'star-card-content' }, p.goal || 'No goal recorded yet for this project constellation.'),
        h('div', { class: 'star-card-meta' },
          h('span', { class: 'num' }, (p.n || members.length) + ((p.n || members.length) === 1 ? ' memory star' : ' memory stars'))
        ),
        members.length ? h('div', { class: 'star-links' },
          h('div', { class: 'star-links-lbl' }, 'Stars in this constellation'),
          members.map(m => h('button', { type: 'button', class: 'star-link-btn', onclick: () => jumpToStar(m.id) },
            h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '7px', minWidth: 0 } },
              h('span', { class: 'dot', style: { background: KIND_COLOR[m.kind] || '#DCE6FF' } }),
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, m.title)
            ),
            h('span', { class: 'star-link-rel' }, m.kind)
          ))
        ) : null
      ),
      h('div', { class: 'star-card-foot' },
        h('button', { type: 'button', class: 'primary compact', onclick: () => openNewMemory(slug) }, 'New memory'),
        h('button', { type: 'button', class: 'compact', onclick: () => openProject(slug) }, 'Edit project'),
        h('button', { type: 'button', class: 'compact ghost', onclick: () => { closeStarCard(true); goTab('memories', { memSub: 'notes', fProj: slug, fStatus: 'active' }); } }, 'List view')
      )
    );
    G.card.hidden = false;
    if (G.wrap) G.wrap.classList.add('has-card');
  }
  function bindGraph(cv) {
    const P = new Map(); let dr = null, pn = null;
    const pt = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      const p = pt(e); P.set(e.pointerId, p);
      if (P.size === 1) { G.anim = null; dr = { n: hitNode(p.x, p.y), sx: p.x, sy: p.y, tx: G.T.x, ty: G.T.y, mv: false }; }
      else if (P.size === 2) { const [a, b] = [...P.values()]; pn = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: G.T.k }; dr = null; }
    });
    cv.addEventListener('pointermove', e => {
      const p = pt(e);
      if (!P.has(e.pointerId)) {
        const n = hitNode(p.x, p.y);
        if (n !== G.hover) { G.hover = n; cv.style.cursor = n ? 'pointer' : 'grab'; kick(); }
        return;
      }
      P.set(e.pointerId, p);
      if (pn && P.size === 2) { const [a, b] = [...P.values()]; zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (pn.k * (Math.hypot(a.x - b.x, a.y - b.y) / pn.d)) / G.T.k); G.auto = false; return; }
      if (!dr) return;
      if (Math.hypot(p.x - dr.sx, p.y - dr.sy) > 5) dr.mv = true;
      if (!dr.mv) return;
      if (dr.n) {
        const T = G.T; dr.n.x = (p.x - cv.clientWidth / 2 - T.x) / T.k; dr.n.y = (p.y - cv.clientHeight / 2 - T.y) / T.k;
        dr.n.vx = dr.n.vy = 0; G.drag = dr.n; kick(0.32);
      } else { G.T.x = dr.tx + p.x - dr.sx; G.T.y = dr.ty + p.y - dr.sy; G.auto = false; kick(); }
    });
    cv.addEventListener('pointerup', e => {
      const was = P.delete(e.pointerId); if (P.size < 2) pn = null; G.drag = null;
      if (!was || !dr || P.size) return;
      const d = dr; dr = null;
      if (!d.mv) pickNode(d.n);
    });
    cv.addEventListener('pointercancel', e => { P.delete(e.pointerId); dr = null; pn = null; G.drag = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); const p = pt(e); zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0014)); G.auto = false; }, { passive: false });
  }
  async function pickNode(n) {
    if (S.linking) {
      if (n && n.t === 'e' && n.e.id !== S.linking.src) {
        const l = S.linking; S.linking = null; updateGraphBanner();
        try {
          await api('POST', '/api/links', { src: l.src, dst: n.e.id, rel: l.rel });
          toast('Linked stars');
          await reload();
          S.sel = 'e:' + l.src;
          showStarEntryCard(l.src);
          kick();
        } catch (e) { toast(e.message, true); }
      } else { S.linking = null; updateGraphBanner(); toast('Link cancelled'); kick(); }
      return;
    }
    if (!n) { closeStarCard(true); return; }
    S.sel = n.id;
    focusNode(n);
    n.t === 'p' ? showStarProjectCard(n.slug) : showStarEntryCard(n.e.id);
  }
  function openGraphFilters() {
    const mk = (set, key, labelNode) => h('label', { class: 'check-row', style: { padding: '3px 0' } },
      h('input', { type: 'checkbox', checked: !set.has(key), onchange: e => { e.target.checked ? set.delete(key) : set.add(key); buildGraph(); recDim(); kick(0.45); } }),
      labelNode
    );
    const tg = (k, label) => h('label', { class: 'check-row', style: { padding: '3px 0' } },
      h('input', { type: 'checkbox', checked: S[k], onchange: e => { S[k] = e.target.checked; buildGraph(); recDim(); kick(0.45); } }),
      label
    );
    openSheet('Universe filters', [
      h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Display'),
      h('div', { class: 'panel', style: { padding: '10px 14px' } },
        h('label', { class: 'check-row', style: { padding: '3px 0' } },
          h('input', { type: 'checkbox', checked: S.twinkle, onchange: e => { S.twinkle = e.target.checked; kick(); } }),
          'Gentle star twinkle & smooth glide'
        ),
        tg('arch', 'Archived and superseded stars'),
        tg('pendOn', 'Pending review'),
        tg('priv', 'Private memories')
      ),
      h('label', { class: 'field-label' }, 'Constellations (projects)'),
      h('div', { class: 'panel', style: { padding: '10px 14px' } }, [...S.projects.map(p => p.slug), 'global'].map(s => mk(S.hideP, s, h('span', { class: 'mono' }, s)))),
      h('label', { class: 'field-label' }, 'Star spectral colors (kinds)'),
      h('div', { class: 'panel', style: { padding: '10px 14px' } }, KINDS.map(k => mk(S.hideK, k, h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '7px' } }, h('span', { class: 'dot', style: { background: KIND_COLOR[k] } }), k)))),
      h('p', { class: 'xs muted', style: { marginTop: '14px' } }, 'Gold ring marks pinned stars. Dashed amber ring marks pending review. Dashed lavender ring marks private memories.')
    ]);
  }
  function vGraph() {
    const cv = h('canvas', { 'aria-label': 'Interactive memory star universe' });
    const card = h('div', { class: 'star-card', hidden: true, role: 'region', 'aria-label': 'Selected memory content' });
    const emptyEl = h('div', { class: 'star-empty-hint', hidden: true },
      h('h4', 0, 'Your universe is quiet'),
      h('p', 0, 'Save a memory or clear your filters to watch new stars light up here.')
    );
    G.cv = cv;
    G.card = card;
    G.emptyEl = emptyEl;
    G.info = h('div', { class: 'graph-info' });
    G.banner = h('div', { class: 'graph-banner', hidden: true });
    const bar = h('div', { class: 'graph-bar' },
      h('input', { type: 'search', placeholder: 'Find a star…', value: S.q, oninput: e => { S.q = e.target.value; recDim(); kick(); } }),
      sel([{ v: '', l: 'View as: owner' }, ...S.keys.filter(k => !k.revoked_at).map(k => ({ v: k.id, l: 'View as: ' + k.name }))], S.prev, e => { S.prev = e.target.value; recDim(); kick(); }),
      h('button', { type: 'button', class: 'compact', onclick: openGraphFilters }, 'Filters'),
      h('button', { type: 'button', class: 'compact', 'aria-label': 'Zoom in', onclick: () => { if (G.cv) zoomAt(G.cv.clientWidth / 2, G.cv.clientHeight / 2, 1.25); } }, '+'),
      h('button', { type: 'button', class: 'compact', 'aria-label': 'Zoom out', onclick: () => { if (G.cv) zoomAt(G.cv.clientWidth / 2, G.cv.clientHeight / 2, 0.8); } }, '−'),
      h('button', { type: 'button', class: 'compact', onclick: () => { G.auto = false; fitGraph(); } }, 'Fit')
    );
    const wrap = h('div', { class: 'graph-wrap' }, cv, emptyEl, bar, G.banner, G.info, card);
    G.wrap = wrap;
    main.replaceChildren(wrap);
    updateGraphBanner();
    bindGraph(cv);
    G.auto = true;
    buildGraph();
    recDim();
    fitGraph();
    kick(1);
    if (S.sel) refreshStarCard();
    if (window.ResizeObserver) {
      G.ro = new ResizeObserver(() => kick());
      G.ro.observe(cv);
    }
  }

  /* ==================== REVIEW QUEUE ==================== */
  function vReview() {
    const E = S.pend.entries || [], Ss = S.pend.sessions || [], A = S.pend.approvals || [];
    const decide = (t, id, a) => act(() => api('POST', '/api/pending/' + t + '/' + id + '/' + a), a === 'approve' ? 'Approved' : 'Rejected');
    const decideApproval = (id, a) => act(() => api('POST', '/api/approvals/' + id + '/' + a), a === 'deny' ? 'Denied request' : 'Approved request');
    const total = E.length + Ss.length + A.length;
    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'page-head' },
        h('div', 0,
          h('h2', 0, 'Review queue'),
          h('p', 0, 'Approve or reject agent proposals, global writes, PII-flagged notes, and escalated permission requests.')
        ),
        h('span', { class: 'tag ' + (total ? 'warn' : 'ok') }, total ? total + ' waiting' : 'Queue clear')
      ),
      !total ? emptyState('Nothing awaiting review', 'When an agent with propose access writes a note, touches global memory, or triggers PII protection, items appear here.') : null,
      A.length ? [
        h('div', { class: 'section-head', style: { marginTop: 0 } }, h('h3', 0, 'Permission escalations (' + A.length + ')')),
        h('div', { class: 'list' }, A.map(a => h('div', { class: 'list-row' },
          h('div', { class: 'split', style: { marginBottom: '6px' } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
              h('b', 0, a.title), h('span', { class: 'tag warn' }, a.kind.replace(/_/g, ' '))
            ),
            h('span', { class: 'xs subtle num' }, ago(a.created_at))
          ),
          a.detail ? h('p', { class: 'sm muted', style: { margin: '0 0 10px' } }, a.detail) : null,
          h('div', { class: 'actions' },
            a.kind === 'create_project'
              ? [
                  h('button', { type: 'button', class: 'primary compact', onclick: () => decideApproval(a.id, 'once') }, 'Allow once'),
                  h('button', { type: 'button', class: 'compact', onclick: () => decideApproval(a.id, 'grant') }, 'Grant key and create')
                ]
              : h('button', { type: 'button', class: 'primary compact', onclick: () => decideApproval(a.id, 'approve') }, 'Approve'),
            h('button', { type: 'button', class: 'danger compact', onclick: () => decideApproval(a.id, 'deny') }, 'Deny')
          )
        )))
      ] : null,
      E.length ? [
        h('div', { class: 'section-head' }, h('h3', 0, 'Proposed memories (' + E.length + ')')),
        h('div', { class: 'list' }, E.map(e => h('div', { class: 'list-row' },
          h('div', { class: 'split', style: { marginBottom: '6px' } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
              h('b', 0, e.title),
              h('span', { class: 'mono xs muted' }, e.scope),
              h('span', { class: 'tag' }, e.kind),
              e.flagged_reason ? h('span', { class: 'tag warn' }, e.flagged_reason) : null
            ),
            h('span', { class: 'xs subtle num' }, e.agent + ', ' + ago(e.created_at))
          ),
          h('pre', { class: 'code', style: { marginBottom: '10px', maxHeight: '160px' } }, e.content),
          h('div', { class: 'actions' },
            h('button', { type: 'button', class: 'primary compact', onclick: () => decide('entry', e.id, 'approve') }, 'Approve'),
            h('button', { type: 'button', class: 'compact', onclick: () => openNote(e.id) }, 'Edit'),
            h('button', { type: 'button', class: 'danger compact', onclick: () => decide('entry', e.id, 'reject') }, 'Reject')
          )
        )))
      ] : null,
      Ss.length ? [
        h('div', { class: 'section-head' }, h('h3', 0, 'Proposed sessions (' + Ss.length + ')')),
        h('div', { class: 'list' }, Ss.map(s => h('div', { class: 'list-row' },
          h('div', { class: 'split', style: { marginBottom: '6px' } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
              h('b', 0, 'Session in ' + s.project),
              h('span', { class: 'tag' }, s.agent),
              s.flagged_reason ? h('span', { class: 'tag warn' }, s.flagged_reason) : null
            ),
            h('span', { class: 'xs subtle num' }, ago(s.created_at))
          ),
          h('pre', { class: 'code', style: { marginBottom: '10px', maxHeight: '140px' } }, s.summary),
          h('div', { class: 'actions' },
            h('button', { type: 'button', class: 'primary compact', onclick: () => decide('session', s.id, 'approve') }, 'Approve'),
            h('button', { type: 'button', class: 'danger compact', onclick: () => decide('session', s.id, 'reject') }, 'Reject')
          )
        )))
      ] : null
    ));
  }

  /* ==================== ACCESS & TELEGRAM ==================== */
  function keyStatusTag(k) {
    if (k.revoked_at) return h('span', { class: 'tag bad' }, 'Revoked');
    if (k.expires_at && Date.parse(k.expires_at) < Date.now()) return h('span', { class: 'tag bad' }, 'Expired');
    return h('span', { class: 'tag ok' }, 'Active');
  }
  function vAccess() {
    const tg = S.tg || { mode: 'none', configured: false, chat_id_set: false, settings: {} };
    const st = tg.settings || {};
    const chatIn = h('input', { value: st.tg_chat_id || '', placeholder: tg.chat_id_env ? 'Set via TELEGRAM_CHAT_ID secret' : 'Numeric chat ID (send /id to bot)', disabled: !!tg.chat_id_env });
    const relayIn = h('input', { value: tg.relay_url || st.tg_relay_url || '', placeholder: tg.relay_env ? 'Set via TELEGRAM_RELAY_URL' : 'https://memvault-telegram-relay.denver-bim.workers.dev', disabled: !!tg.relay_env });
    const botTokIn = h('input', { type: 'password', autocomplete: 'off', placeholder: tg.token_env ? 'Set via TELEGRAM_BOT_TOKEN' : 'Optional: own @BotFather token (local long-polling)', disabled: !!tg.token_env });
    const saveTg = patch => act(() => api('POST', '/api/telegram', patch), 'Saved settings');

    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'section-head', style: { marginTop: 0 } },
        h('div', 0,
          h('h3', 0, 'API keys & OAuth connections'),
          h('div', { class: 'sm muted' }, 'Grant the narrowest access each agent needs. Revoking a key disconnects active tokens immediately.')
        ),
        h('button', { type: 'button', class: 'primary compact', onclick: () => openKey(null) }, 'New key')
      ),
      S.keys.length
        ? h('div', { class: 'list' }, S.keys.map(k => {
            const grantEntries = Object.keys(k.grants || {});
            const isBroad = k.grants['*'] === 'write' || k.global_access === 'write';
            return h('div', { class: 'list-row' },
              h('div', { class: 'split', style: { marginBottom: '6px' } },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                  h('b', 0, k.name),
                  keyStatusTag(k),
                  k.oauth ? h('span', { class: 'tag acc' }, 'OAuth') : null,
                  isBroad ? h('span', { class: 'tag warn' }, 'Broad write') : null
                ),
                h('span', { class: 'xs subtle num' }, 'Last used ' + (k.last_used_at ? ago(k.last_used_at) : 'never') + (k.expires_at ? ', expires ' + k.expires_at.slice(0, 10) : ''))
              ),
              h('div', { class: 'meta-line', style: { marginBottom: '10px' } },
                h('span', { class: 'mono xs' }, k.id + (k.token_hint ? ' ' + k.token_hint : '')),
                h('span', 0, 'Global: ' + k.global_access),
                h('span', 0, 'Pack: ' + k.pack),
                grantEntries.length ? h('span', { class: 'mono xs' }, grantEntries.map(p => p + ':' + k.grants[p]).join(', ')) : h('span', 0, 'No project grants'),
                k.skip_global ? h('span', 0, 'Skips global context') : null,
                k.can_create_projects ? h('span', 0, 'Can create projects') : null
              ),
              h('div', { class: 'actions' },
                h('button', { type: 'button', class: 'compact', onclick: () => openKey(k) }, 'Edit access'),
                h('button', { type: 'button', class: 'compact', onclick: () => openPreview(k) }, 'Preview context'),
                k.revoked_at ? null : h('button', { type: 'button', class: 'compact danger', onclick: async () => {
                  const ok = await confirmModal({
                    title: 'Revoke "' + k.name + '"?',
                    description: 'Any agent or OAuth app using this key will lose access immediately.',
                    confirmLabel: 'Revoke key',
                    danger: true
                  });
                  if (ok) act(() => api('POST', '/api/keys/' + k.id + '/revoke'), 'Revoked key');
                } }, 'Revoke')
              )
            );
          }))
        : emptyState('No keys created yet', 'Create one scoped key per CLI tool, or connect apps automatically through OAuth 2.1.', 'New key', () => openKey(null)),

      h('div', { class: 'section-head' },
        h('div', 0,
          h('h3', 0, 'Security policies & Telegram guard'),
          h('div', { class: 'sm muted' }, 'Server-side write guards and optional human-in-the-loop Telegram approvals.')
        ),
        h('span', { class: 'tag ' + (tg.configured && tg.chat_id_set ? 'ok' : 'warn') }, tg.configured ? (tg.chat_id_set ? 'Bot ready' : 'Chat ID missing') : 'Secret not set')
      ),
      h('section', { class: 'panel' },
        h('h3', { style: { margin: '0 0 6px', fontSize: '14px' } }, 'Protection policies'),
        makeSwitch(st.policy_global_propose !== '0', 'Hold non-owner global writes in Review', 'Routes agent edits to global notes through your approval queue to prevent shared-memory poisoning.', v => saveTg({ policy_global_propose: v })),
        makeSwitch(st.policy_pii_propose !== '0', 'Hold PII-flagged memories in Review', 'Automatically flags emails, phone numbers, SSNs, and card numbers before they enter live context.', v => saveTg({ policy_pii_propose: v }))
      ),
      h('section', { class: 'panel' },
        h('h3', { style: { margin: '0 0 6px', fontSize: '14px' } }, 'Telegram bot approvals'),
        h('p', { class: 'sm muted', style: { margin: '0 0 12px' } },
          tg.mode === 'direct' ? 'Connected directly to your private @BotFather bot.'
          : (tg.mode === 'relay' ? 'Using shared bot relay — only your numeric Chat ID is required.'
          : 'Option A: Enter a Shared Bot Relay URL + your Chat ID (easiest). Option B: Use your own @BotFather bot token (zero relay).')
        ),
        h('div', { class: 'toolbar', style: { alignItems: 'flex-end', marginTop: '4px' } },
          h('div', { class: 'grow' },
            h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Owner Telegram chat ID' + (tg.chat_id_masked ? ' (' + tg.chat_id_masked + ')' : '')),
            chatIn
          ),
          !tg.chat_id_env ? h('button', { type: 'button', onclick: () => saveTg({ tg_chat_id: chatIn.value }) }, 'Save chat ID') : null,
          tg.mode === 'direct' ? h('button', { type: 'button', onclick: () => act(async () => { const r = await api('POST', '/api/telegram/setup'); toast('Webhook registered for @' + ((r.bot && r.bot.username) || 'bot')); }) }, 'Register webhook') : null,
          h('button', { type: 'button', class: 'primary', onclick: () => act(() => api('POST', '/api/telegram/test'), 'Sent test message') }, 'Send test')
        ),
        h('div', { class: 'toolbar', style: { alignItems: 'flex-end', marginTop: '6px' } },
          h('div', { class: 'grow' },
            h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Shared bot relay URL (optional — lets everyone share one bot)'),
            relayIn
          ),
          !tg.relay_env ? h('button', { type: 'button', onclick: () => saveTg({ tg_relay_url: relayIn.value }) }, 'Save relay URL') : null
        ),
        tg.local_mode ? h('div', { class: 'toolbar', style: { alignItems: 'flex-end', marginTop: '6px' } },
          h('div', { class: 'grow' },
            h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Private @BotFather token (optional, local long-polling — no webhook needed)'),
            botTokIn
          ),
          !tg.token_env ? h('button', { type: 'button', onclick: () => saveTg({ tg_bot_token: botTokIn.value }) }, 'Save bot token') : null
        ) : (!tg.configured ? h('div', { style: { marginBottom: '12px' } },
          h('p', { class: 'sm muted', style: { margin: '4px 0 4px' } }, 'To use your own private bot on Cloudflare instead of a relay:'),
          h('pre', { class: 'code' }, 'npx wrangler secret put TELEGRAM_BOT_TOKEN')
        ) : null),
        makeSwitch(st.tg_enabled !== '0', 'Enable Telegram guard', 'Master switch for all Telegram approval prompts and alerts.', v => saveTg({ tg_enabled: v })),
        makeSwitch(st.tg_gate_oauth !== '0', 'Require approval for OAuth sign-ins', 'Approve remote MCP connectors in Telegram without pasting your owner token in a browser.', v => saveTg({ tg_gate_oauth: v })),
        makeSwitch(st.tg_gate_destructive !== '0', 'Require approval for destructive actions', 'Gate permanent deletes, bulk deletes, session deletes, project creation/deletion, and write escalations.', v => saveTg({ tg_gate_destructive: v })),
        makeSwitch(st.tg_notify_propose !== '0', 'Forward pending proposals', 'Send Approve and Reject buttons to Telegram when memories await review.', v => saveTg({ tg_notify_propose: v })),
        makeSwitch(st.tg_notify_global !== '0', 'Alert on global writes', 'Notify when any global memory is added or updated.', v => saveTg({ tg_notify_global: v })),
        makeSwitch(st.tg_notify_keys !== '0', 'Alert on new API keys', 'Notify with a one-tap Revoke button when a key is created.', v => saveTg({ tg_notify_keys: v })),
        makeSwitch(st.tg_notify_deletes !== '0', 'Alert on deletes and archives', 'Notify when memories or sessions are removed.', v => saveTg({ tg_notify_deletes: v })),
        makeSwitch(st.tg_notify_lifecycle !== '0', 'Alert on server start / stop', 'Notify when the local MemVault server starts or shuts down.', v => saveTg({ tg_notify_lifecycle: v })),
        makeSwitch(st.tg_notify_updates !== '0', 'Alert on new npm releases', 'Send a Telegram alert (direct bot and shared relay) showing your running version and the newly published version.', v => saveTg({ tg_notify_updates: v }))
      )
    ));
  }

  function openKey(k) {
    const rows = [{ s: '*', l: 'All projects (including new)' }, ...S.projects.map(p => ({ s: p.slug, l: p.name + ' (' + p.slug + ')' }))];
    const gs = {};
    const f = {
      name: h('input', { value: k ? k.name : '', placeholder: 'e.g. claude-code-laptop' }),
      glob: sel(LV, k ? k.global_access : 'read'),
      pack: sel(S.packs.map(p => p.name), k ? k.pack : 'default'),
      cc: h('input', { type: 'checkbox', checked: k && k.can_create_projects }),
      sg: h('input', { type: 'checkbox', checked: k && k.skip_global }),
      exp: h('input', { type: 'number', min: '1', placeholder: 'Never expires' })
    };
    const errEl = h('div', { class: 'field-err', role: 'alert' });
    const matrix = rows.map(r => {
      const s = sel(['—', ...LV], k && k.grants[r.s] !== undefined ? k.grants[r.s] : '—');
      s.style.width = '120px';
      gs[r.s] = s;
      return h('div', { class: 'split', style: { padding: '7px 0', borderBottom: '1px solid var(--border)' } },
        h('span', { class: 'sm' }, r.l), s
      );
    });
    const collect = () => { const g = {}; for (const s in gs) if (gs[s].value !== '—') g[s] = gs[s].value; return g; };
    const save = async () => {
      if (!f.name.value.trim()) { errEl.textContent = 'Key name is required.'; f.name.focus(); return; }
      errEl.textContent = '';
      try {
        if (k) {
          await api('PATCH', '/api/keys/' + k.id, {
            name: f.name.value, global_access: f.glob.value, pack: f.pack.value,
            can_create_projects: f.cc.checked, skip_global: f.sg.checked, grants: collect()
          });
          toast('Saved changes');
          await maybeCloseSheet(true);
          await reload();
        } else {
          const r = await api('POST', '/api/keys', {
            name: f.name.value, global_access: f.glob.value, pack: f.pack.value,
            can_create_projects: f.cc.checked, skip_global: f.sg.checked, grants: collect(),
            expires_in_days: f.exp.value || undefined
          });
          showTokenSheet(r);
        }
      } catch (err) { errEl.textContent = err.message; toast(err.message, true); }
    };
    openSheet(k ? 'Edit ' + k.name : 'New key', [
      h('label', { class: 'field-label', style: { marginTop: 0 } }, 'Key name'), f.name,
      h('div', { class: 'cols-equal', style: { gap: '10px' } },
        h('div', 0, h('label', { class: 'field-label' }, 'Global access'), f.glob),
        h('div', 0, h('label', { class: 'field-label' }, 'Context pack'), f.pack)
      ),
      !k ? [h('label', { class: 'field-label' }, 'Expires in days (optional)'), f.exp] : null,
      h('div', { class: 'stack', style: { gap: '8px', marginTop: '14px' } },
        h('label', { class: 'check-row' }, f.cc, 'Allow creating new projects'),
        h('label', { class: 'check-row' }, f.sg, 'Skip global notes in get_context by default')
      ),
      h('label', { class: 'field-label', style: { marginTop: '18px' } }, 'Project access matrix'),
      h('div', { class: 'field-hint', style: { marginBottom: '6px' } }, '"—" inherits "All projects". Use "propose" to hold writes for review.'),
      h('div', 0, matrix),
      errEl
    ], [
      h('button', { type: 'button', onclick: () => maybeCloseSheet(true) }, 'Cancel'),
      h('button', { type: 'button', class: 'primary', onclick: save }, k ? 'Save changes' : 'Create key')
    ]);
  }

  function showTokenSheet(r) {
    const u = location.origin + '/mcp', t = r.token;
    const sn = [
      ['Auto-connect all detected tools', 'agent-memvault connect all --url ' + u + ' --token ' + t],
      ['Claude Code', 'claude mcp add --transport http memvault ' + u + ' --header "Authorization: Bearer ' + t + '"'],
      ['Antigravity CLI (agy)', 'agy mcp add --type http --header "Authorization: Bearer ' + t + '" memvault ' + u],
      ['OpenCode (opencode.json)', JSON.stringify({ mcp: { memvault: { type: 'remote', url: u, headers: { Authorization: 'Bearer ' + t } } } }, null, 2)],
      ['Codex (~/.codex/config.toml)', '[mcp_servers.memvault]\\nurl = ' + JSON.stringify(u) + '\\nhttp_headers = { Authorization = ' + JSON.stringify('Bearer ' + t) + ' }'],
      ['Cursor (~/.cursor/mcp.json)', JSON.stringify({ mcpServers: { memvault: { url: u, headers: { Authorization: 'Bearer ' + t } } } }, null, 2)],
      ['Antigravity / Windsurf JSON', JSON.stringify({ mcpServers: { memvault: { serverUrl: u, headers: { Authorization: 'Bearer ' + t } } } }, null, 2)],
      ['Coding agent setup prompt', 'Connect this tool to my MemVault MCP server named \`memvault\` at ' + u + ' with header \`Authorization: Bearer ' + t + '\`. Then verify by calling \`whoami\` and \`get_context\` for this repo. Do not print or commit this token.']
    ];
    openSheet('Key created: ' + r.key.name, [
      h('span', { class: 'tag warn' }, 'Shown once — copy before closing'),
      h('pre', { class: 'code', style: { marginTop: '10px' } }, t),
      h('div', { style: { marginTop: '10px' } }, h('button', { type: 'button', class: 'primary compact', onclick: () => copy(t, 'Token copied') }, icon('copy'), 'Copy token')),
      ...sn.map(([n, c]) => h('div', { style: { marginTop: '16px' } },
        h('div', { class: 'split' }, h('label', { class: 'field-label', style: { margin: 0 } }, n), h('button', { type: 'button', class: 'compact ghost', onclick: () => copy(c, 'Snippet copied') }, 'Copy')),
        h('pre', { class: 'code' }, c)
      ))
    ], [
      h('button', { type: 'button', class: 'primary', onclick: () => { maybeCloseSheet(true); reload(); } }, 'Done')
    ]);
  }

  function openPreview(k) {
    const ps = sel(['(none)', ...S.projects.map(p => p.slug)], '(none)');
    const pk = sel(S.packs.map(p => p.name), k.pack);
    const out = h('div', { style: { marginTop: '12px' } });
    const run = async () => {
      try {
        const q = new URLSearchParams({ key: k.id, pack: pk.value });
        if (ps.value !== '(none)') q.set('project', ps.value);
        const r = await api('GET', '/api/preview?' + q);
        out.replaceChildren(
          h('span', { class: 'tag ok num' }, 'About ' + r.tokens + ' tokens'),
          h('pre', { class: 'code', style: { maxHeight: '55vh' } }, r.text)
        );
      } catch (e) { toast(e.message, true); }
    };
    openSheet('Context preview: ' + k.name, [
      h('div', { class: 'toolbar' }, h('div', { class: 'grow' }, ps), h('div', { style: { minWidth: '120px' } }, pk), h('button', { type: 'button', class: 'primary', onclick: run }, 'Run')),
      out
    ]);
    run();
  }

  /* ==================== SYSTEM (HEALTH, BACKUPS, AUDIT, PREFS) ==================== */
  function vSystem() {
    const subTabs = h('div', { class: 'tabs', role: 'tablist', style: { marginBottom: '18px' } },
      h('button', { type: 'button', role: 'tab', 'aria-selected': S.sysSub === 'health' ? 'true' : 'false', onclick: () => { S.sysSub = 'health'; vSystem(); } }, 'Health & backups'),
      h('button', { type: 'button', role: 'tab', 'aria-selected': S.sysSub === 'audit' ? 'true' : 'false', onclick: () => { S.sysSub = 'audit'; vSystem(); } }, 'Audit log'),
      h('button', { type: 'button', role: 'tab', 'aria-selected': S.sysSub === 'prefs' ? 'true' : 'false', onclick: () => { S.sysSub = 'prefs'; vSystem(); } }, 'Preferences')
    );

    if (S.sysSub === 'audit') {
      const box = h('div');
      const fk = sel([
        { v: '', l: 'All keys' }, { v: 'owner', l: 'owner' }, { v: 'admin', l: 'admin (console)' },
        ...S.keys.map(k => ({ v: k.id, l: k.name }))
      ], '', () => load());
      fk.style.width = 'auto'; fk.style.minWidth = '190px';
      const qIn = h('input', { type: 'search', class: 'grow', placeholder: 'Filter by tool, project, or target…', oninput: () => paint() });
      let rows = [];
      async function load() {
        try {
          const r = await api('GET', '/api/audit?limit=250' + (fk.value ? '&key=' + encodeURIComponent(fk.value) : ''));
          rows = r.audit || [];
          paint();
        } catch (e) { toast(e.message, true); }
      }
      function paint() {
        const q = qIn.value.trim().toLowerCase();
        const nm = new Map(S.keys.map(k => [k.id, k.name]));
        const shown = rows.filter(a => !q || (a.tool + ' ' + (a.project || '') + ' ' + (a.target || '') + ' ' + (a.detail || '')).toLowerCase().includes(q));
        box.replaceChildren(shown.length
          ? h('div', { class: 'table-wrap' }, h('table', 0,
              h('thead', 0, h('tr', 0, ['Time','Actor','Tool','Project','Target','Status'].map(x => h('th', 0, x)))),
              h('tbody', 0, shown.map(a => h('tr', 0,
                h('td', { class: 'num subtle xs', style: { whiteSpace: 'nowrap' } }, ago(a.ts)),
                h('td', { class: 'sm' }, nm.get(a.key_id) || a.key_id),
                h('td', { class: 'mono xs' }, a.tool),
                h('td', { class: 'mono xs muted' }, a.project || '—'),
                h('td', { class: 'sm muted' }, clip(a.target, 48) || '—'),
                h('td', { title: a.detail || '' }, h('span', { class: 'tag ' + (a.ok ? 'ok' : 'bad') }, a.ok ? 'OK' : 'Error'))
              )))
            ))
          : emptyState('No matching audit records', 'Activity from MCP tools and dashboard changes appears here.')
        );
      }
      main.replaceChildren(h('div', { class: 'page' }, subTabs, h('div', { class: 'toolbar' }, qIn, fk), box));
      load();
      return;
    }

    if (S.sysSub === 'prefs') {
      const savedTheme = localStorage.getItem('mv_theme') || 'light';
      main.replaceChildren(h('div', { class: 'page' },
        subTabs,
        h('div', { class: 'cols-equal' },
          h('section', { class: 'panel' },
            h('h3', { style: { margin: '0 0 8px', fontSize: '14.5px' } }, 'Appearance'),
            h('p', { class: 'sm muted', style: { margin: '0 0 12px' } }, 'Choose how MemVault renders in this browser.'),
            h('div', { class: 'tabs', role: 'radiogroup', 'aria-label': 'Theme' },
              [['dark','Dark'],['light','Light'],['system','System']].map(([m, l]) =>
                h('button', { type: 'button', role: 'radio', 'aria-checked': savedTheme === m ? 'true' : 'false', 'aria-selected': savedTheme === m ? 'true' : 'false', onclick: () => { applyTheme(m); vSystem(); } }, l)
              )
            ),
            h('div', { style: { marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--border)' } },
              h('div', { class: 'meta-line' },
                h('span', 0, 'Version ' + ((S.stats && S.stats.version) || '__VER__')),
                h('span', 0, 'Schema v' + ((S.stats && S.stats.schema_version) || 3))
              ),
              h('div', { class: 'mono xs subtle', style: { marginTop: '6px' } }, location.origin + '/mcp')
            )
          ),
          h('section', { class: 'panel' },
            h('h3', { style: { margin: '0 0 10px', fontSize: '14.5px' } }, 'Keyboard shortcuts'),
            h('div', { class: 'stack', style: { gap: 0 } }, [
              [isMac ? 'Cmd+K' : 'Ctrl+K', 'Open quick jump'],
              ['/', 'Focus search in Memories'],
              ['n', 'Open New memory drawer'],
              ['Esc', 'Close active drawer or dialog']
            ].map(([k, d], i) => h('div', { class: 'split', style: { padding: '9px 0', borderTop: i ? '1px solid var(--border)' : '0' } },
              h('span', { class: 'sm muted' }, d),
              h('span', { class: 'kbd' }, k)
            )))
          )
        )
      ));
      return;
    }

    // Health & backups sub-tab
    const st = S.stats;
    const svc = (st && st.services) || {};
    const fileInput = h('input', {
      type: 'file', accept: 'application/json,.json', style: { display: 'none' },
      onchange: async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        let bundle;
        try { bundle = JSON.parse(await file.text()); } catch (e) { toast('Invalid JSON file', true); fileInput.value = ''; return; }
        const nP = Array.isArray(bundle.projects) ? bundle.projects.length : 0;
        const nE = Array.isArray(bundle.entries) ? bundle.entries.length : 0;
        if (!nP && !nE) { toast('Backup file contains no projects or entries', true); fileInput.value = ''; return; }
        const ok = await confirmModal({
          title: 'Import backup file?',
          description: 'Found ' + nP + ' projects and ' + nE + ' memories in "' + file.name + '". Existing records will not be deleted.',
          confirmLabel: 'Import backup'
        });
        fileInput.value = '';
        if (!ok) return;
        act(async () => {
          const r = await api('POST', '/api/import', bundle);
          toast('Imported ' + r.projects + ' projects and ' + r.entries + ' new memories');
        });
      }
    });

    const svcTile = (label, ok, text) => h('div', { class: 'health-item' },
      h('span', { class: 'dot', style: { background: ok ? 'var(--ok)' : 'var(--subtle)', width: '9px', height: '9px' } }),
      h('div', 0, h('b', 0, label), h('span', 0, text))
    );

    const dups = (st && st.duplicates) || [];
    const staleList = (st && st.stale_notes) || [];

    main.replaceChildren(h('div', { class: 'page' },
      subTabs,
      h('div', { class: 'health-strip' },
        svcTile('Database', !!svc.db, svc.db ? 'SQLite / D1 healthy' : 'Unavailable'),
        svcTile('Semantic search', !!svc.vectorize, svc.vectorize ? 'Workers AI + Vectorize' : 'Keyword FTS5 only'),
        svcTile('Backups', !!(svc.r2_backups || svc.local_backups), svc.r2_backups ? S.backups.length + ' R2 snapshots' : (svc.local_backups ? (S.localBackups ? S.localBackups.length : 0) + ' local snapshots' : 'Not configured')),
        svcTile('Telegram guard', !!(svc.telegram_configured && svc.telegram_chat_set && svc.telegram_enabled), svc.telegram_configured ? (svc.telegram_chat_set ? (svc.telegram_enabled ? 'Active' : 'Paused') : 'Chat ID missing') : 'Not configured')
      ),
      h('div', { class: 'cols-2' },
        h('section', { class: 'panel' },
          h('div', { class: 'panel-head' },
            h('h3', 0, 'Snapshots & portability'),
            h('div', { class: 'actions' },
              h('button', { type: 'button', class: 'compact', onclick: downloadExport }, icon('download'), 'Export JSON'),
              h('button', { type: 'button', class: 'compact', onclick: () => fileInput.click() }, icon('upload'), 'Import JSON'),
              svc.r2_backups ? h('button', { type: 'button', class: 'primary compact', onclick: () => act(async () => { const r = await api('POST', '/api/backups'); toast('Saved backup ' + r.key.split('/').pop()); }) }, 'Run R2 backup') : null,
              svc.local_backups ? h('button', { type: 'button', class: 'primary compact', onclick: () => act(async () => { const r = await api('POST', '/api/local-backups'); toast('Saved local backup ' + r.name); }) }, 'Run backup') : null
            )
          ),
          fileInput,
          S.backups.length
            ? h('div', { class: 'table-wrap' }, h('table', 0,
                h('thead', 0, h('tr', 0, ['Backup file','Size','Uploaded',''].map(x => h('th', 0, x)))),
                h('tbody', 0, S.backups.slice(0, 12).map(b => h('tr', 0,
                  h('td', { class: 'mono xs' }, b.key.split('/').pop()),
                  h('td', { class: 'num xs muted' }, fmtBytes(b.size)),
                  h('td', { class: 'num xs subtle' }, ago(b.uploaded)),
                  h('td', { style: { textAlign: 'right' } }, h('button', { type: 'button', class: 'compact ghost', onclick: () => downloadR2Backup(b.key) }, 'Download'))
                )))
              ))
            : (S.localBackups && S.localBackups.length
              ? h('div', { class: 'table-wrap' }, h('table', 0,
                  h('thead', 0, h('tr', 0, ['Local snapshot','Size','Created',''].map(x => h('th', 0, x)))),
                  h('tbody', 0, S.localBackups.slice(0, 12).map(b => h('tr', 0,
                    h('td', { class: 'mono xs' }, b.name),
                    h('td', { class: 'num xs muted' }, fmtBytes(b.size)),
                    h('td', { class: 'num xs subtle' }, ago(b.created_at)),
                    h('td', { style: { textAlign: 'right' } }, h('button', { type: 'button', class: 'compact ghost', onclick: () => downloadLocalBackup(b.name) }, 'Download'))
                  )))
                ))
              : h('p', { class: 'sm muted', style: { margin: 0 } }, svc.r2_backups ? 'No R2 snapshots yet. Click "Run R2 backup" or wait for the daily 03:00 UTC schedule.' : (svc.local_backups ? 'No local snapshots yet. Click "Run backup" (auto-runs daily, keeps newest 14 in ' + (S.localBackupDir || '~/.memvault/backups') + ').' : 'Configure the BACKUP_BUCKET R2 binding for automated daily snapshots. You can still export and import JSON anytime.')))
        ),
        h('section', { class: 'panel' },
          h('div', { class: 'panel-head' },
            h('h3', 0, 'Maintenance'),
            h('div', { class: 'actions' },
              h('button', { type: 'button', class: 'compact', onclick: () => pollUpdate(true, true) }, 'Check for updates'),
              svc.vectorize ? h('button', { type: 'button', class: 'compact', onclick: () => act(async () => { const r = await api('POST', '/api/vectors/reindex'); toast('Indexed ' + r.indexed + ' notes'); }) }, 'Reindex vectors') : null
            )
          ),
          h('div', { class: 'stack', style: { gap: 0 } },
            h('div', { class: 'split', style: { padding: '9px 0', borderBottom: '1px solid var(--border)' } },
              h('span', { class: 'sm muted' }, 'Stale active notes (>90 days)'),
              h('b', { class: 'num' }, String(st ? st.counts.stale : 0))
            ),
            h('div', { class: 'split', style: { padding: '9px 0', borderBottom: '1px solid var(--border)' } },
              h('span', { class: 'sm muted' }, 'Expiring within 7 days'),
              h('b', { class: 'num' }, String(st ? st.counts.expiring_soon : 0))
            ),
            h('div', { class: 'split', style: { padding: '9px 0', borderBottom: '1px solid var(--border)' } },
              h('span', { class: 'sm muted' }, 'Pinned notes'),
              h('b', { class: 'num' }, String(st ? st.counts.pinned : 0))
            ),
            h('div', { class: 'split', style: { padding: '9px 0' } },
              h('span', { class: 'sm muted' }, 'Knowledge links'),
              h('b', { class: 'num' }, String(st ? st.counts.links : S.links.length))
            )
          )
        )
      ),
      h('div', { class: 'section-head' }, h('h3', 0, 'Potential duplicates (' + dups.length + ')')),
      dups.length
        ? h('div', { class: 'list' }, dups.map(d => {
            const primary = d.items[0];
            const rest = d.items.slice(1);
            return h('div', { class: 'list-row' },
              h('div', { class: 'split', style: { marginBottom: '8px' } },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                  h('span', { class: 'mono xs muted' }, d.scope),
                  h('span', { class: 'tag warn' }, d.reason)
                ),
                h('button', { type: 'button', class: 'compact primary', onclick: async () => {
                  const ok = await confirmModal({
                    title: 'Merge into #' + primary.id + '?',
                    description: 'Combines ' + rest.length + ' duplicate note(s) into "' + primary.title + '" and marks the others superseded.',
                    confirmLabel: 'Merge notes'
                  });
                  if (ok) act(() => api('POST', '/api/entries/merge', { target_id: primary.id, source_ids: rest.map(x => x.id) }), 'Merged duplicates');
                } }, 'Merge into #' + primary.id)
              ),
              h('div', { class: 'stack', style: { gap: '6px' } }, d.items.map(it =>
                h('div', { class: 'split', style: { cursor: 'pointer' }, onclick: () => openNote(it.id) },
                  h('span', { class: 'sm' }, h('b', 0, '#' + it.id + ' ' + it.title), ' ', h('span', { class: 'muted' }, clip(it.snip, 70))),
                  h('span', { class: 'xs subtle num' }, ago(it.updated_at))
                )
              ))
            );
          }))
        : h('p', { class: 'sm muted', style: { margin: 0 } }, 'No duplicate titles detected across active memories.'),
      h('div', { class: 'section-head' }, h('h3', 0, 'Stale active notes (' + staleList.length + ')')),
      staleList.length
        ? h('div', { class: 'table-wrap' }, h('table', 0,
            h('thead', 0, h('tr', 0, ['Title','Project','Kind','Last updated',''].map(x => h('th', 0, x)))),
            h('tbody', 0, staleList.map(n => h('tr', 0,
              h('td', { style: { fontWeight: 500, cursor: 'pointer' }, onclick: () => openNote(n.id) }, n.title),
              h('td', { class: 'mono xs muted' }, n.scope),
              h('td', 0, h('span', { class: 'tag' }, n.kind)),
              h('td', { class: 'num xs warn', style: { whiteSpace: 'nowrap' } }, ago(n.updated_at)),
              h('td', { style: { textAlign: 'right', whiteSpace: 'nowrap' } },
                h('button', { type: 'button', class: 'compact ghost', onclick: () => act(() => api('PATCH', '/api/entries/' + n.id, { status: 'archived' }), 'Archived') }, 'Archive')
              )
            )))
          ))
        : h('p', { class: 'sm muted', style: { margin: 0 } }, 'Every active memory has been updated within the last 90 days.')
    ));
  }

  /* ==================== COMMAND PALETTE ==================== */
  function openCmd() {
    const bg = $('#cmd-bg'), inp = $('#cmd-input'), list = $('#cmd-list');
    const prevFocus = document.activeElement;
    bg.hidden = false; inp.value = ''; inp.focus();
    let idx = 0, items = [];
    const close = () => { bg.hidden = true; if (prevFocus && prevFocus.focus) prevFocus.focus(); };
    function build() {
      const q = inp.value.trim().toLowerCase();
      items = [];
      const add = (group, label, meta, go) => {
        if (!q || (label + ' ' + meta + ' ' + group).toLowerCase().includes(q)) items.push({ group, label, meta, go });
      };
      add('Actions', 'New memory', 'create', () => openNewMemory());
      add('Actions', 'New project', 'create', () => openProject(null));
      add('Actions', 'New key', 'access', () => openKey(null));
      add('Actions', 'Export JSON', 'backup', downloadExport);
      add('Actions', 'Toggle light / dark theme', 'appearance', () => $('#btn-theme').click());
      NAV_DEFS.forEach(([id, label]) => add('Views', label, 'view', () => goTab(id)));
      S.projects.forEach(p => add('Projects', p.name, p.slug, () => openProject(p.slug)));
      if (q) S.entries.filter(e => (e.title + ' ' + e.scope + ' ' + e.tags).toLowerCase().includes(q)).slice(0, 10).forEach(e => add('Memories', e.title, e.scope + ' / ' + e.kind, () => openNote(e.id)));
      items = items.slice(0, 18);
      if (idx >= items.length) idx = 0;
      const out = []; let lastG = '';
      items.forEach((it, i) => {
        if (it.group !== lastG) { out.push(h('div', { class: 'cmd-group' }, it.group)); lastG = it.group; }
        out.push(h('button', {
          type: 'button', role: 'option', 'aria-selected': i === idx ? 'true' : 'false',
          class: 'cmd-item', onclick: () => { close(); it.go(); }
        }, h('span', 0, it.label), h('span', { class: 'xs subtle mono' }, it.meta)));
      });
      list.replaceChildren(...(out.length ? out : [h('div', { class: 'sm muted', style: { padding: '16px', textAlign: 'center' } }, 'No matches for "' + q + '"')]));
    }
    bg.onclick = e => { if (e.target === bg) close(); };
    inp.oninput = () => { idx = 0; build(); };
    inp.onkeydown = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % Math.max(1, items.length); build(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + Math.max(1, items.length)) % Math.max(1, items.length); build(); }
      else if (e.key === 'Enter' && items[idx]) { e.preventDefault(); const fn = items[idx].go; close(); fn(); }
    };
    build();
  }

  /* Global bindings */
  $('#btn-cmd').onclick = openCmd;
  $('#btn-new-proj').onclick = () => openProject(null);
  $('#btn-new-mem').onclick = () => openNewMemory();

  window.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); return; }
    if (e.key === 'Escape') {
      if (!$('#cmd-bg').hidden) return;
      if (!$('#confirm-bg').hidden) return;
      if (!sheet.hidden) { e.preventDefault(); maybeCloseSheet(); return; }
      if (S.tab === 'graph' && S.linking) { e.preventDefault(); S.linking = null; updateGraphBanner(); kick(); return; }
      if (S.tab === 'graph' && G.card && !G.card.hidden) { e.preventDefault(); closeStarCard(true); return; }
      return;
    }
    if (!typing && $('#cmd-bg').hidden && $('#confirm-bg').hidden && sheet.hidden) {
      if (e.key === '/') {
        e.preventDefault();
        if (S.tab !== 'memories') goTab('memories', { memSub: 'notes' });
        setTimeout(() => { const inp = $('#mem-search'); if (inp) inp.focus(); }, 20);
      } else if (e.key === 'n') {
        e.preventDefault();
        openNewMemory();
      }
    }
  });

  boot();
})();
</script>
</body>
</html>
`;

export { UI_HTML };
