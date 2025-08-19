import { BaseRouterAdapter, RouterCredentials, RouterInfo, WifiSettings, QoSSettings, ParentalControlSettings } from './base-adapter';

export class HuaweiHGAdapter extends BaseRouterAdapter {
  constructor(credentials: RouterCredentials) {
    super(credentials);
  }

  async detectModel(): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      await this.page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
      
      // Check for Huawei login page indicators
      const title = await this.page.title();
      const bodyText = await this.page.evaluate(() => document.body.textContent || '');
      
      if (title.toLowerCase().includes('huawei') || bodyText.toLowerCase().includes('huawei')) {
        // Try to extract model from page content
        const modelSelectors = [
          '.product-name',
          '#productName',
          '.model-info',
          '.device-name'
        ];
        
        for (const selector of modelSelectors) {
          try {
            const model = await this.getText(selector);
            if (model && (model.toLowerCase().includes('hg') || model.toLowerCase().includes('huawei'))) {
              return model;
            }
          } catch (error) {
            continue;
          }
        }
        
        return 'Huawei HG (Generic)';
      }
      
      throw new Error('Not a Huawei router');
    } catch (error) {
      throw new Error(`Failed to detect Huawei model: ${error}`);
    }
  }

  async login(): Promise<void> {
    if (!this.page || !this.credentials) throw new Error('Browser or credentials not available');
    
    try {
      await this.page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
      
      // Wait for login form
      await this.waitForSelector('input[type="password"], #Password, .password', 5000);
      
      // Huawei routers typically use specific field names
      const usernameSelectors = ['#Username', 'input[name="Username"]', '#username', '.username'];
      const passwordSelectors = ['#Password', 'input[name="Password"]', '#password', '.password'];
      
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
        '#LoginId',
        '#login_btn',
        'button[type="submit"]',
        '.login-button',
        '#Login'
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
      
      // Check if login was successful by looking for main menu or dashboard
      const dashboardSelectors = [
        '#menu',
        '.main-menu',
        '#mainFrame',
        '.content-area',
        '#status'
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
      throw new Error(`Huawei login failed: ${error}`);
    }
  }

  async getInfo(): Promise<RouterInfo> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to status page
      const statusUrls = [
        `${this.baseUrl}/html/status.html`,
        `${this.baseUrl}/html/home.html`,
        `${this.baseUrl}/status.asp`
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
        model: 'Huawei HG',
        firmwareVersion: 'Unknown',
        macAddress: 'Unknown',
        uptime: 'Unknown',
        connectedDevices: 0,
        wanStatus: 'disconnected'
      };
      
      // Try to get model name
      try {
        const modelSelectors = ['.product-name', '#productName', '.device-model'];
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
        const firmwareSelectors = ['.software-version', '#softwareVersion', '.version'];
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
        const deviceSelectors = ['.host-count', '#hostCount', '.connected-devices'];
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
        const wanSelectors = ['.wan-status', '#wanStatus', '.connection-status'];
        for (const selector of wanSelectors) {
          try {
            const status = await this.getText(selector);
            if (status.toLowerCase().includes('connected') || status.toLowerCase().includes('up')) {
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
        `${this.baseUrl}/html/wlan.html`,
        `${this.baseUrl}/html/wireless.html`,
        `${this.baseUrl}/wlan.asp`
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
      await this.waitForSelector('input[name="ESSID"], #ESSID, .ssid', 10000);
      
      // Set SSID
      const ssidSelectors = ['input[name="ESSID"]', '#ESSID', '.ssid', '#ssid'];
      for (const selector of ssidSelectors) {
        try {
          await this.typeText(selector, settings.ssid);
          break;
        } catch (error) {
          continue;
        }
      }
      
      // Set password
      const passwordSelectors = ['input[name="WpaPskKey"]', '#WpaPskKey', '.wifi-key', '#passphrase'];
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
        const channelSelectors = ['select[name="Channel"]', '#Channel', '.channel'];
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
      const saveSelectors = ['#Apply', 'input[type="submit"]', '.apply-btn', '#save'];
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
      // Navigate to access control
      const urls = [
        `${this.baseUrl}/html/accessctrl.html`,
        `${this.baseUrl}/html/security.html`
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
      console.warn('Device limit setting not fully implemented for Huawei HG');
      
    } catch (error) {
      throw new Error(`Failed to set device limit: ${error}`);
    }
  }

  async setBandwidthLimit(_qos: QoSSettings): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to QoS settings
      const qosUrls = [
        `${this.baseUrl}/html/qos.html`,
        `${this.baseUrl}/html/bandwidth.html`
      ];
      
      for (const url of qosUrls) {
        try {
          await this.page.goto(url, { waitUntil: 'networkidle0' });
          break;
        } catch (error) {
          continue;
        }
      }
      
      // This is a placeholder implementation
      console.warn('QoS settings not fully implemented for Huawei HG');
      
    } catch (error) {
      throw new Error(`Failed to set bandwidth limit: ${error}`);
    }
  }

  async toggleSignalPower(_level: 'low' | 'medium' | 'high'): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to wireless advanced settings
      const urls = [
        `${this.baseUrl}/html/wlanadvanced.html`,
        `${this.baseUrl}/html/wlan.html`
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
      console.warn('Signal power control not fully implemented for Huawei HG');
      
    } catch (error) {
      throw new Error(`Failed to toggle signal power: ${error}`);
    }
  }

  async enableParentalControl(_settings: ParentalControlSettings): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to parental controls
      const urls = [
        `${this.baseUrl}/html/parentalctrl.html`,
        `${this.baseUrl}/html/accessctrl.html`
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
      console.warn('Parental controls not fully implemented for Huawei HG');
      
    } catch (error) {
      throw new Error(`Failed to enable parental control: ${error}`);
    }
  }

  async blockDevice(_identifier: { mac?: string; ip?: string }): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to access control
      const urls = [
        `${this.baseUrl}/html/accessctrl.html`,
        `${this.baseUrl}/html/security.html`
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
      console.warn('Device blocking not fully implemented for Huawei HG');
      
    } catch (error) {
      throw new Error(`Failed to block device: ${error}`);
    }
  }

  async unblockDevice(_identifier: { mac?: string; ip?: string }): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    
    try {
      // Navigate to access control
      const urls = [
        `${this.baseUrl}/html/accessctrl.html`,
        `${this.baseUrl}/html/security.html`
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
      console.warn('Device unblocking not fully implemented for Huawei HG');
      
    } catch (error) {
      throw new Error(`Failed to unblock device: ${error}`);
    }
  }
}
