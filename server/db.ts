import Database from 'better-sqlite3';
import { join } from 'path';

export interface DatabaseTables {
  network_devices: {
    id: string;
    ipAddress: string;
    macAddress: string;
    hostname?: string;
    vendor?: string;
    deviceType: 'router' | 'computer' | 'mobile' | 'smart_device' | 'unknown';
    status: 'online' | 'offline' | 'blocked' | 'suspicious';
    firstSeen: number; // timestamp
    lastSeen: number; // timestamp
    isBlocked: number; // 0 or 1 (boolean)
    trustLevel: 'trusted' | 'neutral' | 'suspicious' | 'blocked';
  };
  security_events: {
    id: string;
    timestamp: number;
    eventType: 'arp_spoofing' | 'dos_attack' | 'port_scan' | 'unauthorized_access' | 'malicious_activity';
    severity: 'low' | 'medium' | 'high' | 'critical';
    sourceIp: string;
    targetIp?: string;
    sourceDevice?: string;
    description: string;
    status: 'active' | 'resolved' | 'investigating';
    actionTaken?: string;
    blocked: number; // 0 or 1 (boolean)
  };
  network_traffic: {
    id: string;
    timestamp: number;
    deviceIp: string;
    uploadSpeed: number;
    downloadSpeed: number;
    totalUpload: number;
    totalDownload: number;
    activeConnections: number;
  };
  router_config: {
    id: string;
    routerIp: string;
    adminUsername: string;
    adminPassword: string;
    ssid: string;
    wifiPassword: string;
    maxDevices: number;
    bandwidthLimitUp?: number;
    bandwidthLimitDown?: number;
    signalStrength: 'low' | 'medium' | 'high' | 'maximum';
    dnsFiltering: number; // 0 or 1 (boolean)
    parentalControl: number; // 0 or 1 (boolean)
    lastModified: number; // timestamp
  };
  system_settings: {
    id: string;
    language: 'en' | 'ar';
    theme: 'light' | 'dark' | 'system';
    notifications: number; // 0 or 1 (boolean)
    soundAlerts: number; // 0 or 1 (boolean)
    autoBlock: number; // 0 or 1 (boolean)
    monitoringEnabled: number; // 0 or 1 (boolean)
    scanInterval: number;
    logRetentionDays: number;
    requireAuth: number; // 0 or 1 (boolean)
    authPin?: string;
  };
}

class DatabaseManager {
  private db: Database.Database;

  constructor(dbPath?: string) {
    const dataDir = process.env.SHABAKAWY_DB_DIR || process.cwd();
    const path = dbPath || join(dataDir, 'network_monitor.db');
    this.db = new Database(path);
    this.db.pragma('journal_mode = WAL');
    this.initTables();
  }

  private initTables() {
    // Network Devices Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS network_devices (
        id TEXT PRIMARY KEY,
        ipAddress TEXT NOT NULL,
        macAddress TEXT NOT NULL,
        hostname TEXT,
        vendor TEXT,
        deviceType TEXT NOT NULL CHECK (deviceType IN ('router', 'computer', 'mobile', 'smart_device', 'unknown')),
        status TEXT NOT NULL CHECK (status IN ('online', 'offline', 'blocked', 'suspicious')),
        firstSeen INTEGER NOT NULL,
        lastSeen INTEGER NOT NULL,
        isBlocked INTEGER NOT NULL DEFAULT 0 CHECK (isBlocked IN (0, 1)),
        trustLevel TEXT NOT NULL CHECK (trustLevel IN ('trusted', 'neutral', 'suspicious', 'blocked'))
      )
    `);

    // Security Events Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS security_events (
        id TEXT PRIMARY KEY,
        timestamp INTEGER NOT NULL,
        eventType TEXT NOT NULL CHECK (eventType IN ('arp_spoofing', 'dos_attack', 'port_scan', 'unauthorized_access', 'malicious_activity')),
        severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
        sourceIp TEXT NOT NULL,
        targetIp TEXT,
        sourceDevice TEXT,
        description TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active', 'resolved', 'investigating')),
        actionTaken TEXT,
        blocked INTEGER NOT NULL DEFAULT 0 CHECK (blocked IN (0, 1))
      )
    `);

    // Network Traffic Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS network_traffic (
        id TEXT PRIMARY KEY,
        timestamp INTEGER NOT NULL,
        deviceIp TEXT NOT NULL,
        uploadSpeed REAL NOT NULL,
        downloadSpeed REAL NOT NULL,
        totalUpload REAL NOT NULL,
        totalDownload REAL NOT NULL,
        activeConnections INTEGER NOT NULL
      )
    `);

    // Router Config Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS router_config (
        id TEXT PRIMARY KEY,
        routerIp TEXT NOT NULL,
        adminUsername TEXT NOT NULL,
        adminPassword TEXT NOT NULL,
        ssid TEXT NOT NULL,
        wifiPassword TEXT NOT NULL,
        maxDevices INTEGER NOT NULL,
        bandwidthLimitUp REAL,
        bandwidthLimitDown REAL,
        signalStrength TEXT NOT NULL CHECK (signalStrength IN ('low', 'medium', 'high', 'maximum')),
        dnsFiltering INTEGER NOT NULL DEFAULT 0 CHECK (dnsFiltering IN (0, 1)),
        parentalControl INTEGER NOT NULL DEFAULT 0 CHECK (parentalControl IN (0, 1)),
        lastModified INTEGER NOT NULL
      )
    `);

    // System Settings Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS system_settings (
        id TEXT PRIMARY KEY,
        language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ar')),
        theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
        notifications INTEGER NOT NULL DEFAULT 1 CHECK (notifications IN (0, 1)),
        soundAlerts INTEGER NOT NULL DEFAULT 1 CHECK (soundAlerts IN (0, 1)),
        autoBlock INTEGER NOT NULL DEFAULT 0 CHECK (autoBlock IN (0, 1)),
        monitoringEnabled INTEGER NOT NULL DEFAULT 1 CHECK (monitoringEnabled IN (0, 1)),
        scanInterval INTEGER NOT NULL DEFAULT 30,
        logRetentionDays INTEGER NOT NULL DEFAULT 30,
        requireAuth INTEGER NOT NULL DEFAULT 0 CHECK (requireAuth IN (0, 1)),
        authPin TEXT
      )
    `);

    // Create indexes for better performance
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_network_devices_ip ON network_devices(ipAddress);
      CREATE INDEX IF NOT EXISTS idx_network_devices_status ON network_devices(status);
      CREATE INDEX IF NOT EXISTS idx_security_events_timestamp ON security_events(timestamp);
      CREATE INDEX IF NOT EXISTS idx_security_events_status ON security_events(status);
      CREATE INDEX IF NOT EXISTS idx_network_traffic_timestamp ON network_traffic(timestamp);
      CREATE INDEX IF NOT EXISTS idx_network_traffic_device ON network_traffic(deviceIp);
    `);
  }

  getDatabase(): Database.Database {
    return this.db;
  }

  close() {
    this.db.close();
  }

  // Helper method to convert boolean to integer for SQLite
  boolToInt(value: boolean): number {
    return value ? 1 : 0;
  }

  // Helper method to convert integer to boolean from SQLite
  intToBool(value: number): boolean {
    return value === 1;
  }

  // Helper method to convert Date to timestamp
  dateToTimestamp(date: Date): number {
    return date.getTime();
  }

  // Helper method to convert timestamp to Date
  timestampToDate(timestamp: number): Date {
    return new Date(timestamp);
  }
}

export const dbManager = new DatabaseManager();
export default dbManager;
