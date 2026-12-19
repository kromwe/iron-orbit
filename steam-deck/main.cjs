'use strict';

const {app, BrowserWindow, ipcMain, Menu, protocol, session} = require('electron');
const {readFile} = require('node:fs/promises');
const path = require('node:path');

const origin = 'orbit://game';
const root = path.join(__dirname, 'game');
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wav': 'audio/wav', '.flac': 'audio/flac'
};
const csp = [
  "default-src 'none'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "connect-src 'self'",
  "manifest-src 'self'", "worker-src 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'none'"
].join('; ');

protocol.registerSchemesAsPrivileged([{scheme: 'orbit', privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true
}}]);

app.setName('Iron Orbit Steam Deck');
app.setPath('userData', path.join(app.getPath('appData'), 'Iron Orbit Steam Deck'));
app.enableSandbox();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
let window;

function isGameURL(value) {
  const url = new URL(value);
  return url.protocol === 'orbit:' && url.host === 'game' && !url.username && !url.password;
}

async function gameResponse(request) {
  if (!isGameURL(request.url) || request.method !== 'GET') return new Response(null, {status: 403});
  try {
    const pathname = decodeURIComponent(new URL(request.url).pathname);
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    const type = mime[path.extname(file)];
    if (!file.startsWith(root + path.sep) || !type) return new Response(null, {status: 404});
    return new Response(await readFile(file), {headers: {
      'Content-Type': type, 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff'
    }});
  } catch {
    return new Response(null, {status: 404});
  }
}

async function openGame() {
  Menu.setApplicationMenu(null);
  protocol.handle('orbit', gameResponse);
  const gameSession = session.defaultSession;
  gameSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  gameSession.setPermissionCheckHandler(() => false);
  gameSession.webRequest.onBeforeRequest((details, callback) => {
    callback({cancel: !isGameURL(details.url) && !/^(data|blob):/.test(details.url)});
  });

  window = new BrowserWindow({
    width: 1280, height: 800, fullscreen: !process.argv.includes('--windowed'),
    backgroundColor: '#101820', title: 'Iron Orbit — Steam Deck Edition', autoHideMenuBar: true, frame: false,
    icon: path.join(root, 'icon512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true
    }
  });
  const contents = window.webContents;
  contents.setWindowOpenHandler(() => ({action: 'deny'}));
  contents.on('will-navigate', event => event.preventDefault());
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F10' || (input.alt && input.key === 'F4')) {
      event.preventDefault();
      app.quit();
    }
    if (input.key === 'F11') {
      event.preventDefault();
      window.setFullScreen(!window.isFullScreen());
    }
  });
  ipcMain.on('preview:quit', event => {
    const frame = event.senderFrame;
    if (event.sender === contents && frame?.parent === null && isGameURL(frame.url)) app.quit();
  });
  await window.loadURL(origin + '/index.html');
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!window?.isDestroyed()) {
      window?.restore();
      window?.focus();
    }
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(openGame).catch(error => {
    console.error(error);
    app.exit(1);
  });
}
