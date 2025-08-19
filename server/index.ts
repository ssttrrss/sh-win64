import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import routes from './routes.js';
import { createNetworkMonitor } from './network-monitor.js';
import { storage } from './storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Create network monitor instance
const networkMonitor = createNetworkMonitor(io);

const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, '../dist')));

// API Routes
app.use(routes);

// Socket.io real-time communication
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // Send initial dashboard data
  socket.emit('dashboard-update', async () => {
    try {
      const devices = await storage.getAllNetworkDevices();
      const recentEvents = await storage.getRecentSecurityEvents(5);
      const recentTraffic = await storage.getRecentNetworkTraffic(10);
      
      return {
        devices,
        recentEvents,
        recentTraffic,
        networkStatus: await networkMonitor.getNetworkStatus()
      };
    } catch (error) {
      console.error('Dashboard update error:', error);
      return null;
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });

  // Handle manual security scan request
  socket.on('manual-security-scan', async () => {
    try {
      const threats = await networkMonitor.performSecurityScan();
      socket.emit('security-scan-result', threats);
    } catch (error) {
      socket.emit('security-scan-error', 'Failed to perform security scan');
    }
  });

  // Handle device block/unblock requests
  socket.on('block-device', async (deviceId: string) => {
    try {
      const device = await storage.updateNetworkDevice(deviceId, {
        isBlocked: true,
        status: 'blocked',
        trustLevel: 'blocked'
      });
      
      if (device) {
        io.emit('device-updated', device);
        socket.emit('action-result', { success: true, message: 'Device blocked successfully' });
      } else {
        socket.emit('action-result', { success: false, message: 'Device not found' });
      }
    } catch (error) {
      socket.emit('action-result', { success: false, message: 'Failed to block device' });
    }
  });

  socket.on('unblock-device', async (deviceId: string) => {
    try {
      const device = await storage.updateNetworkDevice(deviceId, {
        isBlocked: false,
        status: 'online',
        trustLevel: 'neutral'
      });
      
      if (device) {
        io.emit('device-updated', device);
        socket.emit('action-result', { success: true, message: 'Device unblocked successfully' });
      } else {
        socket.emit('action-result', { success: false, message: 'Device not found' });
      }
    } catch (error) {
      socket.emit('action-result', { success: false, message: 'Failed to unblock device' });
    }
  });
});

// Serve React app for all other routes
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// Start network monitoring
networkMonitor.start();

// Periodic updates to connected clients
setInterval(async () => {
  try {
    const networkStatus = await networkMonitor.getNetworkStatus();
    const recentEvents = await storage.getRecentSecurityEvents(5);
    const recentTraffic = await storage.getRecentNetworkTraffic(1);
    
    io.emit('live-update', {
      networkStatus,
      recentEvents,
      currentTraffic: recentTraffic[0] || null
    });
  } catch (error) {
    console.error('Live update error:', error);
  }
}, 5000); // Update every 5 seconds

server.listen(PORT, () => {
  console.log(`🛡️ Shabakawy Network Security Monitor running on port ${PORT}`);
  console.log(`📊 Dashboard available at http://localhost:${PORT}`);
  console.log(`🔍 Network monitoring service started`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down Shabakawy...');
  networkMonitor.stop();
  server.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('Shutting down Shabakawy...');
  networkMonitor.stop();
  server.close();
  process.exit(0);
});