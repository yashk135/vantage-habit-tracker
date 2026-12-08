const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  net,
  Notification,
  protocol,
  session,
  shell,
  Tray,
  nativeImage,
} = require('electron');

const OAUTH_LOOPBACK_PORT = 48215;

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'vantage',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

app.setAppUserModelId('com.vantage.habittracker');

let mainWindow = null;
let tray = null;
let oauthServer = null;
let oauthTimeout = null;
let isQuitting = false;

function getDistDir() {
  return path.join(__dirname, '..', 'dist');
}

function getIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'dist', 'icon-512.png'),
    path.join(__dirname, '..', 'public', 'icon-512.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function registerDistProtocol() {
  const distDir = path.resolve(getDistDir());
  protocol.handle('vantage', (request) => {
    const url = new URL(request.url);
    let reqPath = decodeURIComponent(url.pathname || '/');
    if (reqPath === '/' || reqPath === '') reqPath = '/index.html';

    let filePath = path.resolve(distDir, reqPath.replace(/^\/+/, ''));
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html');
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });
}

function closeOAuthServer() {
  if (oauthTimeout) {
    clearTimeout(oauthTimeout);
    oauthTimeout = null;
  }
  if (oauthServer) {
    try {
      oauthServer.close();
    } catch {
      // Ignore already-closed server
    }
    oauthServer = null;
  }
}

function focusMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function renderOAuthCompleteHtml(hasCodeOrError) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>VANTAGE Sign In</title>
    <style>
      body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#111113; color:#faf9f7; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; }
      .card { background:#18181b; border:1px solid rgba(255,255,255,0.12); border-radius:16px; padding:28px 32px; max-width:420px; text-align:center; }
      h1 { font-size:1.15rem; margin:0 0 8px; }
      p { color:#a1a1aa; font-size:0.9rem; margin:0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Returned to VANTAGE Desktop</h1>
      <p id="msg">${hasCodeOrError ? 'Authentication completed. You can close this browser tab and return to VANTAGE.' : 'Completing authentication...'}</p>
    </div>
    <script>
      if (window.location.hash && window.location.hash.length > 1) {
        fetch('/auth/hash?' + window.location.hash.slice(1)).then(function() {
          var el = document.getElementById('msg');
          if (el) el.textContent = 'Signed in! You can close this tab and return to VANTAGE Desktop.';
        });
      }
      setTimeout(function() { try { window.close(); } catch (e) {} }, 1200);
    </script>
  </body>
</html>`;
}

function startOAuthLoopbackServer() {
  closeOAuthServer();
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = req.url || '/';
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : OAUTH_LOOPBACK_PORT;

      if (reqUrl.startsWith('/auth/hash')) {
        const query = reqUrl.includes('?') ? reqUrl.slice(reqUrl.indexOf('?') + 1) : '';
        if (mainWindow && query) {
          mainWindow.webContents.send(
            'vantage:auth-callback',
            `http://127.0.0.1:${port}/auth/callback#${query}`
          );
          focusMainWindow();
        }
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('OK');
        setTimeout(closeOAuthServer, 500);
        return;
      }

      if (reqUrl.startsWith('/auth/callback')) {
        const fullUrl = `http://127.0.0.1:${port}${reqUrl}`;
        const hasQuery = reqUrl.includes('code=') || reqUrl.includes('error=');
        if (mainWindow && hasQuery) {
          mainWindow.webContents.send('vantage:auth-callback', fullUrl);
          focusMainWindow();
          setTimeout(closeOAuthServer, 600);
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderOAuthCompleteHtml(hasQuery));
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    server.once('error', () => {
      // If preferred port is busy, fall back cleanly to an ephemeral localhost port
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        oauthServer = server;
        oauthTimeout = setTimeout(closeOAuthServer, 5 * 60 * 1000);
        resolve(`http://127.0.0.1:${port}/auth/callback`);
      });
    });

    server.listen(OAUTH_LOOPBACK_PORT, '127.0.0.1', () => {
      oauthServer = server;
      oauthTimeout = setTimeout(closeOAuthServer, 5 * 60 * 1000);
      resolve(`http://127.0.0.1:${OAUTH_LOOPBACK_PORT}/auth/callback`);
    });

    server.once('close', () => {
      if (oauthServer === server) oauthServer = null;
    });

    setTimeout(() => {
      if (!server.listening) reject(new Error('Failed to start OAuth callback server'));
    }, 3000);
  });
}

function createWindow() {
  const iconPath = getIconPath();
  mainWindow = new BrowserWindow({
    width: 1340,
    height: 860,
    minWidth: 380,
    minHeight: 620,
    backgroundColor: '#111113',
    title: 'VANTAGE — Self-Competition Habit Arena',
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting && tray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadURL('vantage://app/index.html');
  }
}

function createTray() {
  const iconPath = getIconPath();
  if (!iconPath) return;
  const img = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('VANTAGE Habit Arena');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: 'Open VANTAGE',
        click: () => focusMainWindow(),
      },
      { type: 'separator' },
      {
        label: 'Quit VANTAGE',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ])
  );
  tray.on('click', () => focusMainWindow());
}

const singleLock = app.requestSingleInstanceLock();
if (!singleLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    focusMainWindow();
  });

  app.whenReady()
    .then(() => {
      registerDistProtocol();

      session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
        cb(permission === 'notifications' || permission === 'clipboard-read');
      });

      ipcMain.handle('vantage:oauth-start', () => startOAuthLoopbackServer());
      ipcMain.handle('vantage:open-external', (_ev, url) => {
        if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
          return shell.openExternal(url);
        }
        return undefined;
      });
      ipcMain.handle('vantage:notify', (_ev, payload) => {
        if (!Notification.isSupported()) return false;
        const n = new Notification({
          title: String(payload?.title || 'VANTAGE'),
          body: String(payload?.body || ''),
          icon: getIconPath(),
        });
        n.on('click', () => focusMainWindow());
        n.show();
        return true;
      });

      createWindow();
      try {
        createTray();
      } catch {
        // Tray optional if icon theme fails
      }
    })
    .catch(() => {
      app.quit();
    });

  app.on('before-quit', () => {
    isQuitting = true;
    closeOAuthServer();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !tray) {
      app.quit();
    }
  });
}
