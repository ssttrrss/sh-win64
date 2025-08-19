import { BaseRouterAdapter, RouterCredentials, RouterInfo, WifiSettings, QoSSettings, ParentalControlSettings } from './base-adapter';

export class TPLinkArcherAdapter extends BaseRouterAdapter {
  constructor(credentials: RouterCredentials) {
    super(credentials);
  }

  async detectModel(): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      await this.page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
      
      // Check for TP-Link login page indicators
      const title = await this.page.title();
      const bodyText = await this.page.evaluate(() => document.body.textContent || '');
      
      if (title.toLowerCase().includes('tp-link') || bodyText.toLowerCase().includes('tp-link')) {
        // Try to extract model from page content
        const modelSelectors = [
          '.model-name',
          '#model',
          '[data-model]',
          '.device-model'
        ];
        
        for (const selector of modelSelectors) {
          try {
            const model = await this.getText(selector);
            if (model && model.toLowerCase().includes('archer')) {
              return model;
            }
          } catch (error) {
            continue;
          }
        }
        
        return 'TP-Link Archer (Generic)';
      }
      
      throw new Error('Not a TP-Link router');
    } catch (error) {
      throw new Error(`Failed to detect TP-Link model: ${error}`);
    }
  }

  async login(): Promise<void> {
    if (!this.page || !this.credentials) throw new Error('Browser or credentials not available');
    
    try {
      await this.page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
      
      // Wait for login form
      await this.waitForSelector('input[type="password"], #password, .password-input', 5000);
      
      // Try different username/password field selectors
      const usernameSelectors = ['#username', 'input[name="username"]', '#userName', '.username-input'];
      const passwordSelectors = ['#password', 'input[name="password"]', '#userPassword', '.password-input'];
      
      let usernameField = '';
      let passwordField = '';
      
      // Find username field
      for (const selector of usernameSelectors) {
        try {
          await this.page.waitForSelector(selector, { timeout: 1000 });
          usernameField = selector;
          break;
        } catch (error) {
          continue;
        }
      }
      
      // Find password field
      for (const selector of passwordSelectors) {
        try {
          await this.page.waitForSelector(selector, { timeout: 1000 });
          passwordField = selector;
          break;
        } catch (error) {
          continue;
        }
      }
      
      if (!passwordField) {
        throw new Error('Could not find password field');
      }
      
      // Fill credentials
      if (usernameField) {
        await this.typeText(usernameField, this.credentials.username);
      }
      await this.typeText(passwordField, this.credentials.password);
      
      // Find and click login button
      const loginSelectors = [
        '#loginBtn',
        'button[type="submit"]',
        '.login-btn',
        '#login',
        'input[type="submit"]'
      ];
      
      let loginClicked = false;
      for (const selector of loginSelectors) {
        try {
          await this.page.waitForSelector(selector, { timeout: 1000 });
          await this.clickElement(selector);
          loginClicked = true;
          break;
        } catch (error) {
          continue;
        }
      }
      
      if (!loginClicked) {
        throw new Error('Could not find login button');
      }
      
      // Wait for navigation after login
      await this.page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 });
      
      // Check if login was successful by looking for dashboard elements
      const dashboardSelectors = [
        '.main-content',
        '#main',
        '.dashboard',
        '.status-overview'
      ];
      
      let loginSuccess = false;
      for (const selector of dashboardSelectors) {
        try {
          await this.page.waitForSelector(selector, { timeout: 2000 });
          loginSuccess = true;
          break;
        } catch (error) {
          continue;
        }
      }
      
      if (!loginSuccess) {
        throw new Error('Login failed - invalid credentials or unexpected page structure');
      }
      
    } catch (error) {
      throw new Error(`TP-Link login failed: ${error}`);
    }
  }

  async getInfo(): Promise<RouterInfo> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to status/overview page
      const statusUrls = [
        `${this.baseUrl}/#/status`,
        `${this.baseUrl}/status.html`,
        `${this.baseUrl}/main.html`
      ];
      
      for (const url of statusUrls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // Extract router information
      const info: RouterInfo = {
        model: 'TP-Link Archer',
        firmwareVersion: 'Unknown',
        macAddress: 'Unknown',
        uptime: 'Unknown',
        connectedDevices: 0,
        wanStatus: 'disconnected'
      };
      
      // Try to get model name
      try {
        const modelSelectors = ['.model-name', '#deviceModel', '.device-info .model'];
        for (const selector of modelSelectors) {
          try {
            const model = await this.getText(selector);
            if (model) {
              info.model = model;
              break;
            }
          } catch (error) {
            continue;
          }
        }
      } catch (error) {
        // Model extraction failed, use default
      }
      
      // Try to get firmware version
      try {
        const firmwareSelectors = ['.firmware-version', '#firmwareVersion', '.version-info'];
        for (const selector of firmwareSelectors) {
          try {
            const firmware = await this.getText(selector);
            if (firmware) {
              info.firmwareVersion = firmware;
              break;
            }
          } catch (error) {
            continue;
          }
        }
      } catch (error) {
        // Firmware extraction failed, use default
      }
      
      // Try to get MAC address
      try {
        const macSelectors = ['.mac-address', '#macAddress', '.wan-mac'];
        for (const selector of macSelectors) {
          try {
            const mac = await this.getText(selector);
            if (mac && mac.match(/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/)) {
              info.macAddress = mac;
              break;
            }
          } catch (error) {
            continue;
          }
        }
      } catch (error) {
        // MAC extraction failed, use default
      }
      
      // Try to get connected devices count
      try {
        const deviceSelectors = ['.connected-devices', '#connectedDevices', '.client-count'];
        for (const selector of deviceSelectors) {
          try {
            const deviceText = await this.getText(selector);
            const deviceCount = parseInt(deviceText.match(/\d+/)?.[0] || '0');
            if (!isNaN(deviceCount)) {
              info.connectedDevices = deviceCount;
              break;
            }
          } catch (error) {
            continue;
          }
        }
      } catch (error) {
        // Device count extraction failed, use default
      }
      
      // Try to get WAN status
      try {
        const wanSelectors = ['.wan-status', '#wanStatus', '.internet-status'];
        for (const selector of wanSelectors) {
          try {
            const status = await this.getText(selector);
            if (status.toLowerCase().includes('connected') || status.toLowerCase().includes('online')) {
              info.wanStatus = 'connected';
              break;
            }
          } catch (error) {
            continue;
          }
        }
      } catch (error) {
        // WAN status extraction failed, use default
      }
      
      return info;
    } catch (error) {
      throw new Error(`Failed to get router info: ${error}`);
    }
  }

  async setWifi(settings: WifiSettings): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to WiFi settings
      const wifiUrls = [
        `${this.baseUrl}/#/wireless`,
        `${this.baseUrl}/wireless.html`,
        `${this.baseUrl}/#/advanced/wireless`
      ];
      
      for (const url of wifiUrls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // Wait for WiFi settings form
      await this.waitForSelector('input[name="ssid"], #ssid, .ssid-input', 10000);
      
      // Set SSID
      const ssidSelectors = ['input[name="ssid"]', '#ssid', '.ssid-input', '#networkName'];
      for (const selector of ssidSelectors) {
        try {
          await this.typeText(selector, settings.ssid);
          break;
        } catch (error) {
          continue;
        }
      }
      
      // Set password
      const passwordSelectors = ['input[name="password"]', '#password', '.wifi-password', '#passphrase'];
      for (const selector of passwordSelectors) {
        try {
          await this.typeText(selector, settings.password);
          break;
        } catch (error) {
          continue;
        }
      }
      
      // Set channel if provided
      if (settings.channel) {
        const channelSelectors = ['select[name="channel"]', '#channel', '.channel-select'];
        for (const selector of channelSelectors) {
          try {
            await this.page.select(selector, settings.channel.toString());
            break;
          } catch (error) {
            continue;
          }
        }
      }
      
      // Save settings
      const saveSelectors = ['#saveBtn', 'button[type="submit"]', '.save-btn', '#apply'];
      for (const selector of saveSelectors) {
        try {
          await this.clickElement(selector);
          break;
        } catch (error) {
          continue;
        }
      }
      
      // Wait for settings to be applied
      await this.sleep(3000);
      
    } catch (error) {
      throw new Error(`Failed to set WiFi settings: ${error}`);
    }
  }

  async setDeviceLimit(_limit: number): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to access control or device management
      const urls = [
        `${this.baseUrl}/#/advanced/access-control`,
        `${this.baseUrl}/access-control.html`,
        `${this.baseUrl}/#/advanced/parental-controls`
      ];
      
      for (const url of urls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // This is a placeholder implementation as device limits vary by model
      console.warn('Device limit setting not fully implemented for TP-Link Archer');
      
    } catch (error) {
      throw new Error(`Failed to set device limit: ${error}`);
    }
  }

  async setBandwidthLimit(qos: QoSSettings): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to QoS settings
      const qosUrls = [
        `${this.baseUrl}/#/advanced/qos`,
        `${this.baseUrl}/qos.html`,
        `${this.baseUrl}/#/advanced/bandwidth-control`
      ];
      
      for (const url of qosUrls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // Enable QoS if not enabled
      if (qos.enabled) {
        const enableSelectors = ['#qosEnable', '.qos-enable', 'input[name="qosEnable"]'];
        for (const selector of enableSelectors) {
          try {
            await this.page.evaluate((sel: string) => {
              const el = document.querySelector(sel) as HTMLInputElement | null;
              if (el && el.type === 'checkbox' && !el.checked) {
                el.click();
              }
            }, selector);
            break;
          } catch (error) {
            continue;
          }
        }
      }
      
      // This is a placeholder implementation as QoS settings vary by model
      console.warn('QoS settings not fully implemented for TP-Link Archer');
      
    } catch (error) {
      throw new Error(`Failed to set bandwidth limit: ${error}`);
    }
  }

  async toggleSignalPower(_level: 'low' | 'medium' | 'high'): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to wireless advanced settings
      const urls = [
        `${this.baseUrl}/#/advanced/wireless`,
        `${this.baseUrl}/wireless-advanced.html`
      ];
      
      for (const url of urls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // This is a placeholder implementation
      console.warn('Signal power control not fully implemented for TP-Link Archer');
      
    } catch (error) {
      throw new Error(`Failed to toggle signal power: ${error}`);
    }
  }

  async enableParentalControl(_settings: ParentalControlSettings): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to parental controls
      const urls = [
        `${this.baseUrl}/#/advanced/parental-controls`,
        `${this.baseUrl}/parental-controls.html`
      ];
      
      for (const url of urls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // This is a placeholder implementation
      console.warn('Parental controls not fully implemented for TP-Link Archer');
      
    } catch (error) {
      throw new Error(`Failed to enable parental control: ${error}`);
    }
  }

  async blockDevice(_identifier: { mac?: string; ip?: string }): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to access control
      const urls = [
        `${this.baseUrl}/#/advanced/access-control`,
        `${this.baseUrl}/access-control.html`
      ];
      
      for (const url of urls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // This is a placeholder implementation
      console.warn('Device blocking not fully implemented for TP-Link Archer');
      
    } catch (error) {
      throw new Error(`Failed to block device: ${error}`);
    }
  }

  async unblockDevice(_identifier: { mac?: string; ip?: string }): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to access control
      const urls = [
        `${this.baseUrl}/#/advanced/access-control`,
        `${this.baseUrl}/access-control.html`
      ];
      
      for (const url of urls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // This is a placeholder implementation
      console.warn('Device unblocking not fully implemented for TP-Link Archer');
      
    } catch (error) {
      throw new Error(`Failed to unblock device: ${error}`);
    }
  }
}
