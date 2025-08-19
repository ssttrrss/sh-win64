# Shabakawy - AI-Powered Network Security & Monitoring Tool

## Project Overview
Shabakawy is a comprehensive desktop network security and monitoring application built with modern web technologies. It provides real-time network monitoring, threat detection, router management, and device control through an intuitive dashboard interface.

## Architecture
- **Frontend**: React + TypeScript with Vite bundling
- **Backend**: Node.js/Express with in-memory storage
- **UI Framework**: Tailwind CSS + shadcn/ui components
- **State Management**: TanStack Query for server state
- **Real-time**: Socket.io for live updates
- **Network Monitoring**: Node.js native modules for network scanning

## Core Features
1. **Network Monitoring & Security**
   - Real-time network device scanning
   - ARP spoofing detection
   - DoS attack detection
   - Port scan detection
   - Automatic threat blocking

2. **Router Control & Management**
   - Remote router configuration
   - Wi-Fi settings management
   - Device blocking/allowing
   - Bandwidth control (QoS)
   - DNS filtering for parental control

3. **Dashboard & UI**
   - Real-time network traffic graphs
   - Connected devices table
   - Security alerts panel
   - Quick action controls
   - Dark/Light mode support
   - Multi-language support (English/Arabic)

4. **Background Services**
   - Continuous network monitoring
   - Event logging
   - System tray integration
   - User authentication

## User Preferences
- Modern, professional security dashboard design
- Real-time monitoring capabilities
- Desktop application experience
- Multi-platform support (Windows, Linux, Mac)
- Arabic and English language support

## Recent Changes
- Initial project setup with fullstack JavaScript template
- Package dependencies installed for network monitoring
- Project architecture defined based on requirements

## Next Steps
1. Set up data schemas for network devices and security events
2. Create the core dashboard with real-time monitoring
3. Implement network scanning and threat detection
4. Add router management functionality
5. Package as desktop application with Electron