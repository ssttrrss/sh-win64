import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Notifications
  showNotification: (title: string, body: string, severity?: 'info' | 'warning' | 'critical') =>
    ipcRenderer.invoke('show-notification', title, body, severity),

  // Security status updates
  updateSecurityStatus: (status: 'ok' | 'warning' | 'critical') =>
    ipcRenderer.invoke('update-security-status', status),

  // App information
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),

  // Window controls
  minimizeToTray: () => ipcRenderer.invoke('minimize-to-tray'),

  // Platform detection
  platform: process.platform,
  
  // Version info
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron
  }
});

// Type definitions for the exposed API
declare global {
  interface Window {
    electronAPI: {
      showNotification: (title: string, body: string, severity?: 'info' | 'warning' | 'critical') => Promise<boolean>;
      updateSecurityStatus: (status: 'ok' | 'warning' | 'critical') => Promise<boolean>;
      getAppInfo: () => Promise<{
        version: string;
        name: string;
        platform: string;
        isPackaged: boolean;
      }>;
      minimizeToTray: () => Promise<boolean>;
      platform: string;
      versions: {
        node: string;
        chrome: string;
        electron: string;
      };
    };
  }
}
