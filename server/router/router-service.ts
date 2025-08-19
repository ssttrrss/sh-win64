import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { storage } from '../storage.js';
import { BaseRouterAdapter, RouterCredentials, RouterInfo, WifiSettings, QoSSettings, ParentalControlSettings } from './adapters/base-adapter.js';
import { TPLinkArcherAdapter } from './adapters/tplink-archer.js';
import { HuaweiHGAdapter } from './adapters/huawei-hg.js';

const ROUTER_KEY_FILE = '.routerkey';
const ENCRYPTION_ALGORITHM = 'aes-256-cbc';

export class RouterService {
  private adapter?: BaseRouterAdapter;
  private encryptionKey: string;

  constructor() {
    this.encryptionKey = this.getOrCreateEncryptionKey();
  }

  private getOrCreateEncryptionKey(): string {
    const baseDir = process.env.SHABAKAWY_DB_DIR || process.cwd();
    const keyPath = join(baseDir, ROUTER_KEY_FILE);
    
    if (existsSync(keyPath)) {
      return readFileSync(keyPath, 'utf8').trim();
    }
    
    // Generate new encryption key
    const key = randomBytes(32).toString('hex');
    writeFileSync(keyPath, key, { mode: 0o600 }); // Restrict file permissions
    console.log('Created new router encryption key');
    return key;
  }

  private encrypt(text: string): string {
    const iv = randomBytes(16);
    const key = Buffer.from(this.encryptionKey, 'hex');
    const cipher = createCipheriv(ENCRYPTION_ALGORITHM, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
  }

  private decrypt(encryptedText: string): string {
    const parts = encryptedText.split(':');
    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];
    const key = Buffer.from(this.encryptionKey, 'hex');
    const decipher = createDecipheriv(ENCRYPTION_ALGORITHM, key, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  private async saveCredentials(credentials: RouterCredentials): Promise<void> {
    const encryptedPassword = this.encrypt(credentials.password);
    
    // Store in database with encrypted password using the existing schema
    const routerConfig = {
      routerIp: credentials.ip,
      adminUsername: credentials.username,
      adminPassword: encryptedPassword,
      ssid: 'Default_SSID', // Default values for required fields
      wifiPassword: 'default_password',
      maxDevices: 50,
      signalStrength: 'medium' as const,
      dnsFiltering: false,
      parentalControl: false
    };

    try {
      // Try to update existing config first
      const existing = await storage.getRouterConfig();
      if (existing) {
        await storage.updateRouterConfig({
          routerIp: credentials.ip,
          adminUsername: credentials.username,
          adminPassword: encryptedPassword
        });
      } else {
        await storage.createRouterConfig(routerConfig);
      }
    } catch (error) {
      console.error('Failed to save router credentials:', error);
      throw new Error('Failed to save router credentials');
    }
  }

  private async getCredentials(): Promise<RouterCredentials | null> {
    try {
      const config = await storage.getRouterConfig();
      if (!config) return null;

      const decryptedPassword = this.decrypt(config.adminPassword);
      
      return {
        ip: config.routerIp,
        username: config.adminUsername,
        password: decryptedPassword
      };
    } catch (error) {
      console.error('Failed to retrieve router credentials:', error);
      return null;
    }
  }

  private async createAdapter(credentials: RouterCredentials): Promise<BaseRouterAdapter> {
    // Try to detect router type by connecting and checking the login page
    const adapters = [
      () => new TPLinkArcherAdapter(credentials),
      () => new HuaweiHGAdapter(credentials)
    ];

    for (const createAdapter of adapters) {
      const adapter = createAdapter();
      try {
        await adapter.initBrowser();
        const model = await adapter.detectModel();
        console.log(`Detected router model: ${model}`);
        return adapter;
      } catch (error) {
        await adapter.closeBrowser();
        console.log(`Adapter detection failed: ${error}`);
        continue;
      }
    }

    // If no specific adapter works, default to TP-Link
    console.log('Using default TP-Link adapter');
    return new TPLinkArcherAdapter(credentials);
  }

  async connect(credentials: RouterCredentials): Promise<RouterInfo> {
    try {
      // Validate credentials format
      if (!credentials.ip || !credentials.username || !credentials.password) {
        throw new Error('Missing required credentials');
      }

      // Validate IP format
      const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
      if (!ipRegex.test(credentials.ip)) {
        throw new Error('Invalid IP address format');
      }

      // Create and test adapter
      this.adapter = await this.createAdapter(credentials);
      const info = await this.adapter.connect();

      // Save credentials if connection successful
      await this.saveCredentials(credentials);

      console.log('Router connection established successfully');
      return info;
    } catch (error) {
      if (this.adapter) {
        await this.adapter.disconnect();
        this.adapter = undefined;
      }
      console.error('Router connection failed:', error);
      throw new Error(`Failed to connect to router: ${error}`);
    }
  }

  async getInfo(): Promise<RouterInfo> {
    if (!this.adapter) {
      // Try to reconnect using saved credentials
      const credentials = await this.getCredentials();
      if (!credentials) {
        throw new Error('No router connection available. Please connect first.');
      }
      
      this.adapter = await this.createAdapter(credentials);
      await this.adapter.connect();
    }

    try {
      return await this.adapter.executeOperation(() => this.adapter!.getInfo());
    } catch (error) {
      console.error('Failed to get router info:', error);
      throw new Error(`Failed to get router information: ${error}`);
    }
  }

  async setWifi(settings: WifiSettings): Promise<void> {
    if (!this.adapter) {
      const credentials = await this.getCredentials();
      if (!credentials) {
        throw new Error('No router connection available. Please connect first.');
      }
      
      this.adapter = await this.createAdapter(credentials);
      await this.adapter.connect();
    }

    try {
      // Validate WiFi settings
      if (!settings.ssid || settings.ssid.length < 1 || settings.ssid.length > 32) {
        throw new Error('SSID must be between 1 and 32 characters');
      }

      if (!settings.password || settings.password.length < 8) {
        throw new Error('WiFi password must be at least 8 characters');
      }

      await this.adapter.executeOperation(() => this.adapter!.setWifi(settings));
      console.log('WiFi settings updated successfully');
    } catch (error) {
      console.error('Failed to set WiFi settings:', error);
      throw new Error(`Failed to update WiFi settings: ${error}`);
    }
  }

  async setDeviceLimit(limit: number): Promise<void> {
    if (!this.adapter) {
      const credentials = await this.getCredentials();
      if (!credentials) {
        throw new Error('No router connection available. Please connect first.');
      }
      
      this.adapter = await this.createAdapter(credentials);
      await this.adapter.connect();
    }

    try {
      if (limit < 1 || limit > 255) {
        throw new Error('Device limit must be between 1 and 255');
      }

      await this.adapter.executeOperation(() => this.adapter!.setDeviceLimit(limit));
      console.log(`Device limit set to ${limit}`);
    } catch (error) {
      console.error('Failed to set device limit:', error);
      throw new Error(`Failed to set device limit: ${error}`);
    }
  }

  async setBandwidthLimit(qos: QoSSettings): Promise<void> {
    if (!this.adapter) {
      const credentials = await this.getCredentials();
      if (!credentials) {
        throw new Error('No router connection available. Please connect first.');
      }
      
      this.adapter = await this.createAdapter(credentials);
      await this.adapter.connect();
    }

    try {
      await this.adapter.executeOperation(() => this.adapter!.setBandwidthLimit(qos));
      console.log('Bandwidth limits updated successfully');
    } catch (error) {
      console.error('Failed to set bandwidth limit:', error);
      throw new Error(`Failed to set bandwidth limits: ${error}`);
    }
  }

  async toggleSignalPower(level: 'low' | 'medium' | 'high'): Promise<void> {
    if (!this.adapter) {
      const credentials = await this.getCredentials();
      if (!credentials) {
        throw new Error('No router connection available. Please connect first.');
      }
      
      this.adapter = await this.createAdapter(credentials);
      await this.adapter.connect();
    }

    try {
      await this.adapter.executeOperation(() => this.adapter!.toggleSignalPower(level));
      console.log(`Signal power set to ${level}`);
    } catch (error) {
      console.error('Failed to toggle signal power:', error);
      throw new Error(`Failed to set signal power: ${error}`);
    }
  }

  async enableParentalControl(settings: ParentalControlSettings): Promise<void> {
    if (!this.adapter) {
      const credentials = await this.getCredentials();
      if (!credentials) {
        throw new Error('No router connection available. Please connect first.');
      }
      
      this.adapter = await this.createAdapter(credentials);
      await this.adapter.connect();
    }

    try {
      await this.adapter.executeOperation(() => this.adapter!.enableParentalControl(settings));
      console.log('Parental controls updated successfully');
    } catch (error) {
      console.error('Failed to enable parental control:', error);
      throw new Error(`Failed to update parental controls: ${error}`);
    }
  }

  async blockDevice(identifier: { mac?: string; ip?: string }): Promise<void> {
    if (!this.adapter) {
      const credentials = await this.getCredentials();
      if (!credentials) {
        throw new Error('No router connection available. Please connect first.');
      }
      
      this.adapter = await this.createAdapter(credentials);
      await this.adapter.connect();
    }

    try {
      if (!identifier.mac && !identifier.ip) {
        throw new Error('Either MAC address or IP address must be provided');
      }

      await this.adapter.executeOperation(() => this.adapter!.blockDevice(identifier));
      console.log(`Device blocked: ${identifier.mac || identifier.ip}`);
    } catch (error) {
      console.error('Failed to block device:', error);
      throw new Error(`Failed to block device: ${error}`);
    }
  }

  async unblockDevice(identifier: { mac?: string; ip?: string }): Promise<void> {
    if (!this.adapter) {
      const credentials = await this.getCredentials();
      if (!credentials) {
        throw new Error('No router connection available. Please connect first.');
      }
      
      this.adapter = await this.createAdapter(credentials);
      await this.adapter.connect();
    }

    try {
      if (!identifier.mac && !identifier.ip) {
        throw new Error('Either MAC address or IP address must be provided');
      }

      await this.adapter.executeOperation(() => this.adapter!.unblockDevice(identifier));
      console.log(`Device unblocked: ${identifier.mac || identifier.ip}`);
    } catch (error) {
      console.error('Failed to unblock device:', error);
      throw new Error(`Failed to unblock device: ${error}`);
    }
  }

  async disconnect(): Promise<void> {
    if (this.adapter) {
      await this.adapter.disconnect();
      this.adapter = undefined;
      console.log('Router disconnected');
    }
  }

  async isConnected(): Promise<boolean> {
    return this.adapter !== undefined;
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.getInfo();
      return true;
    } catch (error) {
      return false;
    }
  }
}

// Export singleton instance
export const routerService = new RouterService();
