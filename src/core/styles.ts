export const STYLE_ID = 'pane-drift-styles';

const CSS = `
:where(.pd-panel){--pd-bg:#ffffff;--pd-fg:#1f2328;--pd-muted:#59636e;--pd-border:rgba(31,35,40,.14);--pd-header-bg:#f6f8fa;--pd-hover:rgba(31,35,40,.08);--pd-accent:#0969da;--pd-danger:#cf222e;--pd-radius:10px;--pd-shadow:0 14px 36px rgba(15,20,30,.16),0 2px 6px rgba(15,20,30,.08);--pd-shadow-active:0 22px 48px rgba(15,20,30,.24),0 3px 10px rgba(15,20,30,.10);--pd-font:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--pd-header-height:38px;--pd-minimized-width:220px;--pd-minimized-min-width:150px;--pd-gap:8px}
@media (prefers-color-scheme:dark){:where(.pd-panel:not([data-pd-theme=light])){--pd-bg:#161b22;--pd-fg:#e6edf3;--pd-muted:#9198a1;--pd-border:rgba(240,246,252,.14);--pd-header-bg:#1c2129;--pd-hover:rgba(240,246,252,.10);--pd-accent:#4493f8;--pd-danger:#f85149;--pd-shadow:0 14px 36px rgba(0,0,0,.45),0 2px 6px rgba(0,0,0,.3);--pd-shadow-active:0 22px 48px rgba(0,0,0,.6),0 3px 10px rgba(0,0,0,.35)}}
:where(.pd-panel[data-pd-theme=dark]){--pd-bg:#161b22;--pd-fg:#e6edf3;--pd-muted:#9198a1;--pd-border:rgba(240,246,252,.14);--pd-header-bg:#1c2129;--pd-hover:rgba(240,246,252,.10);--pd-accent:#4493f8;--pd-danger:#f85149;--pd-shadow:0 14px 36px rgba(0,0,0,.45),0 2px 6px rgba(0,0,0,.3);--pd-shadow-active:0 22px 48px rgba(0,0,0,.6),0 3px 10px rgba(0,0,0,.35)}
.pd-panel{position:fixed;display:flex;flex-direction:column;box-sizing:border-box;margin:0;background:var(--pd-bg);color:var(--pd-fg);border:1px solid var(--pd-border);border-radius:var(--pd-radius);box-shadow:var(--pd-shadow);font:14px/1.45 var(--pd-font);outline:none;transition:box-shadow .15s}
.pd-panel.pd-contained{position:absolute}
.pd-panel.pd-active{box-shadow:var(--pd-shadow-active)}
.pd-panel *,.pd-panel *::before,.pd-panel *::after{box-sizing:border-box}
.pd-header{display:flex;align-items:center;gap:4px;flex:none;height:var(--pd-header-height);padding:0 6px 0 12px;background:var(--pd-header-bg);border-bottom:1px solid var(--pd-border);border-radius:calc(var(--pd-radius) - 1px) calc(var(--pd-radius) - 1px) 0 0;user-select:none;-webkit-user-select:none;outline:none}
.pd-draggable .pd-header{cursor:grab;touch-action:none}
.pd-dragging .pd-header{cursor:grabbing}
.pd-header:focus-visible{box-shadow:inset 0 0 0 2px var(--pd-accent)}
.pd-title{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:600;font-size:13px}
.pd-panel:not(.pd-active) .pd-title{color:var(--pd-muted)}
.pd-controls{display:flex;gap:2px;flex:none}
.pd-btn{display:grid;place-items:center;width:26px;height:26px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--pd-muted);cursor:pointer;font:inherit}
.pd-btn:hover{background:var(--pd-hover);color:var(--pd-fg)}
.pd-btn:focus-visible{outline:2px solid var(--pd-accent);outline-offset:-2px}
.pd-btn[data-pd-control=close]:hover{background:var(--pd-danger);color:#fff}
.pd-btn svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.pd-btn .pd-alt{display:none}
.pd-panel[data-pd-state=maximized] .pd-btn[data-pd-control=maximize] .pd-main,.pd-panel[data-pd-state=minimized] .pd-btn[data-pd-control=minimize] .pd-main{display:none}
.pd-panel[data-pd-state=maximized] .pd-btn[data-pd-control=maximize] .pd-alt,.pd-panel[data-pd-state=minimized] .pd-btn[data-pd-control=minimize] .pd-alt{display:block}
.pd-btn[data-pd-control=collapse] svg{transition:transform .15s}
.pd-panel[data-pd-state=collapsed] .pd-btn[data-pd-control=collapse] svg{transform:rotate(-90deg)}
.pd-body{flex:1;min-height:0;overflow:auto;padding:12px 14px;border-radius:0 0 calc(var(--pd-radius) - 1px) calc(var(--pd-radius) - 1px)}
.pd-busy{user-select:none;-webkit-user-select:none}
.pd-busy .pd-body{pointer-events:none}
.pd-resize{position:absolute;z-index:1;touch-action:none}
.pd-resize[data-pd-edge=n],.pd-resize[data-pd-edge=s]{left:10px;right:10px;height:8px;cursor:ns-resize}
.pd-resize[data-pd-edge=e],.pd-resize[data-pd-edge=w]{top:10px;bottom:10px;width:8px;cursor:ew-resize}
.pd-resize[data-pd-edge=n]{top:-4px}.pd-resize[data-pd-edge=s]{bottom:-4px}.pd-resize[data-pd-edge=e]{right:-4px}.pd-resize[data-pd-edge=w]{left:-4px}
.pd-resize[data-pd-edge=ne],.pd-resize[data-pd-edge=nw],.pd-resize[data-pd-edge=se],.pd-resize[data-pd-edge=sw]{width:14px;height:14px}
.pd-resize[data-pd-edge=ne]{top:-5px;right:-5px;cursor:nesw-resize}.pd-resize[data-pd-edge=sw]{bottom:-5px;left:-5px;cursor:nesw-resize}
.pd-resize[data-pd-edge=nw]{top:-5px;left:-5px;cursor:nwse-resize}.pd-resize[data-pd-edge=se]{bottom:-5px;right:-5px;cursor:nwse-resize}
.pd-panel[data-pd-state=collapsed]{height:auto!important}
.pd-panel[data-pd-state=collapsed] .pd-header{border-bottom:0;border-radius:calc(var(--pd-radius) - 1px)}
.pd-panel[data-pd-state=maximized]{left:0!important;top:0!important;width:100%!important;height:100%!important;border-radius:0}
.pd-panel[data-pd-state=maximized] .pd-header,.pd-panel[data-pd-state=maximized] .pd-body{border-radius:0}
.pd-panel[data-pd-state=maximized] .pd-header{cursor:default}
.pd-panel[data-pd-state=minimized]{top:auto!important;left:var(--pd-minimized-left,var(--pd-gap))!important;bottom:var(--pd-minimized-bottom,var(--pd-gap));width:var(--pd-minimized-size,var(--pd-minimized-width))!important;max-width:calc(100% - 2 * var(--pd-gap));height:auto!important}
.pd-panel[data-pd-state=minimized] .pd-header{border-bottom:0;border-radius:calc(var(--pd-radius) - 1px);cursor:pointer}
.pd-panel[data-pd-state=collapsed] .pd-body,.pd-panel[data-pd-state=minimized] .pd-body,.pd-panel[data-pd-state=collapsed] .pd-resize,.pd-panel[data-pd-state=minimized] .pd-resize,.pd-panel[data-pd-state=maximized] .pd-resize{display:none}
`;

export function ensureStyles(doc: Document, nonce?: string): void {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  if (nonce) style.nonce = nonce;
  style.textContent = CSS;
  doc.head.append(style);
}
