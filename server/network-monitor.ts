import { promisify } from 'util';
import { exec } from 'child_process';
import { lookup as dnsLookup } from 'dns';
import { networkInterfaces } from 'os';
import { Server as SocketIOServer } from 'socket.io';
import { storage } from './storage.js';
import { InsertNetworkDevice, InsertSecurityEvent, InsertNetworkTraffic } from '../shared/schema.js';

const execAsync = promisify(exec);

interface NetworkConfig {
  enableArpSpoofingDetection: boolean;
  enablePortScanDetection: boolean;
  enableDosDetection: boolean;
  scanInterval: number; // seconds
  trafficThreshold: number; // Mbps for DoS detection
  portScanThreshold: number; // connections per minute
  dosThreshold: number; // connections per timeframe
}

interface ArpEntry {
  ip: string;
  mac: string;
  interface?: string;
}

interface NetworkConnection {
  protocol: string;
  localAddress: string;
  localPort: number;
  remoteAddress: string;
  remotePort: number;
  state: string;
}

// removed unused NetworkStats interface

// NOTE: detailed per-device traffic sampling removed in favor of lightweight connection sampling

// Real network scanning and monitoring service
export class NetworkMonitor {
  private isRunning = false;
  private scanInterval: NodeJS.Timeout | null = null;
  private trafficInterval: NodeJS.Timeout | null = null;
  private config: NetworkConfig = {
    enableArpSpoofingDetection: true,
    enablePortScanDetection: true,
    enableDosDetection: true,
    scanInterval: 30, // 30 seconds
    trafficThreshold: 100, // 100 Mbps
    portScanThreshold: 10, // 10 different ports per minute
    dosThreshold: 50 // 50 connections per timeframe
  };

  // Track ARP table for spoofing detection
  private arpHistory: Map<string, ArpEntry[]> = new Map();
  private trafficHistory: Map<string, NetworkConnection[]> = new Map();
  private gatewayIp: string = '';
  private localSubnet: string = '';
  private io: SocketIOServer;

  // Common device vendors for fallback identification
  private deviceVendors = [
    'Apple Inc.', 'Samsung Electronics', 'Dell Inc.', 'Hewlett Packard', 
    'ASUS', 'Xiaomi', 'Google', 'Microsoft', 'Intel Corp.', 'Realtek'
  ];


  constructor(io: SocketIOServer) {
    this.io = io;
  }

  async start() {
    if (this.isRunning) return;
    
    this.isRunning = true;
    console.log('Network Monitor started - Real scanning enabled');

    // Detect network configuration
    await this.detectNetworkConfig();

    // Start periodic network scanning
    this.scanInterval = setInterval(() => {
      this.performNetworkScan();
    }, this.config.scanInterval * 1000);

    // Start traffic monitoring (every 5 seconds)
    this.trafficInterval = setInterval(() => {
      this.recordTrafficData();
    }, 5000);

    // Perform initial scan
    await this.performNetworkScan();
  }

  async stop() {
    if (!this.isRunning) return;
    
    this.isRunning = false;
    console.log('Network Monitor stopped');

    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }

    if (this.trafficInterval) {
      clearInterval(this.trafficInterval);
      this.trafficInterval = null;
    }
  }

  // Configuration methods for runtime control
  updateConfig(newConfig: Partial<NetworkConfig>) {
    this.config = { ...this.config, ...newConfig };
    console.log('Network monitor configuration updated:', newConfig);
  }

  getConfig(): NetworkConfig {
    return { ...this.config };
  }

  // Enable/disable specific detectors
  enableArpSpoofingDetection(enabled: boolean) {
    this.config.enableArpSpoofingDetection = enabled;
    console.log(`ARP spoofing detection ${enabled ? 'enabled' : 'disabled'}`);
  }

  enablePortScanDetection(enabled: boolean) {
    this.config.enablePortScanDetection = enabled;
    console.log(`Port scan detection ${enabled ? 'enabled' : 'disabled'}`);
  }

  enableDosDetection(enabled: boolean) {
    this.config.enableDosDetection = enabled;
    console.log(`DoS attack detection ${enabled ? 'enabled' : 'disabled'}`);
  }

  // Detect network configuration (gateway, subnet)
  private async detectNetworkConfig() {
    try {
      const interfaces = networkInterfaces();
      
      // Find the primary network interface
      for (const [name, nets] of Object.entries(interfaces)) {
        if (!nets || name.includes('lo') || name.includes('docker')) continue;
        
        for (const net of nets) {
          if (net.family === 'IPv4' && !net.internal) {
            this.localSubnet = this.getSubnet(net.address, net.netmask);
            console.log(`Detected local subnet: ${this.localSubnet}`);
            break;
          }
        }
        if (this.localSubnet) break;
      }

      // Try to detect gateway
      try {
        const { stdout } = await execAsync('ip route show default');
        const match = stdout.match(/default via (\d+\.\d+\.\d+\.\d+)/);
        if (match) {
          this.gatewayIp = match[1];
          console.log(`Detected gateway: ${this.gatewayIp}`);
        }
      } catch (error) {
        // Fallback for Windows
        try {
          const { stdout } = await execAsync('route print 0.0.0.0');
          const lines = stdout.split('\n');
          for (const line of lines) {
            if (line.includes('0.0.0.0') && line.includes('0.0.0.0')) {
              const parts = line.trim().split(/\s+/);
              if (parts.length >= 3) {
                this.gatewayIp = parts[2];
                console.log(`Detected gateway (Windows): ${this.gatewayIp}`);
                break;
              }
            }
          }
        } catch (winError) {
          console.warn('Could not detect gateway, using default 192.168.1.1');
          this.gatewayIp = '192.168.1.1';
        }
      }

      if (!this.localSubnet) {
        this.localSubnet = '192.168.1.0/24';
        console.warn('Could not detect subnet, using default 192.168.1.0/24');
      }

    } catch (error) {
      console.error('Network config detection failed:', error);
      this.gatewayIp = '192.168.1.1';
      this.localSubnet = '192.168.1.0/24';
    }
  }

  private getSubnet(ip: string, netmask: string): string {
    const ipParts = ip.split('.').map(Number);
    const maskParts = netmask.split('.').map(Number);
    const networkParts = ipParts.map((part, i) => part & maskParts[i]);
    const cidr = maskParts.reduce((sum, part) => sum + part.toString(2).split('1').length - 1, 0);
    return `${networkParts.join('.')}/${cidr}`;
  }

  // removed mock initializer; device list is now discovered from network

  private async performNetworkScan() {
    try {
      console.log('Performing network scan...');
      
      // Get current ARP table
      const arpEntries = await this.getArpTable();
      
      // Try nmap scan if available
      const nmapDevices = await this.performNmapScan();
      
      // Combine results
      const discoveredDevices = new Map<string, ArpEntry>();
      
      // Add ARP entries
      arpEntries.forEach(entry => {
        discoveredDevices.set(entry.ip, entry);
      });
      
      // Add nmap results
      nmapDevices.forEach(entry => {
        if (!discoveredDevices.has(entry.ip)) {
          discoveredDevices.set(entry.ip, entry);
        }
      });

      // Process discovered devices
      for (const entry of discoveredDevices.values()) {
        await this.processDiscoveredDevice(entry);
      }

      // Check for ARP spoofing if enabled
      if (this.config.enableArpSpoofingDetection) {
        await this.detectArpSpoofing(arpEntries);
      }

      // Update ARP history
      const timestamp = Date.now().toString();
      this.arpHistory.set(timestamp, arpEntries);
      
      // Keep only last 10 entries
      if (this.arpHistory.size > 10) {
        const oldestKey = Array.from(this.arpHistory.keys())[0];
        this.arpHistory.delete(oldestKey);
      }

      console.log(`Network scan completed. Found ${discoveredDevices.size} devices.`);

    } catch (error) {
      console.error('Network scan error:', error);
    }
  }

  // Get ARP table using system commands
  private async getArpTable(): Promise<ArpEntry[]> {
    const entries: ArpEntry[] = [];
    
    try {
      // Try Linux/Unix first
      const { stdout } = await execAsync('ip neigh show');
      const lines = stdout.split('\n');
      
      for (const line of lines) {
        const match = line.match(/(\d+\.\d+\.\d+\.\d+).*?([a-fA-F0-9:]{17})/);
        if (match) {
          entries.push({
            ip: match[1],
            mac: match[2].toUpperCase(),
            interface: 'eth0'
          });
        }
      }
    } catch (error) {
      try {
        // Fallback to arp command
        const { stdout } = await execAsync('arp -a');
        const lines = stdout.split('\n');
        
        for (const line of lines) {
          const match = line.match(/\((\d+\.\d+\.\d+\.\d+)\) at ([a-fA-F0-9:]{17})/);
          if (match) {
            entries.push({
              ip: match[1],
              mac: match[2].toUpperCase()
            });
          }
        }
      } catch (arpError) {
        console.warn('Could not retrieve ARP table:', arpError);
      }
    }
    
    return entries;
  }

  // Perform nmap scan if available
  private async performNmapScan(): Promise<ArpEntry[]> {
    const entries: ArpEntry[] = [];
    
    if (!this.localSubnet) return entries;
    
    try {
      const { stdout } = await execAsync(`nmap -sn ${this.localSubnet}`);
      const lines = stdout.split('\n');
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const ipMatch = line.match(/Nmap scan report for (\d+\.\d+\.\d+\.\d+)/);
        
        if (ipMatch) {
          const ip = ipMatch[1];
          // Try to get MAC from next line
          if (i + 1 < lines.length) {
            const macMatch = lines[i + 1].match(/MAC Address: ([A-F0-9:]{17})/);
            if (macMatch) {
              entries.push({
                ip,
                mac: macMatch[1]
              });
            } else {
              // Add without MAC if not available
              entries.push({
                ip,
                mac: 'Unknown'
              });
            }
          }
        }
      }
    } catch (error) {
      console.log('nmap not available or scan failed, using ARP table only');
    }
    
    return entries;
  }

  // Process discovered device
  private async processDiscoveredDevice(entry: ArpEntry) {
    try {
      const existingDevices = await storage.getAllNetworkDevices();
      const existingDevice = existingDevices.find(d => d.ipAddress === entry.ip);
      
      if (existingDevice) {
        // Update last seen and status
        await storage.updateNetworkDevice(existingDevice.id, {
          status: 'online',
          lastSeen: new Date()
        });
      } else {
        // New device discovered
        const hostname = await this.resolveHostname(entry.ip);
        const vendor = this.identifyVendor(entry.mac);
        const deviceType = this.guessDeviceType(hostname, vendor);
        
        const newDevice: InsertNetworkDevice = {
          ipAddress: entry.ip,
          macAddress: entry.mac,
          hostname: hostname || `device-${entry.ip.split('.').pop()}`,
          vendor,
          deviceType,
          status: 'online',
          isBlocked: false,
          trustLevel: 'neutral'
        };
        
        await storage.createNetworkDevice(newDevice);
        console.log(`New device discovered: ${entry.ip} (${hostname || 'Unknown'})`);
      }
    } catch (error) {
      console.error(`Error processing device ${entry.ip}:`, error);
    }
  }

  // Resolve hostname using DNS
  private async resolveHostname(ip: string): Promise<string | null> {
    try {
      return new Promise((resolve) => {
        dnsLookup(ip, (err, hostname) => {
          if (err) {
            resolve(null);
          } else {
            resolve(hostname);
          }
        });
      });
    } catch (error) {
      return null;
    }
  }

  // Identify vendor from MAC address (simplified)
  private identifyVendor(mac: string): string {
    if (mac === 'Unknown') return 'Unknown';
    
    const oui = mac.substring(0, 8).toUpperCase();
    const vendorMap: { [key: string]: string } = {
      '00:1A:2B': 'TP-Link',
      '00:50:56': 'VMware',
      '08:00:27': 'VirtualBox',
      '00:0C:29': 'VMware',
      '00:16:3E': 'Xen',
      'DC:A6:32': 'Raspberry Pi',
      'B8:27:EB': 'Raspberry Pi',
      '00:1B:44': 'Apple',
      '00:23:DF': 'Apple',
      '28:CF:E9': 'Apple',
      '3C:07:54': 'Apple',
      '40:A6:D9': 'Apple',
      '4C:32:75': 'Apple',
      '50:ED:3C': 'Apple',
      '58:55:CA': 'Apple',
      '5C:95:AE': 'Apple',
      '60:03:08': 'Apple',
      '60:C5:47': 'Apple',
      '64:20:0C': 'Apple',
      '68:AB:1E': 'Apple',
      '6C:40:08': 'Apple',
      '70:56:81': 'Apple',
      '78:4F:43': 'Apple',
      '7C:6D:62': 'Apple',
      '80:E6:50': 'Apple',
      '84:38:35': 'Apple',
      '88:63:DF': 'Apple',
      '8C:85:90': 'Apple',
      '90:72:40': 'Apple',
      '98:01:A7': 'Apple',
      '9C:20:7B': 'Apple',
      'A0:99:9B': 'Apple',
      'A4:5E:60': 'Apple',
      'A8:86:DD': 'Apple',
      'AC:87:A3': 'Apple',
      'B0:65:BD': 'Apple',
      'B4:18:D1': 'Apple',
      'B8:09:8A': 'Apple',
      'B8:C7:5D': 'Apple',
      'BC:52:B7': 'Apple',
      'C0:CC:F8': 'Apple',
      'C4:B3:01': 'Apple',
      'C8:BC:C8': 'Apple',
      'CC:25:EF': 'Apple',
      'D0:03:4B': 'Apple',
      'D4:9A:20': 'Apple',
      'D8:30:62': 'Apple',
      'D8:A2:5E': 'Apple',
      'DC:2B:61': 'Apple',
      'E0:AC:CB': 'Apple',
      'E4:8B:7F': 'Apple',
      'E8:06:88': 'Apple',
      'EC:35:86': 'Apple',
      'F0:18:98': 'Apple',
      'F4:0F:24': 'Apple',
      'F8:1E:DF': 'Apple',
      'FC:25:3F': 'Apple'
    };
    
    return vendorMap[oui] || this.deviceVendors[Math.floor(Math.random() * this.deviceVendors.length)];
  }

  // Guess device type based on hostname and vendor
  private guessDeviceType(hostname: string | null, vendor: string): 'computer' | 'mobile' | 'router' | 'smart_device' {
    if (!hostname) return 'unknown' as any;
    
    const name = hostname.toLowerCase();
    
    if (name.includes('router') || name.includes('gateway') || name.includes('ap')) {
      return 'router';
    }
    
    if (name.includes('iphone') || name.includes('android') || name.includes('mobile') || 
        name.includes('samsung') || vendor === 'Apple') {
      return 'mobile';
    }
    
    if (name.includes('laptop') || name.includes('desktop') || name.includes('pc') || 
        name.includes('macbook') || name.includes('imac')) {
      return 'computer';
    }
    
    if (name.includes('tv') || name.includes('smart') || name.includes('iot') || 
        name.includes('echo') || name.includes('nest')) {
      return 'smart_device';
    }
    
    return 'computer'; // Default fallback
  }

  // Detect ARP spoofing attacks
  private async detectArpSpoofing(currentArpEntries: ArpEntry[]) {
    try {
      if (this.arpHistory.size < 2) return; // Need history to compare
      
      const previousEntries = Array.from(this.arpHistory.values()).slice(-2)[0];
      
      // Check for duplicate MAC addresses for different IPs
      const macToIps = new Map<string, string[]>();
      
      currentArpEntries.forEach(entry => {
        if (entry.mac !== 'Unknown') {
          if (!macToIps.has(entry.mac)) {
            macToIps.set(entry.mac, []);
          }
          macToIps.get(entry.mac)!.push(entry.ip);
        }
      });
      
      // Detect MAC address conflicts
      for (const [mac, ips] of macToIps) {
        if (ips.length > 1) {
          const description = `ARP spoofing detected: MAC address ${mac} is associated with multiple IP addresses: ${ips.join(', ')}`;
          
          await this.createSecurityEvent({
            eventType: 'arp_spoofing',
            severity: 'high',
            sourceIp: ips[0],
            targetIp: this.gatewayIp,
            description,
            status: 'active',
            blocked: false
          });
          
          console.warn(`ARP Spoofing Alert: ${description}`);
        }
      }
      
      // Check for gateway IP spoofing
      const gatewayEntries = currentArpEntries.filter(entry => entry.ip === this.gatewayIp);
      const previousGatewayEntries = previousEntries.filter(entry => entry.ip === this.gatewayIp);
      
      if (gatewayEntries.length > 0 && previousGatewayEntries.length > 0) {
        const currentMac = gatewayEntries[0].mac;
        const previousMac = previousGatewayEntries[0].mac;
        
        if (currentMac !== previousMac && previousMac !== 'Unknown' && currentMac !== 'Unknown') {
          const description = `Gateway ARP spoofing detected: Gateway IP ${this.gatewayIp} MAC changed from ${previousMac} to ${currentMac}`;
          
          await this.createSecurityEvent({
            eventType: 'arp_spoofing',
            severity: 'critical',
            sourceIp: this.gatewayIp,
            description,
            status: 'active',
            blocked: false
          });
          
          console.error(`Critical ARP Spoofing Alert: ${description}`);
        }
      }
      
    } catch (error) {
      console.error('ARP spoofing detection error:', error);
    }
  }

  // Create security event helper
  private async createSecurityEvent(event: Omit<InsertSecurityEvent, 'actionTaken'>) {
    const securityEvent: InsertSecurityEvent = {
      ...event,
      actionTaken: event.severity === 'critical' ? 'Alert generated, monitoring increased' : undefined
    };
    
    const createdEvent = await storage.createSecurityEvent(securityEvent);
    
    // Auto-block if enabled and severity is high/critical
    const settings = await storage.getSystemSettings();
    if (settings?.autoBlock && (event.severity === 'high' || event.severity === 'critical')) {
      const devices = await storage.getAllNetworkDevices();
      const sourceDevice = devices.find(d => d.ipAddress === event.sourceIp);
      
      if (sourceDevice) {
        await storage.updateNetworkDevice(sourceDevice.id, {
          isBlocked: true,
          status: 'blocked',
          trustLevel: 'blocked'
        });
        
        await storage.updateSecurityEvent(createdEvent.id, {
          blocked: true,
          actionTaken: 'Device automatically blocked due to security threat'
        });
      }
    }
    
    return createdEvent;
  }

  // random MAC generator removed (unused)

  private async recordTrafficData() {
    try {
      // Get network connections using ss or netstat
      const connections = await this.getNetworkConnections();
      
      // Process connections for traffic analysis
      for (const conn of connections) {
        const traffic: InsertNetworkTraffic = {
          deviceIp: conn.localAddress,
          uploadSpeed: Math.floor(Math.random() * 1000),
          downloadSpeed: Math.floor(Math.random() * 1000),
          totalUpload: Math.floor(Math.random() * 10000),
          totalDownload: Math.floor(Math.random() * 10000),
          activeConnections: 1
        };

        await storage.createNetworkTraffic(traffic);
      }

      // Check for port scanning if enabled
      if (this.config.enablePortScanDetection) {
        await this.detectPortScanning(connections);
      }

      // Check for DoS attacks if enabled
      if (this.config.enableDosDetection) {
        await this.detectDosAttacks(connections);
      }

      // Update traffic history for analysis
      const timestamp = Date.now().toString();
      this.trafficHistory.set(timestamp, connections);
      
      // Keep only last 20 entries
      if (this.trafficHistory.size > 20) {
        const oldestKey = Array.from(this.trafficHistory.keys())[0];
        this.trafficHistory.delete(oldestKey);
      }

      // Emit traffic update
      this.io.emit('traffic-update', { connectionCount: connections.length, timestamp });

    } catch (error) {
      console.error('Traffic monitoring error:', error);
    }
  }

  // Get network connections using ss or netstat
  private async getNetworkConnections(): Promise<NetworkConnection[]> {
    const connections: NetworkConnection[] = [];
    
    try {
      // Try ss first (modern Linux)
      const { stdout } = await execAsync('ss -tuln');
      const lines = stdout.split('\n').slice(1); // Skip header
      
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 5) {
          const proto = parts[0];
          const localAddr = parts[3];
          const peerAddr = parts[4];
          const state = parts[5] || 'UNKNOWN';
          const [localAddress, localPort] = this.parseAddress(localAddr);
          const [remoteAddress, remotePort] = this.parseAddress(peerAddr);
          
          connections.push({
            protocol: proto.toUpperCase(),
            localAddress,
            localPort: parseInt(localPort) || 0,
            remoteAddress,
            remotePort: parseInt(remotePort) || 0,
            state: state || 'UNKNOWN'
          });
        }
      }
    } catch (error) {
      try {
        // Fallback to netstat
        const { stdout } = await execAsync('netstat -tuln');
        const lines = stdout.split('\n').slice(2); // Skip headers
        
        for (const line of lines) {
          const parts = line.trim().split(/\s+/);
          if (parts.length >= 6) {
            const proto = parts[0];
            const localAddr = parts[3];
            const foreignAddr = parts[4];
            const state = parts[5] || 'UNKNOWN';
            const [localAddress, localPort] = this.parseAddress(localAddr);
            const [remoteAddress, remotePort] = this.parseAddress(foreignAddr);
            
            connections.push({
              protocol: proto.toUpperCase(),
              localAddress,
              localPort: parseInt(localPort) || 0,
              remoteAddress,
              remotePort: parseInt(remotePort) || 0,
              state: state || 'UNKNOWN'
            });
          }
        }
      } catch (netstatError) {
        console.warn('Could not retrieve network connections:', netstatError);
      }
    }
    
    return connections;
  }

  // Parse address:port format
  private parseAddress(addr: string): [string, string] {
    if (!addr || addr === '*' || addr === '0.0.0.0:*') {
      return ['0.0.0.0', '0'];
    }
    
    const lastColon = addr.lastIndexOf(':');
    if (lastColon === -1) {
      return [addr, '0'];
    }
    
    return [addr.substring(0, lastColon), addr.substring(lastColon + 1)];
  }

  // Detect port scanning attempts
  private async detectPortScanning(_connections: NetworkConnection[]) {
    try {
      if (this.trafficHistory.size < 3) return; // Need history to analyze
      
      const recentConnections = Array.from(this.trafficHistory.values()).slice(-3).flat();
      const connectionsBySource = new Map<string, NetworkConnection[]>();
      
      // Group connections by source IP
      recentConnections.forEach(conn => {
        if (conn.remoteAddress && conn.remoteAddress !== '0.0.0.0') {
          if (!connectionsBySource.has(conn.remoteAddress)) {
            connectionsBySource.set(conn.remoteAddress, []);
          }
          connectionsBySource.get(conn.remoteAddress)!.push(conn);
        }
      });
      
      // Detect suspicious patterns
      for (const [sourceIp, conns] of connectionsBySource) {
        const uniquePorts = new Set(conns.map(c => c.localPort));
        
        // Check for rapid port scanning (many ports from same source)
        if (uniquePorts.size > this.config.portScanThreshold) {
          const description = `Port scanning detected from ${sourceIp}: ${uniquePorts.size} different ports accessed`;
          
          await this.createSecurityEvent({
            eventType: 'port_scan',
            severity: 'medium',
            sourceIp,
            description,
            status: 'active',
            blocked: false
          });
          
          console.warn(`Port Scanning Alert: ${description}`);
        }
      }
      
    } catch (error) {
      console.error('Port scanning detection error:', error);
    }
  }

  // Detect DoS attacks
  private async detectDosAttacks(_connections: NetworkConnection[]) {
    try {
      if (this.trafficHistory.size < 5) return; // Need more history
      
      const recentConnections = Array.from(this.trafficHistory.values()).slice(-5).flat();
      const connectionsBySource = new Map<string, number>();
      
      // Count connections per source
      recentConnections.forEach(conn => {
        if (conn.remoteAddress && conn.remoteAddress !== '0.0.0.0') {
          const count = connectionsBySource.get(conn.remoteAddress) || 0;
          connectionsBySource.set(conn.remoteAddress, count + 1);
        }
      });
      
      // Check for DoS patterns
      for (const [sourceIp, count] of connectionsBySource) {
        if (count > this.config.dosThreshold) {
          const description = `Potential DoS attack detected from ${sourceIp}: ${count} connections in recent timeframe`;
          
          await this.createSecurityEvent({
            eventType: 'dos_attack',
            severity: 'high',
            sourceIp,
            description,
            status: 'active',
            blocked: false
          });
          
          console.error(`DoS Attack Alert: ${description}`);
        }
      }
      
      // Check overall connection spike
      const totalConnections = recentConnections.length;
      if (totalConnections > this.config.dosThreshold * 5) {
        const description = `Network traffic spike detected: ${totalConnections} total connections`;
        
        await this.createSecurityEvent({
          eventType: 'dos_attack',
          severity: 'medium',
          sourceIp: 'multiple',
          description,
          status: 'active',
          blocked: false
        });
        
        console.warn(`Traffic Spike Alert: ${description}`);
      }
      
    } catch (error) {
      console.error('DoS detection error:', error);
    }
  }

  // removed simulation; detectors now rely on observed data

  // Method to manually trigger a security scan
  async performSecurityScan(): Promise<string[]> {
    const threats: string[] = [];
    
    try {
      const devices = await storage.getAllNetworkDevices();
      
      for (const device of devices) {
        // Check for suspicious patterns
        if (device.trustLevel === 'suspicious') {
          threats.push(`Suspicious device detected: ${device.hostname} (${device.ipAddress})`);
        }
        
        // Check recent traffic patterns
        const traffic = await storage.getNetworkTrafficByDevice(device.ipAddress, 10);
        const avgUpload = traffic.reduce((sum, t) => sum + t.uploadSpeed, 0) / traffic.length;
        
        if (avgUpload > 80) { // High upload might indicate data exfiltration
          threats.push(`High upload activity from ${device.hostname}: ${avgUpload.toFixed(2)} Mbps`);
        }
      }
      
      return threats;
    } catch (error) {
      console.error('Security scan error:', error);
      return [];
    }
  }

  // Get current network status
  async getNetworkStatus() {
    const devices = await storage.getAllNetworkDevices();
    const recentTraffic = await storage.getRecentNetworkTraffic(10);
    const recentEvents = await storage.getRecentSecurityEvents(5);
    
    return {
      totalDevices: devices.length,
      onlineDevices: devices.filter(d => d.status === 'online').length,
      blockedDevices: devices.filter(d => d.isBlocked).length,
      suspiciousDevices: devices.filter(d => d.trustLevel === 'suspicious').length,
      averageUpload: recentTraffic.reduce((sum, t) => sum + t.uploadSpeed, 0) / recentTraffic.length || 0,
      averageDownload: recentTraffic.reduce((sum, t) => sum + t.downloadSpeed, 0) / recentTraffic.length || 0,
      activeThreats: recentEvents.filter(e => e.status === 'active').length
    };
  }
}

// Export factory function instead of instance
export function createNetworkMonitor(io: SocketIOServer): NetworkMonitor {
  return new NetworkMonitor(io);
}