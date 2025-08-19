"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var electron_1 = require("electron");
// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
electron_1.contextBridge.exposeInMainWorld('electronAPI', {
    // Notifications
    showNotification: function (title, body, severity) {
        return electron_1.ipcRenderer.invoke('show-notification', title, body, severity);
    },
    // Security status updates
    updateSecurityStatus: function (status) {
        return electron_1.ipcRenderer.invoke('update-security-status', status);
    },
    // App information
    getAppInfo: function () { return electron_1.ipcRenderer.invoke('get-app-info'); },
    // Window controls
    minimizeToTray: function () { return electron_1.ipcRenderer.invoke('minimize-to-tray'); },
    // Platform detection
    platform: process.platform,
    // Version info
    versions: {
        node: process.versions.node,
        chrome: process.versions.chrome,
        electron: process.versions.electron
    }
});
