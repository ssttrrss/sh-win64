import express, { Request, Response } from 'express';
import { storage } from './storage.js';
import { insertNetworkDeviceSchema, insertSecurityEventSchema, insertNetworkTrafficSchema, insertRouterConfigSchema, insertSystemSettingsSchema, ApiResponse, DashboardStats, routerCredentialsSchema, wifiSettingsSchema, qosSettingsSchema, parentalControlSettingsSchema, deviceIdentifierSchema, deviceLimitSchema, signalPowerSchema } from '../shared/schema.js';
import { routerService } from './router/router-service.js';

const router = express.Router();

// Network Devices Routes
router.get('/api/devices', async (_req: Request, res: Response) => {
  try {
    const devices = await storage.getAllNetworkDevices();
    const response: ApiResponse<any[]> = { success: true, data: devices };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to fetch devices' };
    res.status(500).json(response);
  }
});

router.post('/api/devices', async (req: Request, res: Response) => {
  try {
    const deviceData = insertNetworkDeviceSchema.parse(req.body);
    const device = await storage.createNetworkDevice(deviceData);
    const response: ApiResponse<any> = { success: true, data: device };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: error instanceof Error ? error.message : 'Failed to create device' };
    res.status(400).json(response);
  }
});

router.put('/api/devices/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const device = await storage.updateNetworkDevice(id, updates);
    
    if (!device) {
      const response: ApiResponse<any> = { success: false, error: 'Device not found' };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<any> = { success: true, data: device };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to update device' };
    res.status(500).json(response);
  }
});

router.delete('/api/devices/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const success = await storage.deleteNetworkDevice(id);
    
    if (!success) {
      const response: ApiResponse<any> = { success: false, error: 'Device not found' };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<any> = { success: true, message: 'Device deleted successfully' };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to delete device' };
    res.status(500).json(response);
  }
});

// Security Events Routes
router.get('/api/security-events', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const events = await storage.getRecentSecurityEvents(limit);
    const response: ApiResponse<any[]> = { success: true, data: events };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to fetch security events' };
    res.status(500).json(response);
  }
});

router.post('/api/security-events', async (req: Request, res: Response) => {
  try {
    const eventData = insertSecurityEventSchema.parse(req.body);
    const event = await storage.createSecurityEvent(eventData);
    const response: ApiResponse<any> = { success: true, data: event };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: error instanceof Error ? error.message : 'Failed to create security event' };
    res.status(400).json(response);
  }
});

router.put('/api/security-events/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const event = await storage.updateSecurityEvent(id, updates);
    
    if (!event) {
      const response: ApiResponse<any> = { success: false, error: 'Security event not found' };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<any> = { success: true, data: event };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to update security event' };
    res.status(500).json(response);
  }
});

// Network Traffic Routes
router.get('/api/traffic', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const deviceIp = req.query.deviceIp as string;
    
    let traffic;
    if (deviceIp) {
      traffic = await storage.getNetworkTrafficByDevice(deviceIp, limit);
    } else {
      traffic = await storage.getRecentNetworkTraffic(limit);
    }
    
    const response: ApiResponse<any[]> = { success: true, data: traffic };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to fetch network traffic' };
    res.status(500).json(response);
  }
});

router.post('/api/traffic', async (req: Request, res: Response) => {
  try {
    const trafficData = insertNetworkTrafficSchema.parse(req.body);
    const traffic = await storage.createNetworkTraffic(trafficData);
    const response: ApiResponse<any> = { success: true, data: traffic };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: error instanceof Error ? error.message : 'Failed to create traffic record' };
    res.status(400).json(response);
  }
});

// Router Configuration Routes
router.get('/api/router-config', async (_req: Request, res: Response) => {
  try {
    const config = await storage.getRouterConfig();
    const response: ApiResponse<any> = { success: true, data: config };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to fetch router config' };
    res.status(500).json(response);
  }
});

router.post('/api/router-config', async (req: Request, res: Response) => {
  try {
    const configData = insertRouterConfigSchema.parse(req.body);
    const config = await storage.createRouterConfig(configData);
    const response: ApiResponse<any> = { success: true, data: config };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: error instanceof Error ? error.message : 'Failed to create router config' };
    res.status(400).json(response);
  }
});

router.put('/api/router-config', async (req: Request, res: Response) => {
  try {
    const updates = req.body;
    const config = await storage.updateRouterConfig(updates);
    
    if (!config) {
      const response: ApiResponse<any> = { success: false, error: 'Router config not found' };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<any> = { success: true, data: config };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to update router config' };
    res.status(500).json(response);
  }
});

// System Settings Routes
router.get('/api/settings', async (_req: Request, res: Response) => {
  try {
    const settings = await storage.getSystemSettings();
    const response: ApiResponse<any> = { success: true, data: settings };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to fetch system settings' };
    res.status(500).json(response);
  }
});

router.post('/api/settings', async (req: Request, res: Response) => {
  try {
    const settingsData = insertSystemSettingsSchema.parse(req.body);
    const settings = await storage.createSystemSettings(settingsData);
    const response: ApiResponse<any> = { success: true, data: settings };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: error instanceof Error ? error.message : 'Failed to create system settings' };
    res.status(400).json(response);
  }
});

router.put('/api/settings', async (req: Request, res: Response) => {
  try {
    const updates = req.body;
    const settings = await storage.updateSystemSettings(updates);
    
    const response: ApiResponse<any> = { success: true, data: settings };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to update system settings' };
    res.status(500).json(response);
  }
});

// Dashboard Stats Route
router.get('/api/dashboard', async (_req: Request, res: Response) => {
  try {
    const devices = await storage.getAllNetworkDevices();
    const recentEvents = await storage.getRecentSecurityEvents(5);
    const recentTraffic = await storage.getRecentNetworkTraffic(1);
    
    const stats: DashboardStats = {
      totalDevices: devices.length,
      onlineDevices: devices.filter(d => d.status === 'online').length,
      blockedDevices: devices.filter(d => d.isBlocked).length,
      activeThreats: recentEvents.filter(e => e.status === 'active').length,
      networkSpeed: {
        upload: recentTraffic[0]?.uploadSpeed || 0,
        download: recentTraffic[0]?.downloadSpeed || 0
      },
      recentEvents: recentEvents
    };
    
    const response: ApiResponse<DashboardStats> = { success: true, data: stats };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to fetch dashboard stats' };
    res.status(500).json(response);
  }
});

// Device Block/Unblock Actions
router.post('/api/devices/:id/block', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const device = await storage.updateNetworkDevice(id, { 
      isBlocked: true, 
      status: 'blocked',
      trustLevel: 'blocked'
    });
    
    if (!device) {
      const response: ApiResponse<any> = { success: false, error: 'Device not found' };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<any> = { success: true, data: device, message: 'Device blocked successfully' };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to block device' };
    res.status(500).json(response);
  }
});

router.post('/api/devices/:id/unblock', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const device = await storage.updateNetworkDevice(id, { 
      isBlocked: false, 
      status: 'online',
      trustLevel: 'neutral'
    });
    
    if (!device) {
      const response: ApiResponse<any> = { success: false, error: 'Device not found' };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<any> = { success: true, data: device, message: 'Device unblocked successfully' };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { success: false, error: 'Failed to unblock device' };
    res.status(500).json(response);
  }
});

// Router Management Routes
router.post('/api/router/connect', async (req: Request, res: Response) => {
  try {
    const credentials = routerCredentialsSchema.parse(req.body);
    const info = await routerService.connect(credentials);
    const response: ApiResponse<any> = { success: true, data: info, message: 'Router connected successfully' };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to connect to router' 
    };
    res.status(400).json(response);
  }
});

router.get('/api/router/info', async (_req: Request, res: Response) => {
  try {
    const info = await routerService.getInfo();
    const response: ApiResponse<any> = { success: true, data: info };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to get router info' 
    };
    res.status(500).json(response);
  }
});

router.post('/api/router/wifi', async (req: Request, res: Response) => {
  try {
    const settings = wifiSettingsSchema.parse(req.body);
    await routerService.setWifi(settings);
    const response: ApiResponse<any> = { success: true, message: 'WiFi settings updated successfully' };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to update WiFi settings' 
    };
    res.status(400).json(response);
  }
});

router.post('/api/router/device-limit', async (req: Request, res: Response) => {
  try {
    const { limit } = deviceLimitSchema.parse(req.body);
    await routerService.setDeviceLimit(limit);
    const response: ApiResponse<any> = { success: true, message: `Device limit set to ${limit}` };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to set device limit' 
    };
    res.status(400).json(response);
  }
});

router.post('/api/router/qos', async (req: Request, res: Response) => {
  try {
    const qosSettings = qosSettingsSchema.parse(req.body);
    await routerService.setBandwidthLimit(qosSettings);
    const response: ApiResponse<any> = { success: true, message: 'QoS settings updated successfully' };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to update QoS settings' 
    };
    res.status(400).json(response);
  }
});

router.post('/api/router/signal', async (req: Request, res: Response) => {
  try {
    const { level } = signalPowerSchema.parse(req.body);
    await routerService.toggleSignalPower(level);
    const response: ApiResponse<any> = { success: true, message: `Signal power set to ${level}` };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to set signal power' 
    };
    res.status(400).json(response);
  }
});

router.post('/api/router/parental', async (req: Request, res: Response) => {
  try {
    const settings = parentalControlSettingsSchema.parse(req.body);
    await routerService.enableParentalControl(settings);
    const response: ApiResponse<any> = { success: true, message: 'Parental controls updated successfully' };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to update parental controls' 
    };
    res.status(400).json(response);
  }
});

router.post('/api/router/block', async (req: Request, res: Response) => {
  try {
    const identifier = deviceIdentifierSchema.parse(req.body);
    await routerService.blockDevice(identifier);
    const response: ApiResponse<any> = { 
      success: true, 
      message: `Device blocked: ${identifier.mac || identifier.ip}` 
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to block device' 
    };
    res.status(400).json(response);
  }
});

router.post('/api/router/unblock', async (req: Request, res: Response) => {
  try {
    const identifier = deviceIdentifierSchema.parse(req.body);
    await routerService.unblockDevice(identifier);
    const response: ApiResponse<any> = { 
      success: true, 
      message: `Device unblocked: ${identifier.mac || identifier.ip}` 
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to unblock device' 
    };
    res.status(400).json(response);
  }
});

router.get('/api/router/status', async (_req: Request, res: Response) => {
  try {
    const isConnected = await routerService.isConnected();
    const response: ApiResponse<any> = { 
      success: true, 
      data: { connected: isConnected } 
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: 'Failed to get router status' 
    };
    res.status(500).json(response);
  }
});

router.post('/api/router/disconnect', async (_req: Request, res: Response) => {
  try {
    await routerService.disconnect();
    const response: ApiResponse<any> = { success: true, message: 'Router disconnected successfully' };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<any> = { 
      success: false, 
      error: 'Failed to disconnect router' 
    };
    res.status(500).json(response);
  }
});

export default router;