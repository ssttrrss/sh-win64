import { NetworkDevice, SecurityEvent, NetworkTraffic, RouterConfig, SystemSettings, InsertNetworkDevice, InsertSecurityEvent, InsertNetworkTraffic, InsertRouterConfig, InsertSystemSettings } from '../shared/schema.js';
import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import { dbManager } from './db.js';

export interface IStorage {
  // Network Devices
  createNetworkDevice(device: InsertNetworkDevice): Promise<NetworkDevice>;
  getAllNetworkDevices(): Promise<NetworkDevice[]>;
  getNetworkDeviceById(id: string): Promise<NetworkDevice | null>;
  updateNetworkDevice(id: string, updates: Partial<NetworkDevice>): Promise<NetworkDevice | null>;
  deleteNetworkDevice(id: string): Promise<boolean>;
  
  // Security Events
  createSecurityEvent(event: InsertSecurityEvent): Promise<SecurityEvent>;
  getAllSecurityEvents(): Promise<SecurityEvent[]>;
  getSecurityEventById(id: string): Promise<SecurityEvent | null>;
  updateSecurityEvent(id: string, updates: Partial<SecurityEvent>): Promise<SecurityEvent | null>;
  getRecentSecurityEvents(limit: number): Promise<SecurityEvent[]>;
  
  // Network Traffic
  createNetworkTraffic(traffic: InsertNetworkTraffic): Promise<NetworkTraffic>;
  getNetworkTrafficByDevice(deviceIp: string, limit: number): Promise<NetworkTraffic[]>;
  getRecentNetworkTraffic(limit: number): Promise<NetworkTraffic[]>;
  
  // Router Configuration
  createRouterConfig(config: InsertRouterConfig): Promise<RouterConfig>;
  getRouterConfig(): Promise<RouterConfig | null>;
  updateRouterConfig(updates: Partial<InsertRouterConfig>): Promise<RouterConfig | null>;
  
  // System Settings
  createSystemSettings(settings: InsertSystemSettings): Promise<SystemSettings>;
  getSystemSettings(): Promise<SystemSettings | null>;
  updateSystemSettings(updates: Partial<InsertSystemSettings>): Promise<SystemSettings | null>;
}

export class SqliteStorage implements IStorage {
  private db = dbManager.getDatabase();

  // Network Devices
  async createNetworkDevice(device: InsertNetworkDevice): Promise<NetworkDevice> {
    const now = new Date();
    const id = randomUUID();
    
    const stmt = this.db.prepare(`
      INSERT INTO network_devices (
        id, ipAddress, macAddress, hostname, vendor, deviceType, 
        status, firstSeen, lastSeen, isBlocked, trustLevel
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      device.ipAddress,
      device.macAddress,
      device.hostname || null,
      device.vendor || null,
      device.deviceType,
      device.status,
      dbManager.dateToTimestamp(now),
      dbManager.dateToTimestamp(now),
      dbManager.boolToInt(device.isBlocked),
      device.trustLevel
    );
    
    return {
      id,
      firstSeen: now,
      lastSeen: now,
      ...device
    };
  }

  async getAllNetworkDevices(): Promise<NetworkDevice[]> {
    const stmt = this.db.prepare('SELECT * FROM network_devices');
    const rows = stmt.all() as any[];
    
    return rows.map(row => ({
      id: row.id,
      ipAddress: row.ipAddress,
      macAddress: row.macAddress,
      hostname: row.hostname,
      vendor: row.vendor,
      deviceType: row.deviceType,
      status: row.status,
      firstSeen: dbManager.timestampToDate(row.firstSeen),
      lastSeen: dbManager.timestampToDate(row.lastSeen),
      isBlocked: dbManager.intToBool(row.isBlocked),
      trustLevel: row.trustLevel
    }));
  }

  async getNetworkDeviceById(id: string): Promise<NetworkDevice | null> {
    const stmt = this.db.prepare('SELECT * FROM network_devices WHERE id = ?');
    const row = stmt.get(id) as any;
    
    if (!row) return null;
    
    return {
      id: row.id,
      ipAddress: row.ipAddress,
      macAddress: row.macAddress,
      hostname: row.hostname,
      vendor: row.vendor,
      deviceType: row.deviceType,
      status: row.status,
      firstSeen: dbManager.timestampToDate(row.firstSeen),
      lastSeen: dbManager.timestampToDate(row.lastSeen),
      isBlocked: dbManager.intToBool(row.isBlocked),
      trustLevel: row.trustLevel
    };
  }

  async updateNetworkDevice(id: string, updates: Partial<NetworkDevice>): Promise<NetworkDevice | null> {
    const existing = await this.getNetworkDeviceById(id);
    if (!existing) return null;
    
    const updatedDevice = { ...existing, ...updates, lastSeen: new Date() };
    
    const stmt = this.db.prepare(`
      UPDATE network_devices SET 
        ipAddress = ?, macAddress = ?, hostname = ?, vendor = ?, 
        deviceType = ?, status = ?, lastSeen = ?, isBlocked = ?, trustLevel = ?
      WHERE id = ?
    `);
    
    stmt.run(
      updatedDevice.ipAddress,
      updatedDevice.macAddress,
      updatedDevice.hostname || null,
      updatedDevice.vendor || null,
      updatedDevice.deviceType,
      updatedDevice.status,
      dbManager.dateToTimestamp(updatedDevice.lastSeen),
      dbManager.boolToInt(updatedDevice.isBlocked),
      updatedDevice.trustLevel,
      id
    );
    
    return updatedDevice;
  }

  async deleteNetworkDevice(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM network_devices WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // Security Events
  async createSecurityEvent(event: InsertSecurityEvent): Promise<SecurityEvent> {
    const id = randomUUID();
    const timestamp = new Date();
    
    const stmt = this.db.prepare(`
      INSERT INTO security_events (
        id, timestamp, eventType, severity, sourceIp, targetIp, 
        sourceDevice, description, status, actionTaken, blocked
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      dbManager.dateToTimestamp(timestamp),
      event.eventType,
      event.severity,
      event.sourceIp,
      event.targetIp || null,
      event.sourceDevice || null,
      event.description,
      event.status,
      event.actionTaken || null,
      dbManager.boolToInt(event.blocked)
    );
    
    return {
      id,
      timestamp,
      ...event
    };
  }

  async getAllSecurityEvents(): Promise<SecurityEvent[]> {
    const stmt = this.db.prepare('SELECT * FROM security_events ORDER BY timestamp DESC');
    const rows = stmt.all() as any[];
    
    return rows.map(row => ({
      id: row.id,
      timestamp: dbManager.timestampToDate(row.timestamp),
      eventType: row.eventType,
      severity: row.severity,
      sourceIp: row.sourceIp,
      targetIp: row.targetIp,
      sourceDevice: row.sourceDevice,
      description: row.description,
      status: row.status,
      actionTaken: row.actionTaken,
      blocked: dbManager.intToBool(row.blocked)
    }));
  }

  async getSecurityEventById(id: string): Promise<SecurityEvent | null> {
    const stmt = this.db.prepare('SELECT * FROM security_events WHERE id = ?');
    const row = stmt.get(id) as any;
    
    if (!row) return null;
    
    return {
      id: row.id,
      timestamp: dbManager.timestampToDate(row.timestamp),
      eventType: row.eventType,
      severity: row.severity,
      sourceIp: row.sourceIp,
      targetIp: row.targetIp,
      sourceDevice: row.sourceDevice,
      description: row.description,
      status: row.status,
      actionTaken: row.actionTaken,
      blocked: dbManager.intToBool(row.blocked)
    };
  }

  async updateSecurityEvent(id: string, updates: Partial<SecurityEvent>): Promise<SecurityEvent | null> {
    const existing = await this.getSecurityEventById(id);
    if (!existing) return null;
    
    const updatedEvent = { ...existing, ...updates };
    
    const stmt = this.db.prepare(`
      UPDATE security_events SET 
        eventType = ?, severity = ?, sourceIp = ?, targetIp = ?, 
        sourceDevice = ?, description = ?, status = ?, actionTaken = ?, blocked = ?
      WHERE id = ?
    `);
    
    stmt.run(
      updatedEvent.eventType,
      updatedEvent.severity,
      updatedEvent.sourceIp,
      updatedEvent.targetIp || null,
      updatedEvent.sourceDevice || null,
      updatedEvent.description,
      updatedEvent.status,
      updatedEvent.actionTaken || null,
      dbManager.boolToInt(updatedEvent.blocked),
      id
    );
    
    return updatedEvent;
  }

  async getRecentSecurityEvents(limit: number): Promise<SecurityEvent[]> {
    const stmt = this.db.prepare('SELECT * FROM security_events ORDER BY timestamp DESC LIMIT ?');
    const rows = stmt.all(limit) as any[];
    
    return rows.map(row => ({
      id: row.id,
      timestamp: dbManager.timestampToDate(row.timestamp),
      eventType: row.eventType,
      severity: row.severity,
      sourceIp: row.sourceIp,
      targetIp: row.targetIp,
      sourceDevice: row.sourceDevice,
      description: row.description,
      status: row.status,
      actionTaken: row.actionTaken,
      blocked: dbManager.intToBool(row.blocked)
    }));
  }

  // Network Traffic
  async createNetworkTraffic(traffic: InsertNetworkTraffic): Promise<NetworkTraffic> {
    const id = randomUUID();
    const timestamp = new Date();
    
    const stmt = this.db.prepare(`
      INSERT INTO network_traffic (
        id, timestamp, deviceIp, uploadSpeed, downloadSpeed, 
        totalUpload, totalDownload, activeConnections
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      dbManager.dateToTimestamp(timestamp),
      traffic.deviceIp,
      traffic.uploadSpeed,
      traffic.downloadSpeed,
      traffic.totalUpload,
      traffic.totalDownload,
      traffic.activeConnections
    );
    
    // Clean up old traffic records (keep only last 1000)
    const cleanupStmt = this.db.prepare(`
      DELETE FROM network_traffic 
      WHERE id NOT IN (
        SELECT id FROM network_traffic 
        ORDER BY timestamp DESC 
        LIMIT 1000
      )
    `);
    cleanupStmt.run();
    
    return {
      id,
      timestamp,
      ...traffic
    };
  }

  async getNetworkTrafficByDevice(deviceIp: string, limit: number): Promise<NetworkTraffic[]> {
    const stmt = this.db.prepare(`
      SELECT * FROM network_traffic 
      WHERE deviceIp = ? 
      ORDER BY timestamp DESC 
      LIMIT ?
    `);
    const rows = stmt.all(deviceIp, limit) as any[];
    
    return rows.map(row => ({
      id: row.id,
      timestamp: dbManager.timestampToDate(row.timestamp),
      deviceIp: row.deviceIp,
      uploadSpeed: row.uploadSpeed,
      downloadSpeed: row.downloadSpeed,
      totalUpload: row.totalUpload,
      totalDownload: row.totalDownload,
      activeConnections: row.activeConnections
    }));
  }

  async getRecentNetworkTraffic(limit: number): Promise<NetworkTraffic[]> {
    const stmt = this.db.prepare('SELECT * FROM network_traffic ORDER BY timestamp DESC LIMIT ?');
    const rows = stmt.all(limit) as any[];
    
    return rows.map(row => ({
      id: row.id,
      timestamp: dbManager.timestampToDate(row.timestamp),
      deviceIp: row.deviceIp,
      uploadSpeed: row.uploadSpeed,
      downloadSpeed: row.downloadSpeed,
      totalUpload: row.totalUpload,
      totalDownload: row.totalDownload,
      activeConnections: row.activeConnections
    }));
  }

  // Router Configuration
  async createRouterConfig(config: InsertRouterConfig): Promise<RouterConfig> {
    const id = randomUUID();
    const lastModified = new Date();
    
    // Delete existing config (only one should exist)
    this.db.prepare('DELETE FROM router_config').run();
    
    const stmt = this.db.prepare(`
      INSERT INTO router_config (
        id, routerIp, adminUsername, adminPassword, ssid, wifiPassword,
        maxDevices, bandwidthLimitUp, bandwidthLimitDown, signalStrength,
        dnsFiltering, parentalControl, lastModified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      config.routerIp,
      config.adminUsername,
      // adminPassword is expected to already be encrypted using the local .routerkey
      config.adminPassword,
      config.ssid,
      config.wifiPassword,
      config.maxDevices,
      config.bandwidthLimitUp || null,
      config.bandwidthLimitDown || null,
      config.signalStrength,
      dbManager.boolToInt(config.dnsFiltering),
      dbManager.boolToInt(config.parentalControl),
      dbManager.dateToTimestamp(lastModified)
    );
    
    return {
      id,
      lastModified,
      ...config,
      adminPassword: config.adminPassword
    };
  }

  async getRouterConfig(): Promise<RouterConfig | null> {
    const stmt = this.db.prepare('SELECT * FROM router_config LIMIT 1');
    const row = stmt.get() as any;
    
    if (!row) return null;
    
    return {
      id: row.id,
      routerIp: row.routerIp,
      adminUsername: row.adminUsername,
      adminPassword: row.adminPassword,
      ssid: row.ssid,
      wifiPassword: row.wifiPassword,
      maxDevices: row.maxDevices,
      bandwidthLimitUp: row.bandwidthLimitUp,
      bandwidthLimitDown: row.bandwidthLimitDown,
      signalStrength: row.signalStrength,
      dnsFiltering: dbManager.intToBool(row.dnsFiltering),
      parentalControl: dbManager.intToBool(row.parentalControl),
      lastModified: dbManager.timestampToDate(row.lastModified)
    };
  }

  async updateRouterConfig(updates: Partial<InsertRouterConfig>): Promise<RouterConfig | null> {
    const existing = await this.getRouterConfig();
    if (!existing) return null;
    
    const updatedConfig = { ...updates };
    // adminPassword should already be encrypted by the service using .routerkey
    
    const finalConfig = { ...existing, ...updatedConfig, lastModified: new Date() };
    
    const stmt = this.db.prepare(`
      UPDATE router_config SET 
        routerIp = ?, adminUsername = ?, adminPassword = ?, ssid = ?, 
        wifiPassword = ?, maxDevices = ?, bandwidthLimitUp = ?, bandwidthLimitDown = ?,
        signalStrength = ?, dnsFiltering = ?, parentalControl = ?, lastModified = ?
      WHERE id = ?
    `);
    
    stmt.run(
      finalConfig.routerIp,
      finalConfig.adminUsername,
      finalConfig.adminPassword,
      finalConfig.ssid,
      finalConfig.wifiPassword,
      finalConfig.maxDevices,
      finalConfig.bandwidthLimitUp || null,
      finalConfig.bandwidthLimitDown || null,
      finalConfig.signalStrength,
      dbManager.boolToInt(finalConfig.dnsFiltering),
      dbManager.boolToInt(finalConfig.parentalControl),
      dbManager.dateToTimestamp(finalConfig.lastModified),
      finalConfig.id
    );
    
    return finalConfig;
  }

  // System Settings
  async createSystemSettings(settings: InsertSystemSettings): Promise<SystemSettings> {
    const id = randomUUID();
    let encryptedPin = settings.authPin;
    if (settings.authPin) {
      encryptedPin = await bcrypt.hash(settings.authPin, 10);
    }
    
    // Delete existing settings (only one should exist)
    this.db.prepare('DELETE FROM system_settings').run();
    
    const stmt = this.db.prepare(`
      INSERT INTO system_settings (
        id, language, theme, notifications, soundAlerts, autoBlock,
        monitoringEnabled, scanInterval, logRetentionDays, requireAuth, authPin
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      settings.language,
      settings.theme,
      dbManager.boolToInt(settings.notifications),
      dbManager.boolToInt(settings.soundAlerts),
      dbManager.boolToInt(settings.autoBlock),
      dbManager.boolToInt(settings.monitoringEnabled),
      settings.scanInterval,
      settings.logRetentionDays,
      dbManager.boolToInt(settings.requireAuth),
      encryptedPin || null
    );
    
    return {
      id,
      ...settings,
      authPin: encryptedPin
    };
  }

  async getSystemSettings(): Promise<SystemSettings | null> {
    const stmt = this.db.prepare('SELECT * FROM system_settings LIMIT 1');
    const row = stmt.get() as any;
    
    if (!row) return null;
    
    return {
      id: row.id,
      language: row.language,
      theme: row.theme,
      notifications: dbManager.intToBool(row.notifications),
      soundAlerts: dbManager.intToBool(row.soundAlerts),
      autoBlock: dbManager.intToBool(row.autoBlock),
      monitoringEnabled: dbManager.intToBool(row.monitoringEnabled),
      scanInterval: row.scanInterval,
      logRetentionDays: row.logRetentionDays,
      requireAuth: dbManager.intToBool(row.requireAuth),
      authPin: row.authPin
    };
  }

  async updateSystemSettings(updates: Partial<InsertSystemSettings>): Promise<SystemSettings | null> {
    let existing = await this.getSystemSettings();
    
    if (!existing) {
      // Create default settings if none exist
      const defaultSettings: InsertSystemSettings = {
        language: 'en',
        theme: 'system',
        notifications: true,
        soundAlerts: true,
        autoBlock: false,
        monitoringEnabled: true,
        scanInterval: 30,
        logRetentionDays: 30,
        requireAuth: false,
        ...updates
      };
      return this.createSystemSettings(defaultSettings);
    }
    
    const updatedSettings = { ...updates };
    if (updates.authPin) {
      updatedSettings.authPin = await bcrypt.hash(updates.authPin, 10);
    }
    
    const finalSettings = { ...existing, ...updatedSettings };
    
    const stmt = this.db.prepare(`
      UPDATE system_settings SET 
        language = ?, theme = ?, notifications = ?, soundAlerts = ?, 
        autoBlock = ?, monitoringEnabled = ?, scanInterval = ?, 
        logRetentionDays = ?, requireAuth = ?, authPin = ?
      WHERE id = ?
    `);
    
    stmt.run(
      finalSettings.language,
      finalSettings.theme,
      dbManager.boolToInt(finalSettings.notifications),
      dbManager.boolToInt(finalSettings.soundAlerts),
      dbManager.boolToInt(finalSettings.autoBlock),
      dbManager.boolToInt(finalSettings.monitoringEnabled),
      finalSettings.scanInterval,
      finalSettings.logRetentionDays,
      dbManager.boolToInt(finalSettings.requireAuth),
      finalSettings.authPin || null,
      finalSettings.id
    );
    
    return finalSettings;
  }
}

export const storage = new SqliteStorage();