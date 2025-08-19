import { z } from 'zod';

// Network Device Schema
export const networkDeviceSchema = z.object({
  id: z.string(),
  ipAddress: z.string().regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/, "Invalid IP address"),
  macAddress: z.string().regex(/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/),
  hostname: z.string().optional(),
  vendor: z.string().optional(),
  deviceType: z.enum(['router', 'computer', 'mobile', 'smart_device', 'unknown']),
  status: z.enum(['online', 'offline', 'blocked', 'suspicious']),
  firstSeen: z.date(),
  lastSeen: z.date(),
  isBlocked: z.boolean().default(false),
  trustLevel: z.enum(['trusted', 'neutral', 'suspicious', 'blocked'])
});

export const insertNetworkDeviceSchema = networkDeviceSchema.omit({ id: true, firstSeen: true, lastSeen: true });
export type InsertNetworkDevice = z.infer<typeof insertNetworkDeviceSchema>;
export type NetworkDevice = z.infer<typeof networkDeviceSchema>;

// Security Event Schema
export const securityEventSchema = z.object({
  id: z.string(),
  timestamp: z.date(),
  eventType: z.enum(['arp_spoofing', 'dos_attack', 'port_scan', 'unauthorized_access', 'malicious_activity']),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  sourceIp: z.string().regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/, "Invalid IP address"),
  targetIp: z.string().regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/, "Invalid IP address").optional(),
  sourceDevice: z.string().optional(),
  description: z.string(),
  status: z.enum(['active', 'resolved', 'investigating']),
  actionTaken: z.string().optional(),
  blocked: z.boolean().default(false)
});

export const insertSecurityEventSchema = securityEventSchema.omit({ id: true, timestamp: true });
export type InsertSecurityEvent = z.infer<typeof insertSecurityEventSchema>;
export type SecurityEvent = z.infer<typeof securityEventSchema>;

// Network Traffic Schema
export const networkTrafficSchema = z.object({
  id: z.string(),
  timestamp: z.date(),
  deviceIp: z.string().regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/, "Invalid IP address"),
  uploadSpeed: z.number(), // Mbps
  downloadSpeed: z.number(), // Mbps
  totalUpload: z.number(), // MB
  totalDownload: z.number(), // MB
  activeConnections: z.number()
});

export const insertNetworkTrafficSchema = networkTrafficSchema.omit({ id: true, timestamp: true });
export type InsertNetworkTraffic = z.infer<typeof insertNetworkTrafficSchema>;
export type NetworkTraffic = z.infer<typeof networkTrafficSchema>;

// Router Configuration Schema
export const routerConfigSchema = z.object({
  id: z.string(),
  routerIp: z.string().regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/, "Invalid IP address"),
  adminUsername: z.string(),
  adminPassword: z.string(), // Will be encrypted in storage
  ssid: z.string(),
  wifiPassword: z.string(),
  maxDevices: z.number().min(1).max(255),
  bandwidthLimitUp: z.number().optional(), // Mbps
  bandwidthLimitDown: z.number().optional(), // Mbps
  signalStrength: z.enum(['low', 'medium', 'high', 'maximum']),
  dnsFiltering: z.boolean().default(false),
  parentalControl: z.boolean().default(false),
  lastModified: z.date()
});

export const insertRouterConfigSchema = routerConfigSchema.omit({ id: true, lastModified: true });
export type InsertRouterConfig = z.infer<typeof insertRouterConfigSchema>;
export type RouterConfig = z.infer<typeof routerConfigSchema>;

// System Settings Schema
export const systemSettingsSchema = z.object({
  id: z.string(),
  language: z.enum(['en', 'ar']).default('en'),
  theme: z.enum(['light', 'dark', 'system']).default('system'),
  notifications: z.boolean().default(true),
  soundAlerts: z.boolean().default(true),
  autoBlock: z.boolean().default(false),
  monitoringEnabled: z.boolean().default(true),
  scanInterval: z.number().min(5).max(300).default(30), // seconds
  logRetentionDays: z.number().min(1).max(365).default(30),
  requireAuth: z.boolean().default(false),
  authPin: z.string().optional()
});

export const insertSystemSettingsSchema = systemSettingsSchema.omit({ id: true });
export type InsertSystemSettings = z.infer<typeof insertSystemSettingsSchema>;
export type SystemSettings = z.infer<typeof systemSettingsSchema>;

// API Response Types
export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

export type DashboardStats = {
  totalDevices: number;
  onlineDevices: number;
  blockedDevices: number;
  activeThreats: number;
  networkSpeed: {
    upload: number;
    download: number;
  };
  recentEvents: SecurityEvent[];
};

// Router Management Schemas
export const routerCredentialsSchema = z.object({
  ip: z.string().regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/, "Invalid IP address"),
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required")
});

export const wifiSettingsSchema = z.object({
  ssid: z.string().min(1).max(32, "SSID must be between 1 and 32 characters"),
  password: z.string().min(8, "WiFi password must be at least 8 characters"),
  channel: z.number().min(1).max(14).optional(),
  bandwidth: z.enum(['20MHz', '40MHz', '80MHz']).optional(),
  security: z.enum(['WPA2', 'WPA3', 'WPA2/WPA3']).optional(),
  hidden: z.boolean().optional()
});

export const qosSettingsSchema = z.object({
  enabled: z.boolean(),
  uploadLimit: z.number().min(0).optional(),
  downloadLimit: z.number().min(0).optional(),
  deviceLimits: z.array(z.object({
    mac: z.string().regex(/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/),
    uploadLimit: z.number().min(0),
    downloadLimit: z.number().min(0)
  })).optional()
});

export const parentalControlSettingsSchema = z.object({
  enabled: z.boolean(),
  dnsBlocklist: z.array(z.string()).optional(),
  timeRestrictions: z.array(z.object({
    mac: z.string().regex(/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/),
    schedule: z.string()
  })).optional()
});

export const deviceIdentifierSchema = z.object({
  mac: z.string().regex(/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/).optional(),
  ip: z.string().regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/).optional()
}).refine(data => data.mac || data.ip, {
  message: "Either MAC address or IP address must be provided"
});

export const deviceLimitSchema = z.object({
  limit: z.number().min(1).max(255, "Device limit must be between 1 and 255")
});

export const signalPowerSchema = z.object({
  level: z.enum(['low', 'medium', 'high'])
});

export type RouterCredentials = z.infer<typeof routerCredentialsSchema>;
export type WifiSettings = z.infer<typeof wifiSettingsSchema>;
export type QoSSettings = z.infer<typeof qosSettingsSchema>;
export type ParentalControlSettings = z.infer<typeof parentalControlSettingsSchema>;
export type DeviceIdentifier = z.infer<typeof deviceIdentifierSchema>;
export type DeviceLimit = z.infer<typeof deviceLimitSchema>;
export type SignalPower = z.infer<typeof signalPowerSchema>;