const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vantageDesktop', {
  isElectron: true,
  platform: process.platform,
  getOAuthRedirectUrl: () => ipcRenderer.invoke('vantage:oauth-start'),
  openExternal: (url) => ipcRenderer.invoke('vantage:open-external', url),
  notify: (title, body) => ipcRenderer.invoke('vantage:notify', { title, body }),
  onAuthCallback: (callback) => {
    const listener = (_event, url) => callback(url);
    ipcRenderer.on('vantage:auth-callback', listener);
    return () => ipcRenderer.removeListener('vantage:auth-callback', listener);
  },
});
