import { Browser, Page } from 'puppeteer-core';

export interface RouterCredentials {
  ip: string;
  username: string;
  password: string;
}

export interface RouterInfo {
  model: string;
  firmwareVersion: string;
  macAddress: string;
  uptime: string;
  connectedDevices: number;
  wanStatus: 'connected' | 'disconnected';
  wanIp?: string;
}

export interface WifiSettings {
  ssid: string;
  password: string;
  channel?: number;
  bandwidth?: '20MHz' | '40MHz' | '80MHz';
  security?: 'WPA2' | 'WPA3' | 'WPA2/WPA3';
  hidden?: boolean;
}

export interface QoSSettings {
  enabled: boolean;
  uploadLimit?: number; // Mbps
  downloadLimit?: number; // Mbps
  deviceLimits?: Array<{
    mac: string;
    uploadLimit: number;
    downloadLimit: number;
  }>;
}

export interface ParentalControlSettings {
  enabled: boolean;
  dnsBlocklist?: string[];
  timeRestrictions?: Array<{
    mac: string;
    schedule: string; // cron-like format
  }>;
}

export abstract class BaseRouterAdapter {
  protected browser?: Browser;
  protected page?: Page;
  protected credentials?: RouterCredentials;
  protected baseUrl: string = '';

  constructor(credentials: RouterCredentials) {
    this.credentials = credentials;
    this.baseUrl = `http://${credentials.ip}`;
  }

  // Abstract methods that must be implemented by specific router adapters
  abstract detectModel(): Promise<string>;
  abstract login(): Promise<void>;
  abstract getInfo(): Promise<RouterInfo>;
  abstract setWifi(settings: WifiSettings): Promise<void>;
  abstract setDeviceLimit(limit: number): Promise<void>;
  abstract setBandwidthLimit(qos: QoSSettings): Promise<void>;
  abstract toggleSignalPower(level: 'low' | 'medium' | 'high'): Promise<void>;
  abstract enableParentalControl(settings: ParentalControlSettings): Promise<void>;
  abstract blockDevice(identifier: { mac?: string; ip?: string }): Promise<void>;
  abstract unblockDevice(identifier: { mac?: string; ip?: string }): Promise<void>;

  // Common utility methods
  async initBrowser(): Promise<void> {
    const puppeteer = await import('puppeteer-core');
    
    // Try to find Chrome/Chromium executable
    const possiblePaths = [
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
      '/snap/bin/chromium',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
    ];

    let executablePath = '';

    // Respect CHROME_PATH if provided
    if (process.env.CHROME_PATH) {
      executablePath = process.env.CHROME_PATH;
    }

    // Try chrome-launcher if available
    if (!executablePath) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const chromeLauncher = require('chrome-launcher');
        if (chromeLauncher?.Launcher?.getInstallations) {
          const installs: string[] = chromeLauncher.Launcher.getInstallations();
          if (installs && installs.length > 0) {
            executablePath = installs[0];
          }
        }
      } catch (_e) {
        // ignore
      }
    }

    if (!executablePath) {
      for (const path of possiblePaths) {
        try {
          const fs = await import('fs');
          if (fs.existsSync(path)) {
            executablePath = path;
            break;
          }
        } catch (_error) {
          continue;
        }
      }
    }

    if (!executablePath) {
      throw new Error('Chrome/Chromium executable not found. Please install Chrome or Chromium. You can also set CHROME_PATH env variable.');
    }

    this.browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--disable-extensions',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding'
      ]
    });

    this.page = await this.browser.newPage();
    await this.page.setViewport({ width: 1280, height: 720 });
    
    // Set timeout for operations
    this.page.setDefaultTimeout(30000);
  }

  async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = undefined;
      this.page = undefined;
    }
  }

  protected async waitForSelector(selector: string, timeout: number = 10000): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.page.waitForSelector(selector, { timeout });
  }

  protected async clickElement(selector: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.page.click(selector);
  }

  protected async typeText(selector: string, text: string, clear: boolean = true): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    if (clear) {
      await this.page.evaluate((sel: string) => {
        const element = document.querySelector(sel) as HTMLInputElement;
        if (element) element.value = '';
      }, selector);
    }
    
    await this.page.type(selector, text);
  }

  protected async getText(selector: string): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');
    return await this.page.$eval(selector, (el: Element) => el.textContent?.trim() || '');
  }

  protected async getAttribute(selector: string, attribute: string): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');
    return await this.page.$eval(selector, (el: Element, attr: string) => el.getAttribute(attr) || '', attribute);
  }

  protected async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Connection management
  async connect(): Promise<RouterInfo> {
    try {
      await this.initBrowser();
      await this.login();
      return await this.getInfo();
    } catch (error) {
      await this.closeBrowser();
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await this.closeBrowser();
  }

  // Execute operation with automatic connection management
  async executeOperation<T>(operation: () => Promise<T>): Promise<T> {
    try {
      if (!this.browser || !this.page) {
        await this.initBrowser();
        await this.login();
      }
      
      return await operation();
    } catch (error) {
      await this.closeBrowser();
      throw error;
    }
  }
}
