# Shabakawy – Network Security Monitor (Desktop)

## Overview
Shabakawy is a cross-platform desktop app (Windows, Linux, macOS) that monitors your local network, detects threats (ARP spoofing, port scans, DoS spikes), and lets you manage your router (WiFi, QoS, parental controls) via a pluggable adapter system.

- UI: React + Vite + Tailwind with modern, responsive design
- Backend: Express + Socket.IO + SQLite (better-sqlite3)
- Desktop: Electron with Tray, auto-start option, and packaging via Electron Forge
- Router control: headless automation (puppeteer-core) with TP-Link and Huawei adapters

## Tech Stack
- Client: React 19, TailwindCSS 4, TanStack Query 5
- Server: Express 4, Socket.IO 4, better-sqlite3 9, Zod 4
- Desktop: Electron 37, Electron Forge 7
- Automation: puppeteer-core 21 (requires system Chrome/Chromium)

## Installation
1) Requirements
- Node.js 20+
- Chrome/Chromium installed (or set CHROME_PATH)
- Optional: nmap for deeper host discovery

2) Install
```
npm install
```

3) Development (web + server)
```
npm run dev
```

4) Desktop development
```
npm run dev:desktop
```

## Building
- Client build
```
npm run build:client
```
- Full build (client + electron JS)
```
npm run build
```
- Package installers
```
npm run make
```
Outputs will be placed under out/ per Electron Forge:
- Windows: .exe installer
- Linux: .deb and .rpm
- macOS: .dmg and .zip

## Network Monitoring
- Discovers devices via ARP (ip neigh/arp -a) and optionally nmap -sn <subnet>
- Stores devices and traffic in SQLite (network_monitor.db)
- Emits live-update events via Socket.IO to the UI
- Threat detection:
  - ARP spoofing (MAC-IP anomalies and gateway MAC changes)
  - Port scanning (many unique destination ports from one source, sampled)
  - DoS (connection bursts/spikes)

## Router Management
- POST /api/router/connect with { ip, username, password }
- Adapter auto-detection; supports TP-Link Archer, Huawei HG (basic flows)
- Credentials encrypted with a local .routerkey (AES-256-CBC) and stored in DB

## Auto-start and MAC Change
- Tray menu exposes Auto-Start (login item) toggle
- Optional MAC change at launch (Linux/macOS): set environment variables before launch:
```
SHABAKAWY_AUTO_MAC=1 SHABAKAWY_MAC_IFACE=wlan0 SHABAKAWY_MAC=02:11:22:33:44:55 npm run start
```
Requires root/sudo. Use carefully. Windows automatic MAC change is not supported by the app.

## Accessibility & UX
- High-contrast themes (light/dark)
- Keyboard-focus styles and larger touch targets
- Smooth animations and 3D hover effects for metric cards

## Development Scripts
- npm run dev:server: start Express server
- npm run dev:client: start Vite dev server
- npm run dev: run both (concurrently)
- npm run build:client: build client
- npm run build: build client and compile Electron main/preload
- npm run make: package installers via Electron Forge
- npm run typecheck: run TypeScript checks

## Notes & Future Work
- Router adapters are intentionally conservative and may need model-specific selectors
- Add code-signing for macOS/Windows distributions
- Optional system services for server process if you want headless operation

## License
MIT
