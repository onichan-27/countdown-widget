const { app, BrowserWindow, Menu, Tray, nativeImage, screen, shell, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const Core = require('./core');

// ---- Test hooks (used by the screenshot tests, never by a normal launch) ----
const arg = name => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : null; };
const flag = name => process.argv.includes('--' + name);
const testDir = arg('user-data');
app.setName('CountdownWidget');
app.setPath('userData', testDir || path.join(app.getPath('appData'), 'CountdownWidget'));
const eventsPath = arg('events-file') || path.join(app.getPath('userData'), 'events.json');
const settingsPath = path.join(app.getPath('userData'), 'settings.json');

if (!testDir && !app.requestSingleInstanceLock()) { app.quit(); }

const SAMPLE = `// One line per event, India time (24-hour clock). Copy a line to add another event, then save.
// The look is picked from the name. To choose it yourself, add a theme:
//   { "name": "Maths", "date": "2027-03-01 09:30", "theme": "exam" },
// Themes: ${Core.THEME_IDS.join(', ')}
[
  { "name": "New Year 2027 (sample)", "date": "2027-01-01 00:00" },
]
`;

// ---- Settings: size, position, always on top ----
let settings = { scale: 1, onTop: false };
try { settings = Object.assign(settings, JSON.parse(fs.readFileSync(settingsPath, 'utf8'))); } catch (e) { /* first run */ }
const saveSettings = () => { try { fs.mkdirSync(path.dirname(settingsPath), { recursive: true }); fs.writeFileSync(settingsPath, JSON.stringify(settings)); } catch (e) { /* read-only disk: carry on */ } };
const clampScale = s => Math.min(3, Math.max(0.6, s));
settings.scale = clampScale(Number(arg('scale') || settings.scale) || 1);

let widget = null, eventsWin = null, tray = null;
let contentSize = [290, 184];

function createWidget() {
  const wa = screen.getPrimaryDisplay().workArea;
  const w = Math.round(290 * settings.scale), h = Math.round(184 * settings.scale);
  const pos = Number.isFinite(settings.x) && Number.isFinite(settings.y) && visibleAnywhere(settings.x, settings.y)
    ? { x: settings.x, y: settings.y } : { x: wa.x + wa.width - w - 24, y: wa.y + 24 };
  widget = new BrowserWindow({
    ...pos, width: w, height: h, useContentSize: true, frame: false, transparent: true, resizable: false, maximizable: false,
    minimizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false, show: false, title: 'Countdown',
    icon: path.join(__dirname, '../assets/icon.png'), alwaysOnTop: !!settings.onTop,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  widget.setMenuBarVisibility(false);
  widget.loadFile(path.join(__dirname, 'index.html'));
  widget.once('ready-to-show', () => widget.show());
  widget.on('moved', () => { const [x, y] = widget.getPosition(); settings.x = x; settings.y = y; saveSettings(); });
  widget.on('closed', () => { widget = null; });
}
function visibleAnywhere(x, y) { return screen.getAllDisplays().some(d => x >= d.bounds.x - 50 && x < d.bounds.x + d.bounds.width - 50 && y >= d.bounds.y - 20 && y < d.bounds.y + d.bounds.height - 50); }

function openEventsWindow() {
  if (eventsWin) { if (eventsWin.isMinimized()) eventsWin.restore(); eventsWin.show(); eventsWin.focus(); return; }
  eventsWin = new BrowserWindow({
    width: 700, height: 470, title: 'Countdown Events', autoHideMenuBar: true, minimizable: false, maximizable: false, resizable: false,
    icon: path.join(__dirname, '../assets/icon.png'), show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  eventsWin.setMenu(null);
  eventsWin.loadFile(path.join(__dirname, 'events.html'));
  eventsWin.once('ready-to-show', () => eventsWin.show());
  eventsWin.on('closed', () => { eventsWin = null; });
}

// ---- events.json: created on first run, watched by modification time (editors replace the file when saving) ----
function ensureEventsFile() {
  if (fs.existsSync(eventsPath)) return;
  fs.mkdirSync(path.dirname(eventsPath), { recursive: true });
  fs.writeFileSync(eventsPath, SAMPLE);
}
let lastMtime = -1;
function pushEvents(force) {
  let mtime = -2, text = null, error = false;
  try { mtime = fs.statSync(eventsPath).mtimeMs; } catch (e) { /* missing */ }
  if (!force && mtime === lastMtime) return;
  lastMtime = mtime;
  try { text = fs.readFileSync(eventsPath, 'utf8'); } catch (e) { error = true; }
  for (const w of [widget, eventsWin]) if (w && !w.isDestroyed()) w.webContents.send('events', { text, error });
}
function writeEvents(list) {
  const lines = list.map(e => '  ' + JSON.stringify(e.theme ? { date: e.date, name: e.name, theme: e.theme } : { date: e.date, name: e.name }));
  const tmp = eventsPath + '.tmp';
  fs.mkdirSync(path.dirname(eventsPath), { recursive: true });
  fs.writeFileSync(tmp, '[\n' + lines.join(',\n') + (lines.length ? '\n' : '') + ']\n');
  fs.renameSync(tmp, eventsPath);
  pushEvents(true);
}

// ---- Moving and resizing. The window is frameless and transparent, and Windows doesn't let such a window be
// dragged or resized by its edges, so the pointer is followed by hand. ----
let follow = null;
function startFollow(onMove) {
  stopFollow();
  const start = screen.getCursorScreenPoint(), b = widget.getBounds();
  follow = setInterval(() => { if (!widget) return stopFollow(); const p = screen.getCursorScreenPoint(); onMove(p.x - start.x, p.y - start.y, b); }, 8);
}
function stopFollow() { if (follow) { clearInterval(follow); follow = null; } }
ipcMain.on('drag-start', () => { if (widget) startFollow((dx, dy, b) => widget.setPosition(Math.round(b.x + dx), Math.round(b.y + dy))); });
ipcMain.on('resize-start', () => {
  if (!widget) return;
  const startScale = settings.scale;
  startFollow((dx, dy, b) => {
    const k = clampScale((b.width + dx) / 290 * 1);
    settings.scale = k;
    const ratio = k / startScale;
    widget.setContentSize(Math.round(b.width * ratio), Math.round(b.height * ratio));
    widget.webContents.send('scale', k);
  });
});
// The page reports every mouse-up here, so a drag always ends.
ipcMain.on('mouse-up', () => { if (follow) { stopFollow(); saveSettings(); } });

function setScale(k) {
  settings.scale = clampScale(k); saveSettings();
  if (widget) widget.webContents.send('scale', settings.scale);
}
ipcMain.handle('get-scale', () => settings.scale);
ipcMain.on('size', (_e, w, h) => {
  contentSize = [w, h];
  if (widget && !widget.isDestroyed()) widget.setContentSize(w, h);
});
ipcMain.on('open-events', openEventsWindow);
ipcMain.on('open-file', () => { ensureEventsFile(); shell.openPath(eventsPath); });
ipcMain.on('widget-ready', e => { lastMtime = -1; pushEvents(true); });
ipcMain.handle('read-events', () => { try { return { text: fs.readFileSync(eventsPath, 'utf8') }; } catch (e) { return { text: '[]' }; } });
ipcMain.handle('write-events', (_e, list) => { try { writeEvents(list); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } });

function buildMenu() {
  const sizes = [['Small', 0.75], ['Normal', 1], ['Large', 1.5], ['Extra Large', 2]];
  return Menu.buildFromTemplate([
    { label: 'Add or Edit Events…', click: openEventsWindow },
    { label: 'Open File', click: () => { ensureEventsFile(); shell.openPath(eventsPath); } },
    { type: 'separator' },
    { label: 'Size', submenu: sizes.map(([label, k]) => ({ label, type: 'radio', checked: Math.abs(settings.scale - k) < 0.02, click: () => setScale(k) })) },
    { label: 'Keep on Top', type: 'checkbox', checked: !!settings.onTop, click: i => { settings.onTop = i.checked; saveSettings(); if (widget) widget.setAlwaysOnTop(i.checked, 'floating'); } },
    { label: 'Start at Login', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: i => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);
}
ipcMain.on('menu', () => { if (widget) buildMenu().popup({ window: widget }); });

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '../assets/tray.png')));
  tray.setToolTip('Countdown');
  const show = () => { if (!widget) createWidget(); widget.show(); widget.moveTop(); };
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show Widget', click: show }, { label: 'Add or Edit Events…', click: openEventsWindow }, { type: 'separator' }, { label: 'Quit', click: () => app.quit() },
  ]));
  tray.on('click', show);
}

app.on('second-instance', () => { if (widget) { widget.show(); widget.moveTop(); } openEventsWindow(); });
app.on('window-all-closed', e => e.preventDefault());   // the widget stays until Quit

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  if (!arg('events-file')) ensureEventsFile();
  createWidget();
  if (!testDir) createTray();
  setInterval(() => pushEvents(false), 1000);

  if (flag('selftest')) return require('./' + 'selftest')({ app, getWidget: () => widget, openEvents: openEventsWindow, getEvents: () => eventsWin, eventsPath, setScale, settings });
  const shot = arg('shot');                      // test: save a picture of the widget and quit
  if (shot) {
    await new Promise(r => setTimeout(r, 2500));
    if (flag('events-window')) { openEventsWindow(); await new Promise(r => setTimeout(r, 1500)); }
    const win = flag('events-window') ? eventsWin : widget;
    const img = await win.webContents.capturePage();
    fs.writeFileSync(shot, img.toPNG());
    const [w, h] = widget.getContentSize();
    console.log(JSON.stringify({ widgetContent: [w, h], reported: contentSize, scale: settings.scale }));
    app.exit(0);
  }
});
