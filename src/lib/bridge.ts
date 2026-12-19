import type { AppState } from './types';

export const BRIDGE_CHANNEL_NAME = 'robi_life_os_bridge';
export const BRIDGE_STORAGE_EVENT_KEY = 'robi_life_os_state_v2';

export interface BridgeMessage {
  source: 'robi' | 'external';
  type:
    | 'ROBI_STATE_UPDATE'
    | 'ROBI_GET_STATE'
    | 'ROBI_SET_STATE'
    | 'ROBI_TOGGLE_HABIT'
    | 'ROBI_LOG_WATER';
  payload?: unknown;
  dateStr?: string;
  habitId?: string;
  deltaMl?: number;
  timestamp: number;
}

export function broadcastState(state: AppState): void {
  if (typeof window === 'undefined') return;
  const msg: BridgeMessage = {
    source: 'robi',
    type: 'ROBI_STATE_UPDATE',
    payload: state,
    timestamp: Date.now(),
  };

  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel(BRIDGE_CHANNEL_NAME);
      ch.postMessage(msg);
      ch.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }

  // Notify same-origin parent iframe or opener popup if present
  try {
    const targetOrigin = window.location.origin;
    if (targetOrigin && targetOrigin !== 'null') {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, targetOrigin);
      }
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(msg, targetOrigin);
      }
    }
  } catch {
    // Ignore cross-origin frame restrictions
  }
}

export function subscribeBridgeMessages(onMessage: (msg: BridgeMessage) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  let ch: BroadcastChannel | null = null;
  try {
    if ('BroadcastChannel' in window) {
      ch = new BroadcastChannel(BRIDGE_CHANNEL_NAME);
      ch.onmessage = (e) => {
        const data = e.data as BridgeMessage | undefined;
        if (data && data.source === 'external' && typeof data.type === 'string') {
          onMessage(data);
        }
      };
    }
  } catch {
    ch = null;
  }

  const onWindowMsg = (e: MessageEvent) => {
    if (!window.location.origin || window.location.origin === 'null' || e.origin !== window.location.origin) {
      return;
    }
    const data = e.data as BridgeMessage | undefined;
    if (data && data.source === 'external' && typeof data.type === 'string') {
      onMessage(data);
    }
  };
  window.addEventListener('message', onWindowMsg);

  const onStorage = (e: StorageEvent) => {
    if (e.key === BRIDGE_STORAGE_EVENT_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        onMessage({
          source: 'external',
          type: 'ROBI_SET_STATE',
          payload: parsed,
          timestamp: Date.now(),
        });
      } catch {
        // Ignore malformed external writes
      }
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    try {
      ch?.close();
    } catch {
      // ignore
    }
    window.removeEventListener('message', onWindowMsg);
    window.removeEventListener('storage', onStorage);
  };
}

export function generateBridgeSnippet(appOrigin: string): string {
  return `<!-- Paste this inside your external .html file to connect to robi -->
<script>
(function () {
  const ROBI_ORIGIN = ${JSON.stringify(appOrigin)};
  const CHANNEL = 'robi_life_os_bridge';
  const STORAGE_KEY = 'robi_life_os_state_v2';
  const ch = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null;

  window.robiBridge = {
    // Read latest robi state (same-origin localStorage fallback)
    getState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch { return null; }
    },
    // Listen for real-time updates from robi
    onUpdate(callback) {
      if (ch) {
        ch.addEventListener('message', (e) => {
          if (e.data && e.data.type === 'ROBI_STATE_UPDATE') callback(e.data.payload);
        });
      }
      window.addEventListener('message', (e) => {
        if (e.data && e.data.type === 'ROBI_STATE_UPDATE') callback(e.data.payload);
      });
      window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY && e.newValue) {
          try { callback(JSON.parse(e.newValue)); } catch {}
        }
      });
    },
    // Request a live snapshot from an open robi tab / parent frame
    requestSync(targetWindow) {
      const msg = { source: 'external', type: 'ROBI_GET_STATE', timestamp: Date.now() };
      if (ch) ch.postMessage(msg);
      if (targetWindow) targetWindow.postMessage(msg, ROBI_ORIGIN);
    },
    // Toggle a habit in robi remotely
    toggleHabit(habitId, dateStr, targetWindow) {
      const msg = { source: 'external', type: 'ROBI_TOGGLE_HABIT', habitId, dateStr, timestamp: Date.now() };
      if (ch) ch.postMessage(msg);
      if (targetWindow) targetWindow.postMessage(msg, ROBI_ORIGIN);
    },
    // Add water (ml) in robi remotely
    addWater(deltaMl, dateStr, targetWindow) {
      const msg = { source: 'external', type: 'ROBI_LOG_WATER', deltaMl, dateStr, timestamp: Date.now() };
      if (ch) ch.postMessage(msg);
      if (targetWindow) targetWindow.postMessage(msg, ROBI_ORIGIN);
    }
  };
})();
</script>`;
}

export function generateCompanionHtml(state: AppState): string {
  const safeJson = JSON.stringify(state).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>robi Companion — Connected HTML Widget</title>
  <style>
    :root { --bg: #07090f; --card: rgba(255,255,255,0.07); --border: rgba(255,255,255,0.16); --text: #f1f5f9; --muted: #94a3b8; --accent: ${state.accentHex || '#6366f1'}; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: radial-gradient(circle at 15% 15%, color-mix(in srgb, var(--accent) 30%, transparent), transparent 45%), radial-gradient(circle at 85% 80%, rgba(56,189,248,0.18), transparent 45%), var(--bg); color: var(--text); min-height: 100vh; padding: 24px; }
    .wrap { max-width: 820px; margin: 0 auto; display: grid; gap: 16px; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 18px; padding: 18px 20px; backdrop-filter: blur(22px) saturate(180%); box-shadow: inset 0 1px 0 rgba(255,255,255,0.24), 0 16px 36px -14px rgba(0,0,0,0.6); }
    .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    h1 { margin: 0; font-size: 22px; letter-spacing: -0.02em; }
    .muted { color: var(--muted); font-size: 12px; }
    button { background: var(--accent); color: #fff; border: 0; border-radius: 10px; padding: 8px 14px; font-weight: 600; font-size: 12px; cursor: pointer; }
    button.ghost { background: rgba(255,255,255,0.08); border: 1px solid var(--border); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
    .stat { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 4px; }
    .habit { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); margin-top: 8px; }
    .done { text-decoration: line-through; opacity: 0.65; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card row">
      <div>
        <h1>robi Companion</h1>
        <div class="muted" id="status">Connected with embedded snapshot</div>
      </div>
      <div class="row" style="gap:8px">
        <button class="ghost" id="btnOpenFile">Link robi-data.json</button>
        <button class="ghost" id="btnWater">+250 ml Water</button>
        <button id="btnRequest">Sync Live Tab</button>
      </div>
    </div>

    <div class="grid">
      <div class="card"><div class="muted">Level</div><div class="stat" id="sLevel">—</div></div>
      <div class="card"><div class="muted">Gems</div><div class="stat" id="sGems">—</div></div>
      <div class="card"><div class="muted">Water Today</div><div class="stat" id="sWater">—</div></div>
      <div class="card"><div class="muted">Reading Today</div><div class="stat" id="sRead">—</div></div>
    </div>

    <div class="card">
      <div class="row"><h2 style="margin:0;font-size:16px">Today's Habits</h2><span class="muted" id="todayLbl"></span></div>
      <div id="habitList"></div>
    </div>
  </div>

  <script>
    const CHANNEL = 'robi_life_os_bridge';
    const STORAGE_KEY = 'robi_life_os_state_v2';
    const EMBEDDED = ${safeJson};
    const ch = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null;
    let fileHandle = null;
    let state = null;

    function todayKey() {
      const d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function loadInitial() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch {}
      return EMBEDDED;
    }

    function render() {
      if (!state) return;
      const today = todayKey();
      const log = (state.logs && state.logs[today]) || { habits: {}, vitals: { waterMl: 0, readingPages: 0 } };
      document.getElementById('todayLbl').textContent = today;
      document.getElementById('sLevel').textContent = 'Lv.' + (state.rpg?.level ?? 1);
      document.getElementById('sGems').textContent = String(state.rpg?.gems ?? 0);
      document.getElementById('sWater').textContent = (log.vitals?.waterMl ?? 0) + ' ml';
      document.getElementById('sRead').textContent = (log.vitals?.readingPages ?? 0) + ' pgs';

      const list = document.getElementById('habitList');
      list.innerHTML = '';
      (state.habits || []).forEach((h) => {
        const st = log.habits ? log.habits[h.id] : null;
        const row = document.createElement('div');
        row.className = 'habit';
        const left = document.createElement('span');
        left.textContent = (st === 'done' ? '✓ ' : st === 'rest' ? '☾ ' : '○ ') + h.title;
        if (st === 'done') left.className = 'done';
        const btn = document.createElement('button');
        btn.className = 'ghost';
        btn.textContent = st === 'done' ? 'Undo' : 'Complete';
        btn.onclick = () => {
          if (ch) ch.postMessage({ source: 'external', type: 'ROBI_TOGGLE_HABIT', habitId: h.id, dateStr: today, timestamp: Date.now() });
          if (!state.logs) state.logs = {};
          if (!state.logs[today]) state.logs[today] = { habits: {}, vitals: { waterMl: 0, readingPages: 0 } };
          if (state.logs[today].habits[h.id] === 'done') delete state.logs[today].habits[h.id];
          else state.logs[today].habits[h.id] = 'done';
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
          writeBackIfLinked();
          render();
        };
        row.appendChild(left);
        row.appendChild(btn);
        list.appendChild(row);
      });
    }

    async function writeBackIfLinked() {
      if (!fileHandle) return;
      try {
        const w = await fileHandle.createWritable();
        await w.write(JSON.stringify(state, null, 2));
        await w.close();
        document.getElementById('status').textContent = 'Synced to ' + fileHandle.name;
      } catch {}
    }

    document.getElementById('btnWater').onclick = () => {
      const today = todayKey();
      if (ch) ch.postMessage({ source: 'external', type: 'ROBI_LOG_WATER', deltaMl: 250, dateStr: today, timestamp: Date.now() });
      if (!state.logs) state.logs = {};
      if (!state.logs[today]) state.logs[today] = { habits: {}, vitals: { waterMl: 0, readingPages: 0 } };
      state.logs[today].vitals.waterMl = (state.logs[today].vitals.waterMl || 0) + 250;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
      writeBackIfLinked();
      render();
    };

    document.getElementById('btnRequest').onclick = () => {
      if (ch) ch.postMessage({ source: 'external', type: 'ROBI_GET_STATE', timestamp: Date.now() });
      document.getElementById('status').textContent = 'Requested live sync from robi tab…';
    };

    document.getElementById('btnOpenFile').onclick = async () => {
      if (!window.showOpenFilePicker) {
        alert('Your browser does not support File System Access API. Use Chrome/Edge or BroadcastChannel sync.');
        return;
      }
      try {
        const [handle] = await window.showOpenFilePicker({ types: [{ description: 'robi JSON', accept: { 'application/json': ['.json'] } }] });
        fileHandle = handle;
        const file = await handle.getFile();
        state = JSON.parse(await file.text());
        document.getElementById('status').textContent = 'Linked to ' + handle.name + ' (live auto-refresh)';
        render();
        setInterval(async () => {
          try {
            const f = await fileHandle.getFile();
            const parsed = JSON.parse(await f.text());
            if ((parsed.updatedAtMs || 0) > (state.updatedAtMs || 0)) {
              state = parsed;
              render();
            }
          } catch {}
        }, 2500);
      } catch {}
    };

    if (ch) {
      ch.onmessage = (e) => {
        if (e.data && e.data.type === 'ROBI_STATE_UPDATE' && e.data.payload) {
          state = e.data.payload;
          document.getElementById('status').textContent = 'Live synced via BroadcastChannel';
          render();
        }
      };
    }

    window.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'ROBI_STATE_UPDATE' && e.data.payload) {
        state = e.data.payload;
        document.getElementById('status').textContent = 'Live synced via postMessage';
        render();
      }
    });

    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try { state = JSON.parse(e.newValue); render(); } catch {}
      }
    });

    state = loadInitial();
    render();
    if (ch) ch.postMessage({ source: 'external', type: 'ROBI_GET_STATE', timestamp: Date.now() });
  </script>
</body>
</html>`;
}
