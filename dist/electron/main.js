"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
var electron_1 = require("electron");
var child_process_1 = require("child_process");
var path = require("path");
// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
    electron_1.app.quit();
}
var ShabakawySecurity = /** @class */ (function () {
    function ShabakawySecurity() {
        this.mainWindow = null;
        this.tray = null;
        this.serverProcess = null;
        this.isServerRunning = false;
        this.securityStatus = 'ok';
        this.setupApp();
    }
    ShabakawySecurity.prototype.setupApp = function () {
        var _this = this;
        // This method will be called when Electron has finished initialization
        electron_1.app.whenReady().then(function () {
            // Optional: change MAC at launch if enabled (Linux/macOS only, requires sudo)
            _this.tryAutoMacChange();
            // Install OS auto-launch integration on first run
            _this.setupAutoLaunchIntegration().catch(function (err) { return console.warn('Auto-launch setup failed:', err); });
            _this.createWindow();
            _this.createTray();
            _this.startServer();
            _this.setupIPC();
            electron_1.app.on('activate', function () {
                if (electron_1.BrowserWindow.getAllWindows().length === 0) {
                    _this.createWindow();
                }
            });
        });
        electron_1.app.on('window-all-closed', function () {
            // Keep app running in background on macOS
            if (process.platform !== 'darwin') {
                _this.cleanup();
                electron_1.app.quit();
            }
        });
        electron_1.app.on('before-quit', function () {
            _this.cleanup();
        });
    };
    ShabakawySecurity.prototype.createWindow = function () {
        var _this = this;
        // Create the browser window
        this.mainWindow = new electron_1.BrowserWindow({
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
        if (electron_1.app.isPackaged) {
            // Production: load from built files
            this.mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
        }
        else {
            // Development: load from dev server
            this.mainWindow.loadURL('http://localhost:3000');
            this.mainWindow.webContents.openDevTools();
        }
        // Show window when ready
        this.mainWindow.once('ready-to-show', function () {
            var _a;
            (_a = _this.mainWindow) === null || _a === void 0 ? void 0 : _a.show();
            _this.updateTrayStatus();
        });
        // Handle window closed
        this.mainWindow.on('closed', function () {
            _this.mainWindow = null;
        });
        // Handle minimize to tray
        this.mainWindow.on('minimize', function (event) {
            var _a;
            if (_this.tray) {
                event.preventDefault();
                (_a = _this.mainWindow) === null || _a === void 0 ? void 0 : _a.hide();
                _this.showNotification('Shabakawy Network Monitor', 'Application minimized to system tray');
            }
        });
        // Handle external links
        this.mainWindow.webContents.setWindowOpenHandler(function (_a) {
            var url = _a.url;
            electron_1.shell.openExternal(url);
            return { action: 'deny' };
        });
        // Set Content Security Policy
        this.mainWindow.webContents.session.webRequest.onHeadersReceived(function (details, callback) {
            callback({
                responseHeaders: __assign(__assign({}, details.responseHeaders), { 'Content-Security-Policy': [
                        "default-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
                            "connect-src 'self' http://localhost:* ws://localhost:* wss://localhost:*; " +
                            "img-src 'self' data: blob:; " +
                            "font-src 'self' data:;"
                    ] })
            });
        });
    };
    ShabakawySecurity.prototype.createTray = function () {
        var _this = this;
        var trayIcon = this.getTrayIcon();
        this.tray = new electron_1.Tray(trayIcon);
        this.updateTrayContextMenu();
        this.tray.setToolTip('Shabakawy Network Security Monitor');
        // Double click to show/hide window
        this.tray.on('double-click', function () {
            _this.toggleWindow();
        });
    };
    ShabakawySecurity.prototype.updateTrayContextMenu = function () {
        var _this = this;
        if (!this.tray)
            return;
        var contextMenu = electron_1.Menu.buildFromTemplate([
            {
                label: 'Shabakawy Network Monitor',
                type: 'normal',
                enabled: false
            },
            { type: 'separator' },
            {
                label: "Status: ".concat(this.getStatusText()),
                type: 'normal',
                enabled: false
            },
            {
                label: "Server: ".concat(this.isServerRunning ? 'Running' : 'Stopped'),
                type: 'normal',
                enabled: false
            },
            { type: 'separator' },
            {
                label: 'Show Window',
                type: 'normal',
                click: function () { return _this.showWindow(); }
            },
            {
                label: 'Hide Window',
                type: 'normal',
                click: function () { return _this.hideWindow(); }
            },
            { type: 'separator' },
            {
                label: 'Auto-Start',
                type: 'checkbox',
                checked: electron_1.app.getLoginItemSettings().openAtLogin,
                click: function (menuItem) {
                    electron_1.app.setLoginItemSettings({
                        openAtLogin: menuItem.checked,
                        openAsHidden: true
                    });
                }
            },
            { type: 'separator' },
            {
                label: 'Restart Server',
                type: 'normal',
                click: function () { return _this.restartServer(); }
            },
            {
                label: 'Open Logs',
                type: 'normal',
                click: function () {
                    var logsPath = path.join(electron_1.app.getPath('userData'), 'logs');
                    electron_1.shell.openPath(logsPath);
                }
            },
            { type: 'separator' },
            {
                label: 'Quit',
                type: 'normal',
                click: function () {
                    _this.cleanup();
                    electron_1.app.quit();
                }
            }
        ]);
        this.tray.setContextMenu(contextMenu);
    };
    ShabakawySecurity.prototype.startServer = function () {
        var _this = this;
        var _a, _b;
        if (this.serverProcess) {
            return; // Server already running
        }
        try {
            var serverPath = electron_1.app.isPackaged
                ? path.join(process.resourcesPath, 'app', 'server', 'index.js')
                : path.join(__dirname, '../server/index.ts');
            var command = electron_1.app.isPackaged ? 'node' : 'tsx';
            var userData = electron_1.app.getPath('userData');
            this.serverProcess = (0, child_process_1.spawn)(command, [serverPath], {
                stdio: ['pipe', 'pipe', 'pipe'],
                env: __assign(__assign({}, process.env), { NODE_ENV: electron_1.app.isPackaged ? 'production' : 'development', SHABAKAWY_DB_DIR: userData })
            });
            (_a = this.serverProcess.stdout) === null || _a === void 0 ? void 0 : _a.on('data', function (data) {
                console.log("Server: ".concat(data));
                if (data.toString().includes('running on port')) {
                    _this.isServerRunning = true;
                    _this.updateTrayStatus();
                }
            });
            (_b = this.serverProcess.stderr) === null || _b === void 0 ? void 0 : _b.on('data', function (data) {
                console.error("Server Error: ".concat(data));
            });
            this.serverProcess.on('close', function (code) {
                console.log("Server process exited with code ".concat(code));
                _this.isServerRunning = false;
                _this.updateTrayStatus();
                // Restart server if it crashes unexpectedly
                if (code !== 0 && code !== null) {
                    setTimeout(function () { return _this.startServer(); }, 5000);
                }
            });
            this.serverProcess.on('error', function (error) {
                console.error('Failed to start server:', error);
                _this.isServerRunning = false;
                _this.updateTrayStatus();
            });
        }
        catch (error) {
            console.error('Error starting server:', error);
            this.showNotification('Server Error', 'Failed to start network monitoring server');
        }
    };
    ShabakawySecurity.prototype.restartServer = function () {
        var _this = this;
        this.stopServer();
        setTimeout(function () { return _this.startServer(); }, 2000);
    };
    ShabakawySecurity.prototype.stopServer = function () {
        if (this.serverProcess) {
            this.serverProcess.kill();
            this.serverProcess = null;
            this.isServerRunning = false;
            this.updateTrayStatus();
        }
    };
    ShabakawySecurity.prototype.setupIPC = function () {
        var _this = this;
        // Handle security alerts from renderer
        electron_1.ipcMain.handle('show-notification', function (event_1, title_1, body_1) {
            var args_1 = [];
            for (var _i = 3; _i < arguments.length; _i++) {
                args_1[_i - 3] = arguments[_i];
            }
            return __awaiter(_this, __spreadArray([event_1, title_1, body_1], args_1, true), void 0, function (event, title, body, severity) {
                if (severity === void 0) { severity = 'info'; }
                return __generator(this, function (_a) {
                    this.showNotification(title, body);
                    // Update security status
                    if (severity === 'critical') {
                        this.securityStatus = 'critical';
                    }
                    else if (severity === 'warning' && this.securityStatus !== 'critical') {
                        this.securityStatus = 'warning';
                    }
                    this.updateTrayStatus();
                    return [2 /*return*/, true];
                });
            });
        });
        // Handle status updates
        electron_1.ipcMain.handle('update-security-status', function (event, status) { return __awaiter(_this, void 0, void 0, function () {
            return __generator(this, function (_a) {
                this.securityStatus = status;
                this.updateTrayStatus();
                return [2 /*return*/, true];
            });
        }); });
        // Get app info
        electron_1.ipcMain.handle('get-app-info', function () { return __awaiter(_this, void 0, void 0, function () {
            return __generator(this, function (_a) {
                return [2 /*return*/, {
                        version: electron_1.app.getVersion(),
                        name: electron_1.app.getName(),
                        platform: process.platform,
                        isPackaged: electron_1.app.isPackaged
                    }];
            });
        }); });
        // Window controls
        electron_1.ipcMain.handle('minimize-to-tray', function () { return __awaiter(_this, void 0, void 0, function () {
            return __generator(this, function (_a) {
                this.hideWindow();
                return [2 /*return*/, true];
            });
        }); });
        // Auto-start toggle from renderer
        electron_1.ipcMain.handle('set-auto-start', function (_evt, enable) { return __awaiter(_this, void 0, void 0, function () {
            return __generator(this, function (_a) {
                electron_1.app.setLoginItemSettings({ openAtLogin: enable, openAsHidden: true });
                return [2 /*return*/, electron_1.app.getLoginItemSettings().openAtLogin];
            });
        }); });
        // Request MAC change
        electron_1.ipcMain.handle('change-mac', function (_evt, iface, newMac) { return __awaiter(_this, void 0, void 0, function () {
            var e_1;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        _a.trys.push([0, 2, , 3]);
                        return [4 /*yield*/, this.changeMacAddress(iface, newMac)];
                    case 1:
                        _a.sent();
                        return [2 /*return*/, { success: true }];
                    case 2:
                        e_1 = _a.sent();
                        return [2 /*return*/, { success: false, error: (e_1 === null || e_1 === void 0 ? void 0 : e_1.message) || String(e_1) }];
                    case 3: return [2 /*return*/];
                }
            });
        }); });
    };
    ShabakawySecurity.prototype.showNotification = function (title, body) {
        var _this = this;
        if (electron_1.Notification.isSupported()) {
            var notification = new electron_1.Notification({
                title: title,
                body: body,
                icon: this.getAppIcon(),
                silent: false
            });
            notification.on('click', function () {
                _this.showWindow();
            });
            notification.show();
        }
    };
    ShabakawySecurity.prototype.toggleWindow = function () {
        var _a;
        if ((_a = this.mainWindow) === null || _a === void 0 ? void 0 : _a.isVisible()) {
            this.hideWindow();
        }
        else {
            this.showWindow();
        }
    };
    ShabakawySecurity.prototype.showWindow = function () {
        if (this.mainWindow) {
            this.mainWindow.show();
            this.mainWindow.focus();
        }
        else {
            this.createWindow();
        }
    };
    ShabakawySecurity.prototype.hideWindow = function () {
        var _a;
        (_a = this.mainWindow) === null || _a === void 0 ? void 0 : _a.hide();
    };
    ShabakawySecurity.prototype.updateTrayStatus = function () {
        if (!this.tray)
            return;
        var icon = this.getTrayIcon();
        this.tray.setImage(icon);
        this.tray.setToolTip("Shabakawy Network Monitor - ".concat(this.getStatusText()));
        this.updateTrayContextMenu();
    };
    ShabakawySecurity.prototype.getStatusText = function () {
        if (!this.isServerRunning)
            return 'Server Offline';
        switch (this.securityStatus) {
            case 'critical': return 'Under Attack';
            case 'warning': return 'Threats Detected';
            case 'ok': return 'Secure';
            default: return 'Unknown';
        }
    };
    ShabakawySecurity.prototype.getTrayIcon = function () {
        var iconName = this.isServerRunning
            ? (this.securityStatus === 'critical' ? 'tray-red' :
                this.securityStatus === 'warning' ? 'tray-yellow' : 'tray-green')
            : 'tray-gray';
        // Create a simple colored icon if assets don't exist
        var size = process.platform === 'darwin' ? 16 : 24;
        var canvas = require('canvas').createCanvas(size, size);
        var ctx = canvas.getContext('2d');
        // Draw circle
        ctx.fillStyle = this.getStatusColor();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, 2 * Math.PI);
        ctx.fill();
        // Draw shield icon
        ctx.fillStyle = 'white';
        ctx.font = "".concat(size - 6, "px Arial");
        ctx.textAlign = 'center';
        ctx.fillText('🛡', size / 2, size / 2 + 2);
        return electron_1.nativeImage.createFromDataURL(canvas.toDataURL());
    };
    ShabakawySecurity.prototype.getAppIcon = function () {
        // Return a default icon - in production you'd have proper icon files
        var size = 64;
        var canvas = require('canvas').createCanvas(size, size);
        var ctx = canvas.getContext('2d');
        // Draw app icon
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = 'white';
        ctx.font = "".concat(size / 2, "px Arial");
        ctx.textAlign = 'center';
        ctx.fillText('🛡', size / 2, size / 2 + size / 8);
        return electron_1.nativeImage.createFromDataURL(canvas.toDataURL());
    };
    ShabakawySecurity.prototype.getStatusColor = function () {
        if (!this.isServerRunning)
            return '#6b7280'; // gray
        switch (this.securityStatus) {
            case 'critical': return '#ef4444'; // red
            case 'warning': return '#f59e0b'; // yellow
            case 'ok': return '#10b981'; // green
            default: return '#6b7280'; // gray
        }
    };
    ShabakawySecurity.prototype.cleanup = function () {
        this.stopServer();
        if (this.tray) {
            this.tray.destroy();
            this.tray = null;
        }
    };
    ShabakawySecurity.prototype.setupAutoLaunchIntegration = function () {
        return __awaiter(this, void 0, void 0, function () {
            var enable, appName, exePath, fs, os, path_1, autostartDir, desktopFile, desktopContent, Registry_1, regKey_1, e_2;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        enable = true;
                        appName = electron_1.app.getName();
                        exePath = process.execPath;
                        if (process.platform === 'linux') {
                            try {
                                fs = require('fs');
                                os = require('os');
                                path_1 = require('path');
                                autostartDir = path_1.join(os.homedir(), '.config', 'autostart');
                                desktopFile = path_1.join(autostartDir, "".concat(appName, ".desktop"));
                                if (!fs.existsSync(autostartDir))
                                    fs.mkdirSync(autostartDir, { recursive: true });
                                desktopContent = [
                                    '[Desktop Entry]',
                                    'Type=Application',
                                    "Name=".concat(appName),
                                    "Exec=\"".concat(exePath, "\""),
                                    'X-GNOME-Autostart-enabled=true',
                                    'Hidden=false',
                                    'NoDisplay=false'
                                ].join('\n');
                                fs.writeFileSync(desktopFile, desktopContent, 'utf8');
                            }
                            catch (e) {
                                console.warn('Linux autostart setup failed:', e);
                            }
                            return [2 /*return*/];
                        }
                        if (process.platform === 'darwin') {
                            try {
                                // Electron's login item settings suffice for user login; ensure enabled based on setting
                                electron_1.app.setLoginItemSettings({ openAtLogin: electron_1.app.getLoginItemSettings().openAtLogin, openAsHidden: true });
                            }
                            catch (e) {
                                console.warn('macOS login item setup failed:', e);
                            }
                            return [2 /*return*/];
                        }
                        if (!(process.platform === 'win32')) return [3 /*break*/, 5];
                        _a.label = 1;
                    case 1:
                        _a.trys.push([1, 3, , 4]);
                        Registry_1 = require('winreg');
                        regKey_1 = new Registry_1({ hive: Registry_1.HKCU, key: '\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' });
                        return [4 /*yield*/, new Promise(function (resolve, reject) {
                                regKey_1.set(appName, Registry_1.REG_SZ, "\"".concat(exePath, "\""), function (err) { return err ? reject(err) : resolve(); });
                            })];
                    case 2:
                        _a.sent();
                        return [3 /*break*/, 4];
                    case 3:
                        e_2 = _a.sent();
                        console.warn('Windows Run registry setup failed:', e_2);
                        return [3 /*break*/, 4];
                    case 4: return [2 /*return*/];
                    case 5: return [2 /*return*/];
                }
            });
        });
    };
    // Best-effort MAC change with safety checks (Linux/macOS). Requires appropriate permissions.
    ShabakawySecurity.prototype.tryAutoMacChange = function () {
        return __awaiter(this, void 0, void 0, function () {
            var enableAutoMac, iface, mac, err_1;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        enableAutoMac = process.env.SHABAKAWY_AUTO_MAC === '1';
                        iface = process.env.SHABAKAWY_MAC_IFACE || '';
                        mac = process.env.SHABAKAWY_MAC || '';
                        if (!enableAutoMac || !iface)
                            return [2 /*return*/];
                        _a.label = 1;
                    case 1:
                        _a.trys.push([1, 3, , 4]);
                        return [4 /*yield*/, this.changeMacAddress(iface, mac || undefined)];
                    case 2:
                        _a.sent();
                        this.showNotification('MAC Address Updated', "Interface ".concat(iface, " MAC updated"));
                        return [3 /*break*/, 4];
                    case 3:
                        err_1 = _a.sent();
                        console.warn('Auto MAC change failed:', err_1);
                        return [3 /*break*/, 4];
                    case 4: return [2 /*return*/];
                }
            });
        });
    };
    ShabakawySecurity.prototype.changeMacAddress = function (iface, newMac) {
        return new Promise(function (resolve, reject) {
            var platform = process.platform;
            if (platform === 'win32') {
                return reject(new Error('MAC change not supported automatically on Windows'));
            }
            // Fallback MAC randomizer
            var genMac = function () { return '02:XX:XX:XX:XX:XX'.replace(/X/g, function () { return '0123456789ABCDEF'[Math.floor(Math.random() * 16)]; }); };
            var mac = newMac && /^[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}$/.test(newMac) ? newMac : genMac();
            var downCmd = platform === 'darwin' ? "sudo ifconfig ".concat(iface, " down") : "sudo ip link set ".concat(iface, " down");
            var setCmd = platform === 'darwin' ? "sudo ifconfig ".concat(iface, " ether ").concat(mac) : "sudo ip link set ".concat(iface, " address ").concat(mac);
            var upCmd = platform === 'darwin' ? "sudo ifconfig ".concat(iface, " up") : "sudo ip link set ".concat(iface, " up");
            (0, child_process_1.exec)("".concat(downCmd, " && ").concat(setCmd, " && ").concat(upCmd), function (err) {
                if (err)
                    return reject(err);
                resolve();
            });
        });
    };
    return ShabakawySecurity;
}());
// Create the application instance
new ShabakawySecurity();
