const { app, BrowserWindow, session } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const fileUrl = (name) => pathToFileURL(path.join(__dirname, name)).href;
const MENU_URL = fileUrl('menu.html');

// ---------------------------------------------------------------------------
// Emulator key sets: action -> [code, key, keyCode, location]
// ---------------------------------------------------------------------------
const ARROWS = {
  up: ['ArrowUp', 'ArrowUp', 38], down: ['ArrowDown', 'ArrowDown', 40],
  left: ['ArrowLeft', 'ArrowLeft', 37], right: ['ArrowRight', 'ArrowRight', 39],
  start: ['Enter', 'Enter', 13],
};
// gam.onl runs RetroArch (default keyboard binds)
const RETROARCH_KEYS = {
  ...ARROWS,
  coin: ['ShiftRight', 'Shift', 16, 2],
  b1: ['KeyZ', 'z', 90], b2: ['KeyX', 'x', 88], b3: ['KeyA', 'a', 65],
  b4: ['KeyS', 's', 83], b5: ['KeyQ', 'q', 81], b6: ['KeyW', 'w', 87],
};
// retrogames.cc runs EmulatorJS. Its arcade core puts the game's Button 1 on
// the "Y" key (s) and Button 2 on "B" (x) — checked in game: s = attack,
// x = jump, s + x = special attack.
const EJS_KEYS = {
  ...ARROWS,
  coin: ['ShiftRight', 'Shift', 16, 2],
  b1: ['KeyS', 's', 83], b2: ['KeyX', 'x', 88], b3: ['KeyZ', 'z', 90],
  b4: ['KeyA', 'a', 65], b5: ['KeyQ', 'q', 81], b6: ['KeyE', 'e', 69],
};

// arcadespot.com runs EmulatorJS 4 with the FBNeo core. Neo Geo buttons
// A/B/C/D sit on the RetroPad B/A/Y/X keys (x/z/s/a); coin is Select (v).
const KOF_KEYS = {
  ...ARROWS,
  coin: ['KeyV', 'v', 86],
  b1: ['KeyX', 'x', 88], b2: ['KeyZ', 'z', 90], b3: ['KeyS', 's', 83], b4: ['KeyA', 'a', 65],
};

// Player keys -> action (same for every game)
const PLAYER_MAP = {
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyJ: 'b1', KeyK: 'b2', KeyL: 'b3', KeyI: 'b4', KeyU: 'b5', KeyO: 'b6',
  Enter: 'start', Space: 'start', Digit1: 'start',
  KeyC: 'coin', Digit5: 'coin', ShiftLeft: 'coin', ShiftRight: 'coin',
};

const GAMES = {
  penguin: {
    title: 'Penguin Brothers',
    url: 'https://gam.onl/arcade/penguin-brothers.html#penguin-brothers',
    hosts: ['gam.onl'],
    keys: RETROARCH_KEYS,
    help: [
      ['W A S D', 'Move'],
      ['J', 'Button 1'],
      ['K', 'Button 2'],
      ['L', 'Button 3'],
    ],
  },
  cadillacs: {
    title: 'Mustapha (Cadillacs & Dinosaurs)',
    url: fileUrl('cadillacs.html'),
    hosts: ['retrogames.cc', 'emulatorjs.com', 'emujs.com', 'cdn.jsdelivr.net'],
    blockPaths: [/emulatorjs\.com\/ad\.html/i, /\/ads?[\/.?]/i],
    keys: EJS_KEYS,
    // L = special attack in one press (sends Button 1 + Button 2 together)
    playerMap: { KeyL: 'special' },
    help: [
      ['W A S D', 'Move'],
      ['J', 'Attack'],
      ['K', 'Jump'],
      ['L  (or J + K)', 'Special attack'],
    ],
  },
  kof98: {
    title: "The King of Fighters '98",
    url: 'https://arcadespot.com/game/the-king-of-fighters-98/',
    hosts: ['arcadespot.com', 'emulatorjs.org', 'cdnjs.cloudflare.com'],
    blockPaths: [/\/ads?[\/.?]/i, /googletagmanager|google-analytics|cloudflareinsights/i],
    keys: KOF_KEYS,
    // Punches on the top row, kicks on the bottom row
    playerMap: { KeyJ: 'b1', KeyK: 'b2', KeyU: 'b3', KeyI: 'b4', KeyL: 'b4' },
    // Show only the emulator, full window. A black "Loading" layer covers the
    // site page; the emulator sits above it once it starts.
    pageCss: 'html,body{overflow:hidden!important;background:#000!important}' +
      'body::after{content:"Loading game\\2026";position:fixed;inset:0;z-index:2147482000;' +
      'display:flex;align-items:center;justify-content:center;background:#000;color:#888;' +
      'font:20px "Segoe UI",system-ui,sans-serif}' +
      '#emulator-container{position:fixed!important;inset:0!important;width:100vw!important;' +
      'height:100vh!important;max-width:none!important;z-index:2147483000!important;background:#000!important}',
    help: [
      ['W A S D', 'Move  (W = jump, S = crouch)'],
      ['J', 'A : light punch'],
      ['K', 'B : light kick'],
      ['U', 'C : heavy punch'],
      ['I  /  L', 'D : heavy kick'],
    ],
  },
};
const COMMON_HELP = [
  ['C  /  5  /  Shift', 'Insert coin'],
  ['Enter  /  Space', 'Start'],
  ['Win + Shift  /  H', 'Show / hide this help'],
  ['F11', 'Fullscreen on / off'],
  ['F5', 'Restart the game'],
  ['Esc', 'Back to game menu (in menu: quit)'],
];

let current = null; // key of GAMES or null when on the menu

function isAllowed(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (['data:', 'blob:', 'devtools:', 'chrome-extension:'].includes(u.protocol)) return true;
  if (u.protocol === 'file:') return url.startsWith(pathToFileURL(__dirname).href);
  if (!current) return false;
  const g = GAMES[current];
  if (g.blockPaths && g.blockPaths.some((re) => re.test(url))) return false;
  return g.hosts.some((h) => u.hostname === h || u.hostname.endsWith('.' + h));
}

// ---------------------------------------------------------------------------
// Scripts run inside the pages
// ---------------------------------------------------------------------------
// Installed in every frame: dispatches emulator key events.
const FRAME_SCRIPT = `(() => {
  if (window.__pbSend) return;
  window.__pbSend = (type, code, key, kc, loc) => {
    // Emulator frame: send to its canvas. Top page without a canvas (game
    // picker on the site) gets it on the focused element. Other frames skip.
    const target = document.querySelector('canvas') ||
      (window.top === window ? (document.activeElement || document) : null);
    if (!target) return;
    const ev = new KeyboardEvent(type, { code, key, location: loc || 0, bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'keyCode', { get: () => kc });
    Object.defineProperty(ev, 'which', { get: () => kc });
    target.dispatchEvent(ev);
  };
  // The player's real game keys are caught in whichever frame has focus and
  // reported to the main process, which sends the remapped emulator keys.
  // (Key-ups inside embedded frames never reach the main process's own
  // input hook, so catching them here is the only reliable way.)
  const MAPPED = ${JSON.stringify(Object.keys(PLAYER_MAP))};
  const relay = (e) => {
    if (!e.isTrusted || !MAPPED.includes(e.code) || e.metaKey) return;
    e.preventDefault(); e.stopImmediatePropagation();
    console.log('__pbKey:' + (e.type === 'keydown' ? 'd' : 'u') + ':' + e.code + ':' + (e.repeat ? 1 : 0));
  };
  window.addEventListener('keydown', relay, true);
  window.addEventListener('keyup', relay, true);
  // EmulatorJS: auto-press "PLAY NOW" and keep keyboard input enabled
  // (it ignores keys until the game was clicked once).
  let playTries = 0;
  setInterval(() => {
    if (window.EJS_emulator && !window.EJS_emulator.focused) window.EJS_emulator.focused = true;
    // arcadespot.com: press its "Play Game" cover until the emulator appears
    // (a click before the site's own scripts finish loading does nothing)
    const asPlay = document.querySelector('#as-play-btn');
    if (asPlay && !document.querySelector('#emulator-container') && playTries++ % 2 === 0) {
      (asPlay.querySelector('.as-cta') || asPlay).click();
    }
    for (const el of document.querySelectorAll('a, button, div, span')) {
      if (el.children.length || el.offsetParent === null) continue;
      if (/^\\s*play now\\s*$/i.test(el.textContent)) el.click();
      // "Click to make keyboard keys work" overlay: dismiss it for the player
      if (/click to make keyboard keys work/i.test(el.textContent)) {
        el.click();
        if (el.parentElement) el.parentElement.click();
      }
    }
  }, 1000);
})();`;

function helpScript(game) {
  const rows = [...game.help, ...COMMON_HELP];
  return `(() => {
  const rows = ${JSON.stringify(rows)};
  const title = ${JSON.stringify(game.title)};
  if (document.getElementById('__pbHelp')) return;
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const box = document.createElement('div');
  box.id = '__pbHelp';
  box.innerHTML = '<div class="pb-card"><h2>' + esc(title) + ' : Controls</h2><table>' +
    rows.map(([k, v]) => '<tr><td><kbd>' + esc(k) + '</kbd></td><td>' + esc(v) + '</td></tr>').join('') +
    '</table><p>Coin first (C), then Start (Enter). Click or press Win + Shift / H to close.</p></div>';
  const style = document.createElement('style');
  style.textContent = '#__pbHelp{position:fixed;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.75);font:16px/1.5 "Segoe UI",system-ui,sans-serif;color:#eee}' +
    '#__pbHelp.show{display:flex}' +
    '#__pbHelp .pb-card{background:#15151c;border:2px solid #e0457b;border-radius:12px;padding:22px 30px;min-width:460px}' +
    '#__pbHelp h2{margin:0 0 12px;color:#ff6fa3;font-size:22px}' +
    '#__pbHelp td{padding:5px 20px 5px 0;vertical-align:top}' +
    '#__pbHelp kbd{background:#2a2a36;border:1px solid #555;border-bottom-width:3px;border-radius:5px;padding:1px 8px;font:600 14px Consolas,monospace;color:#fff;white-space:nowrap}' +
    '#__pbHelp p{margin:14px 0 0;color:#aaa;font-size:14px}';
  document.head.appendChild(style);
  document.body.appendChild(box);
  // Tell the main process the popup state; hand focus back to the game when it closes
  const setShow = (show) => {
    box.classList.toggle('show', show);
    console.log('__pbHelp:' + (show ? 1 : 0));
    if (!show) {
      const f = document.querySelector('iframe');
      if (f) f.focus(); else (document.querySelector('canvas') || document.body).focus();
    }
    return show;
  };
  box.addEventListener('click', () => setShow(false));
  window.__pbHelp = (force) => setShow(force === undefined ? !box.classList.contains('show') : force);
})();`;
}

// ---------------------------------------------------------------------------
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
    cb({ cancel: !isAllowed(details.url) });
  });

  const win = new BrowserWindow({
    fullscreen: true,
    width: 1280, height: 800,
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    title: 'Arcade',
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false },
  });
  win.removeMenu();
  const wc = win.webContents;

  const openMenu = () => { current = null; helpOpen = false; wc.loadURL(MENU_URL); };
  const openGame = (id) => { current = id; helpOpen = false; wc.loadURL(GAMES[id].url); };

  // No popups, no leaving the allowed sites
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  const guard = (e, url) => { if (!isAllowed(url)) e.preventDefault(); };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', guard);
  wc.on('will-frame-navigate', (e) => { if (!isAllowed(e.url)) e.preventDefault(); });

  // Menu clicks change the hash
  wc.on('did-navigate-in-page', (e, url) => {
    const m = /#play-(\w+)$/.exec(url);
    if (m && GAMES[m[1]]) openGame(m[1]);
  });

  // Install helpers into every frame as they load
  const installAll = () => {
    if (!current) return;
    for (const f of wc.mainFrame.framesInSubtree) {
      f.executeJavaScript(FRAME_SCRIPT).catch(() => {});
    }
    wc.mainFrame.executeJavaScript(helpScript(GAMES[current])).catch(() => {});
    if (GAMES[current].pageCss) wc.insertCSS(GAMES[current].pageCss).catch(() => {});
  };
  wc.on('dom-ready', installAll);
  wc.on('did-frame-finish-load', installAll);

  // Show the controls once when a game opens
  wc.on('did-finish-load', () => {
    if (!current) return;
    setTimeout(() => setHelp(true), 1500);
    // gam.onl opens on its own game picker: start the game straight away
    if (current === 'penguin') {
      setTimeout(() => wc.mainFrame.executeJavaScript(
        "if (typeof launch === 'function' && location.hash !== '#game') launch('0')").catch(() => {}), 2500);
    }
  });

  let helpOpen = false;
  // The popup reports every open/close (also when closed with a mouse click)
  wc.on('console-message', (e, level, message) => {
    const text = (e && e.message) || message || '';
    const m = /^__pbHelp:(\d)$/.exec(text);
    if (m) helpOpen = m[1] === '1';
    // Game key reported by a frame (see FRAME_SCRIPT)
    const k = /^__pbKey:([du]):(\w+):([01])$/.exec(text);
    if (k) gameKey(k[1] === 'd', k[2], k[3] === '1');
  });
  const setHelp = (show) => {
    wc.mainFrame.executeJavaScript(`window.__pbHelp ? window.__pbHelp(${show === undefined ? '' : show}) : false`)
      .then((v) => { helpOpen = !!v; }).catch(() => {});
  };

  // Send an emulator key to every frame (only the emulator's frame reacts)
  const sendKey = (type, action) => {
    const k = GAMES[current].keys[action];
    if (!k) return;
    const js = `window.__pbSend && window.__pbSend(${JSON.stringify(type)}, ${JSON.stringify(k[0])}, ${JSON.stringify(k[1])}, ${k[2]}, ${k[3] || 0})`;
    for (const f of wc.mainFrame.framesInSubtree) f.executeJavaScript(js).catch(() => {});
  };

  const pressed = new Map(); // physical code -> { action, t }

  const releaseAll = () => {
    for (const { action } of pressed.values()) sendKey('keyup', action);
    pressed.clear();
  };
  win.on('blur', () => { if (current) releaseAll(); });

  wc.on('before-input-event', (e, input) => handleInput(e, input));

  function handleInput(e, input) {
    const down = input.type === 'keyDown';
    const up = input.type === 'keyUp';
    if (!down && !up) return;

    // Global keys
    if (down && input.key === 'F11') { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); return; }
    if (down && input.key === 'Escape') {
      e.preventDefault();
      if (!current) app.quit();
      else if (helpOpen) setHelp(false);
      else { releaseAll(); openMenu(); }
      return;
    }

    // Menu screen
    if (!current) {
      if (down && (input.code === 'Digit1' || input.code === 'Numpad1')) { e.preventDefault(); openGame('penguin'); }
      if (down && (input.code === 'Digit2' || input.code === 'Numpad2')) { e.preventDefault(); openGame('cadillacs'); }
      if (down && (input.code === 'Digit3' || input.code === 'Numpad3')) { e.preventDefault(); openGame('kof98'); }
      return;
    }

    if (down && input.key === 'F5') { e.preventDefault(); releaseAll(); openGame(current); return; }

    // Help popup: Win + Shift, or H
    const winShift = (input.meta && input.key === 'Shift') || (input.key === 'Meta' && input.shift);
    if (winShift || input.code === 'KeyH') {
      e.preventDefault();
      if (down && !input.isAutoRepeat) setHelp();
      return;
    }
    if (input.meta || input.key === 'Meta') return;

    // Game keys are left alone here: the focused frame reports them (gameKey)
  }

  function gameKey(down, code, repeat) {
    if (!current) return;
    const action = (GAMES[current].playerMap || {})[code] || PLAYER_MAP[code];
    if (!action) return;
    // Any game key closes the help popup and still works
    if (helpOpen && down) setHelp(false);

    if (action === 'special') {
      // Both attack buttons at once
      if (down && !repeat) {
        sendKey('keydown', 'b1'); sendKey('keydown', 'b2');
        setTimeout(() => { sendKey('keyup', 'b1'); sendKey('keyup', 'b2'); }, 150);
      }
      return;
    }

    if (action === 'coin') {
      // Coin must be held a few frames to register
      if (down && !repeat) {
        sendKey('keydown', 'coin');
        setTimeout(() => sendKey('keyup', 'coin'), 250);
      }
      return;
    }
    if (down) {
      if (repeat) return;
      // A fresh press of a key we think is still held means its release got
      // lost: release it first so it can never stay stuck.
      const old = pressed.get(code);
      if (old) sendKey('keyup', old.action);
      pressed.set(code, { action, t: Date.now() });
      sendKey('keydown', action);
    } else {
      const p = pressed.get(code);
      if (!p) return;
      pressed.delete(code);
      // Emulators poll once per frame: keep every press held >= 120 ms
      setTimeout(() => sendKey('keyup', p.action), Math.max(0, 120 - (Date.now() - p.t)));
    }
  }

  openMenu();
});

app.on('window-all-closed', () => app.quit());
