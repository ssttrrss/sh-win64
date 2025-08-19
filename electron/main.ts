import { app, BrowserWindow, Tray, Menu, ipcMain, Notification, shell, nativeImage } from 'electron';
import { spawn, ChildProcess, exec } from 'child_process';
import * as path from 'path';
import { fileURLToPath } from 'url';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
  app.quit();
}

class ShabakawySecurity {
  private mainWindow: BrowserWindow | null = null;
  private tray: Tray | null = null;
  private serverProcess: ChildProcess | null = null;
  private isServerRunning = false;
  private securityStatus: 'ok' | 'warning' | 'critical' = 'ok';

  constructor() {
    this.setupApp();
  }

  private setupApp(): void {
    // This method will be called when Electron has finished initialization
    app.whenReady().then(() => {
      // Optional: change MAC at launch if enabled (Linux/macOS only, requires sudo)
      this.tryAutoMacChange();
      // Install OS auto-launch integration on first run
      this.setupAutoLaunchIntegration().catch(err => console.warn('Auto-launch setup failed:', err));
      this.createWindow();
      this.createTray();
      this.startServer();
      this.setupIPC();
      
      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          this.createWindow();
        }
      });
    });

    app.on('window-all-closed', () => {
      // Keep app running in background on macOS
      if (process.platform !== 'darwin') {
        this.cleanup();
        app.quit();
      }
    });

    app.on('before-quit', () => {
      this.cleanup();
    });
  }

  private createWindow(): void {
    // Create the browser window
    this.mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      minWidth: 800,
      minHeight: 600,
      icon: this.getAppIcon(),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js'),
        webSecurity: true,
        allowRunningInsecureContent: false
      },
      titleBarStyle: 'default',
      show: false // Don't show until ready
    });

    // Load the app
    if (app.isPackaged) {
      // Production: load from built files
      this.mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    } else {
      // Development: load from dev server
      this.mainWindow.loadURL('http://localhost:3000');
      this.mainWindow.webContents.openDevTools();
    }

    // Show window when ready
    this.mainWindow.once('ready-to-show', () => {
      this.mainWindow?.show();
      this.updateTrayStatus();
    });

    // Handle window closed
    this.mainWindow.on('closed', () => {
      this.mainWindow = null;
    });

    // Handle minimize to tray
    this.mainWindow.on('minimize' as any, (event: any) => {
      if (this.tray) {
        event.preventDefault();
        this.mainWindow?.hide();
        this.showNotification('Shabakawy Network Monitor', 'Application minimized to system tray');
      }
    });

    // Handle external links
    this.mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url);
      return { action: 'deny' };
    });

    // Set Content Security Policy
    this.mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
            "connect-src 'self' http://localhost:* ws://localhost:* wss://localhost:*; " +
            "img-src 'self' data: blob:; " +
            "font-src 'self' data:;"
          ]
        }
      });
    });
  }

  private createTray(): void {
    const trayIcon = this.getTrayIcon();
    this.tray = new Tray(trayIcon);
    
    this.updateTrayContextMenu();
    
    this.tray.setToolTip('Shabakawy Network Security Monitor');
    
    // Double click to show/hide window
    this.tray.on('double-click', () => {
      this.toggleWindow();
    });
  }

  private updateTrayContextMenu(): void {
    if (!this.tray) return;

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Shabakawy Network Monitor',
        type: 'normal',
        enabled: false
      },
      { type: 'separator' },
      {
        label: `Status: ${this.getStatusText()}`,
        type: 'normal',
        enabled: false
      },
      {
        label: `Server: ${this.isServerRunning ? 'Running' : 'Stopped'}`,
        type: 'normal',
        enabled: false
      },
      { type: 'separator' },
      {
        label: 'Show Window',
        type: 'normal',
        click: () => this.showWindow()
      },
      {
        label: 'Hide Window',
        type: 'normal',
        click: () => this.hideWindow()
      },
      { type: 'separator' },
      {
        label: 'Auto-Start',
        type: 'checkbox',
        checked: app.getLoginItemSettings().openAtLogin,
        click: (menuItem) => {
          app.setLoginItemSettings({
            openAtLogin: menuItem.checked,
            openAsHidden: true
          });
        }
      },
      { type: 'separator' },
      {
        label: 'Restart Server',
        type: 'normal',
        click: () => this.restartServer()
      },
      {
        label: 'Open Logs',
        type: 'normal',
        click: () => {
          const logsPath = path.join(app.getPath('userData'), 'logs');
          shell.openPath(logsPath);
        }
      },
      { type: 'separator' },
      {
        label: 'Quit',
        type: 'normal',
        click: () => {
          this.cleanup();
          app.quit();
        }
      }
    ]);

    this.tray.setContextMenu(contextMenu);
  }

  private startServer(): void {
    if (this.serverProcess) {
      return; // Server already running
    }

    try {
      const serverPath = app.isPackaged 
        ? path.join(process.resourcesPath, 'app', 'server', 'index.js')
        : path.join(__dirname, '../server/index.ts');
      
      const command = app.isPackaged ? 'node' : 'tsx';
      const userData = app.getPath('userData');
      this.serverProcess = spawn(command, [serverPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, NODE_ENV: app.isPackaged ? 'production' : 'development', SHABAKAWY_DB_DIR: userData }
      });

      this.serverProcess.stdout?.on('data', (data) => {
        console.log(`Server: ${data}`);
        if (data.toString().includes('running on port')) {
          this.isServerRunning = true;
          this.updateTrayStatus();
        }
      });

      this.serverProcess.stderr?.on('data', (data) => {
        console.error(`Server Error: ${data}`);
      });

      this.serverProcess.on('close', (code) => {
        console.log(`Server process exited with code ${code}`);
        this.isServerRunning = false;
        this.updateTrayStatus();
        
        // Restart server if it crashes unexpectedly
        if (code !== 0 && code !== null) {
          setTimeout(() => this.startServer(), 5000);
        }
      });

      this.serverProcess.on('error', (error) => {
        console.error('Failed to start server:', error);
        this.isServerRunning = false;
        this.updateTrayStatus();
      });

    } catch (error) {
      console.error('Error starting server:', error);
      this.showNotification('Server Error', 'Failed to start network monitoring server');
    }
  }

  private restartServer(): void {
    this.stopServer();
    setTimeout(() => this.startServer(), 2000);
  }

  private stopServer(): void {
    if (this.serverProcess) {
      this.serverProcess.kill();
      this.serverProcess = null;
      this.isServerRunning = false;
      this.updateTrayStatus();
    }
  }

  private setupIPC(): void {
    // Handle security alerts from renderer
    ipcMain.handle('show-notification', async (event, title: string, body: string, severity: 'info' | 'warning' | 'critical' = 'info') => {
      this.showNotification(title, body);
      
      // Update security status
      if (severity === 'critical') {
        this.securityStatus = 'critical';
      } else if (severity === 'warning' && this.securityStatus !== 'critical') {
        this.securityStatus = 'warning';
      }
      
      this.updateTrayStatus();
      return true;
    });

    // Handle status updates
    ipcMain.handle('update-security-status', async (event, status: 'ok' | 'warning' | 'critical') => {
      this.securityStatus = status;
      this.updateTrayStatus();
      return true;
    });

    // Get app info
    ipcMain.handle('get-app-info', async () => {
      return {
        version: app.getVersion(),
        name: app.getName(),
        platform: process.platform,
        isPackaged: app.isPackaged
      };
    });

    // Window controls
    ipcMain.handle('minimize-to-tray', async () => {
      this.hideWindow();
      return true;
    });

    // Auto-start toggle from renderer
    ipcMain.handle('set-auto-start', async (_evt, enable: boolean) => {
      app.setLoginItemSettings({ openAtLogin: enable, openAsHidden: true });
      return app.getLoginItemSettings().openAtLogin;
    });

    // Request MAC change
    ipcMain.handle('change-mac', async (_evt, iface: string, newMac?: string) => {
      try {
        await this.changeMacAddress(iface, newMac);
        return { success: true };
      } catch (e: any) {
        return { success: false, error: e?.message || String(e) };
      }
    });
  }

  private showNotification(title: string, body: string): void {
    if (Notification.isSupported()) {
      const notification = new Notification({
        title,
        body,
        icon: this.getAppIcon(),
        silent: false
      });

      notification.on('click', () => {
        this.showWindow();
      });

      notification.show();
    }
  }

  private toggleWindow(): void {
    if (this.mainWindow?.isVisible()) {
      this.hideWindow();
    } else {
      this.showWindow();
    }
  }

  private showWindow(): void {
    if (this.mainWindow) {
      this.mainWindow.show();
      this.mainWindow.focus();
    } else {
      this.createWindow();
    }
  }

  private hideWindow(): void {
    this.mainWindow?.hide();
  }

  private updateTrayStatus(): void {
    if (!this.tray) return;

    const icon = this.getTrayIcon();
    this.tray.setImage(icon);
    this.tray.setToolTip(`Shabakawy Network Monitor - ${this.getStatusText()}`);
    this.updateTrayContextMenu();
  }

  private getStatusText(): string {
    if (!this.isServerRunning) return 'Server Offline';
    
    switch (this.securityStatus) {
      case 'critical': return 'Under Attack';
      case 'warning': return 'Threats Detected';
      case 'ok': return 'Secure';
      default: return 'Unknown';
    }
  }

  private getTrayIcon(): Electron.NativeImage {
    const iconName = this.isServerRunning 
      ? (this.securityStatus === 'critical' ? 'tray-red' : 
         this.securityStatus === 'warning' ? 'tray-yellow' : 'tray-green')
      : 'tray-gray';
    
    // Create a simple colored icon if assets don't exist
    const size = process.platform === 'darwin' ? 16 : 24;
    const canvas = require('canvas').createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    
    // Draw circle
    ctx.fillStyle = this.getStatusColor();
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2 - 2, 0, 2 * Math.PI);
    ctx.fill();
    
    // Draw shield icon
    ctx.fillStyle = 'white';
    ctx.font = `${size-6}px Arial`;
    ctx.textAlign = 'center';
    ctx.fillText('🛡', size/2, size/2 + 2);
    
    return nativeImage.createFromDataURL(canvas.toDataURL());
  }

  private getAppIcon(): Electron.NativeImage {
    // Return a default icon - in production you'd have proper icon files
    const size = 64;
    const canvas = require('canvas').createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    
    // Draw app icon
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'white';
    ctx.font = `${size/2}px Arial`;
    ctx.textAlign = 'center';
    ctx.fillText('🛡', size/2, size/2 + size/8);
    
    return nativeImage.createFromDataURL(canvas.toDataURL());
  }

  private getStatusColor(): string {
    if (!this.isServerRunning) return '#6b7280'; // gray
    
    switch (this.securityStatus) {
      case 'critical': return '#ef4444'; // red
      case 'warning': return '#f59e0b'; // yellow
      case 'ok': return '#10b981'; // green
      default: return '#6b7280'; // gray
    }
  }

  private cleanup(): void {
    this.stopServer();
    
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
    }
  }

  private async setupAutoLaunchIntegration(): Promise<void> {
    // Respect tray toggle as the source of truth
    const enable = true; // install integration; actual openAtLogin toggled via tray/IPC
    const appName = app.getName();
    const exePath = process.execPath;

    if (process.platform === 'linux') {
      try {
        // Use XDG autostart .desktop as user-level auto-launch
        const fs = require('fs');
        const os = require('os');
        const path = require('path');
        const autostartDir = path.join(os.homedir(), '.config', 'autostart');
        const desktopFile = path.join(autostartDir, `${appName}.desktop`);
        if (!fs.existsSync(autostartDir)) fs.mkdirSync(autostartDir, { recursive: true });
        const desktopContent = [
          '[Desktop Entry]',
          'Type=Application',
          `Name=${appName}`,
          `Exec="${exePath}"`,
          'X-GNOME-Autostart-enabled=true',
          'Hidden=false',
          'NoDisplay=false'
        ].join('\n');
        fs.writeFileSync(desktopFile, desktopContent, 'utf8');
      } catch (e) {
        console.warn('Linux autostart setup failed:', e);
      }
      return;
    }

    if (process.platform === 'darwin') {
      try {
        // Electron's login item settings suffice for user login; ensure enabled based on setting
        app.setLoginItemSettings({ openAtLogin: app.getLoginItemSettings().openAtLogin, openAsHidden: true });
      } catch (e) {
        console.warn('macOS login item setup failed:', e);
      }
      return;
    }

    if (process.platform === 'win32') {
      try {
        // Write Run registry key for current user
        const Registry = require('winreg');
        const regKey = new Registry({ hive: Registry.HKCU, key: '\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' });
        await new Promise<void>((resolve, reject) => {
          regKey.set(appName, Registry.REG_SZ, `"${exePath}"`, (err: any) => err ? reject(err) : resolve());
        });
      } catch (e) {
        console.warn('Windows Run registry setup failed:', e);
      }
      return;
    }
  }

  // Best-effort MAC change with safety checks (Linux/macOS). Requires appropriate permissions.
  private async tryAutoMacChange(): Promise<void> {
    const enableAutoMac = process.env.SHABAKAWY_AUTO_MAC === '1';
    const iface = process.env.SHABAKAWY_MAC_IFACE || '';
    const mac = process.env.SHABAKAWY_MAC || '';
    if (!enableAutoMac || !iface) return;
    try {
      await this.changeMacAddress(iface, mac || undefined);
      this.showNotification('MAC Address Updated', `Interface ${iface} MAC updated`);
    } catch (err) {
      console.warn('Auto MAC change failed:', err);
    }
  }

  private changeMacAddress(iface: string, newMac?: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const platform = process.platform;
      if (platform === 'win32') {
        return reject(new Error('MAC change not supported automatically on Windows'));
      }
      // Fallback MAC randomizer
      const genMac = () => '02:XX:XX:XX:XX:XX'.replace(/X/g, () => '0123456789ABCDEF'[Math.floor(Math.random()*16)]);
      const mac = newMac && /^[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}$/.test(newMac) ? newMac : genMac();
      const downCmd = platform === 'darwin' ? `sudo ifconfig ${iface} down` : `sudo ip link set ${iface} down`;
      const setCmd = platform === 'darwin' ? `sudo ifconfig ${iface} ether ${mac}` : `sudo ip link set ${iface} address ${mac}`;
      const upCmd = platform === 'darwin' ? `sudo ifconfig ${iface} up` : `sudo ip link set ${iface} up`;
      exec(`${downCmd} && ${setCmd} && ${upCmd}`, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }
}

// Create the application instance
new ShabakawySecurity();
