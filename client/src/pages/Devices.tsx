import { useQuery } from '@tanstack/react-query';
import { Monitor, Smartphone, Router, Home, Ban, CheckCircle, AlertTriangle, MoreVertical, Clock, Wifi, Filter } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { NetworkDevice } from '@shared/schema';
import { cn, formatRelativeTime, getStatusColor } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { MetricCard } from '../components/ui/MetricCard';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { Button } from '../components/ui/Button';

export default function Devices() {
  const { socket } = useSocket();

  const { data: devicesData, isLoading, refetch } = useQuery({
    queryKey: ['/api/devices'],
    queryFn: async () => {
      const response = await fetch('/api/devices');
      return response.json();
    },
    refetchInterval: 10000,
  });

  const devices: NetworkDevice[] = devicesData?.data || [];

  const getDeviceIconComponent = (deviceType: string) => {
    switch (deviceType) {
      case 'router': return <Router className="w-5 h-5" />;
      case 'computer': return <Monitor className="w-5 h-5" />;
      case 'mobile': return <Smartphone className="w-5 h-5" />;
      case 'smart_device': return <Home className="w-5 h-5" />;
      default: return <Monitor className="w-5 h-5" />;
    }
  };

  const handleBlockDevice = async (deviceId: string) => {
    if (socket) {
      socket.emit('block-device', deviceId);
      setTimeout(() => refetch(), 1000);
    }
  };

  const handleUnblockDevice = async (deviceId: string) => {
    if (socket) {
      socket.emit('unblock-device', deviceId);
      setTimeout(() => refetch(), 1000);
    }
  };


  const statusStats = devices.reduce((acc, device) => {
    acc[device.status] = (acc[device.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">Devices</h1>
          <p className="text-lg text-muted-foreground mt-2">Manage and monitor connected devices</p>
        </div>
        <Card variant="glass">
          <CardContent>
            <div className="space-y-4">
              <div className="skeleton-text w-1/4"></div>
              {[...Array(4)].map((_, i) => (
                <div key={i} className="skeleton h-16 animate-shimmer"></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">
            Network Devices
          </h1>
          <p className="text-lg text-muted-foreground mt-2">Manage and monitor connected devices in real-time</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="md" icon={<Filter className="w-4 h-4" />}>
            Filter
          </Button>
          <Button 
            onClick={() => refetch()}
            variant="primary"
            size="md"
            icon={<Wifi className="w-4 h-4" />}
            className="interactive-hover"
            data-testid="refresh-devices"
          >
            Scan Network
          </Button>
        </div>
      </div>

      {/* Device Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Total Devices"
          value={devices.length}
          subtitle="Connected to network"
          icon={<Monitor className="w-8 h-8" />}
          color="blue"
        />
        
        <MetricCard
          title="Online Devices"
          value={statusStats.online || 0}
          subtitle="Currently active"
          icon={<CheckCircle className="w-8 h-8" />}
          color="green"
        />
        
        <MetricCard
          title="Blocked Devices"
          value={devices.filter(d => d.isBlocked).length}
          subtitle="Security blocked"
          icon={<Ban className="w-8 h-8" />}
          color="red"
        />
        
        <MetricCard
          title="Suspicious Devices"
          value={devices.filter(d => d.trustLevel === 'suspicious').length}
          subtitle="Requires attention"
          icon={<AlertTriangle className="w-8 h-8" />}
          color="yellow"
        />
      </div>

      {/* Device List */}
      <Card variant="glass" hover animate>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Monitor className="w-5 h-5 text-primary" />
              Connected Devices
            </CardTitle>
            <div className="flex items-center gap-3">
              <StatusIndicator status="online" label="Live monitoring" size="sm" />
              <div className="text-sm text-muted-foreground">
                {devices.length} devices found
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden border border-border/30 rounded-lg bg-background/50">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Device</th>
                    <th>IP Address</th>
                    <th>Status</th>
                    <th>Trust Level</th>
                    <th>Last Seen</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {devices.map((device) => (
                    <tr 
                      key={device.id} 
                      className={cn(
                        "border-t border-border hover:bg-muted/30 transition-colors",
                        device.isBlocked && "bg-red-50 dark:bg-red-950/20"
                      )}
                      data-testid={`device-row-${device.id}`}
                    >
                      <td>
                        <div className="flex items-center space-x-4">
                          <div className={cn(
                            "p-3 rounded-xl transition-all duration-200",
                            device.status === 'online' ? "bg-green-100 dark:bg-green-900/30 text-green-600 shadow-sm" :
                            device.status === 'blocked' ? "bg-red-100 dark:bg-red-900/30 text-red-600 shadow-sm" :
                            "bg-gray-100 dark:bg-gray-900/30 text-gray-600 shadow-sm"
                          )}>
                            {getDeviceIconComponent(device.deviceType)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-foreground truncate">
                              {device.hostname || `Device-${device.ipAddress.split('.').pop()}`}
                            </div>
                            <div className="text-sm text-muted-foreground truncate">
                              {device.vendor || 'Unknown Vendor'}
                            </div>
                            <div className="text-xs text-muted-foreground font-mono mt-1 px-2 py-1 bg-muted/30 rounded border inline-block">
                              {device.macAddress}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="font-mono text-sm px-3 py-1.5 bg-muted/20 rounded-lg border border-border/30 inline-block">
                          {device.ipAddress}
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <StatusIndicator 
                            status={device.status === 'online' ? 'online' : device.status === 'blocked' ? 'danger' : 'offline'} 
                            size="sm" 
                          />
                          <span className={cn(
                            "inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold border",
                            getStatusColor(device.status)
                          )}>
                            {device.status.charAt(0).toUpperCase() + device.status.slice(1)}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <StatusIndicator 
                            status={
                              device.trustLevel === 'trusted' ? 'online' :
                              device.trustLevel === 'suspicious' ? 'warning' :
                              device.trustLevel === 'blocked' ? 'danger' : 'offline'
                            } 
                            size="sm" 
                          />
                          <span className={cn(
                            "text-sm font-medium px-2 py-1 rounded-md",
                            device.trustLevel === 'trusted' ? "text-green-700 bg-green-100 dark:text-green-300 dark:bg-green-900/30" :
                            device.trustLevel === 'suspicious' ? "text-yellow-700 bg-yellow-100 dark:text-yellow-300 dark:bg-yellow-900/30" :
                            device.trustLevel === 'blocked' ? "text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-900/30" :
                            "text-gray-700 bg-gray-100 dark:text-gray-300 dark:bg-gray-900/30"
                          )}>
                            {device.trustLevel}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground px-2 py-1 bg-muted/20 rounded-lg">
                          <Clock className="w-4 h-4" />
                          <span className="font-medium">{formatRelativeTime(device.lastSeen)}</span>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          {device.isBlocked ? (
                            <Button
                              onClick={() => handleUnblockDevice(device.id)}
                              variant="outline"
                              size="sm"
                              icon={<CheckCircle className="w-3 h-3" />}
                              className="text-green-700 border-green-200 hover:bg-green-50 dark:text-green-300 dark:border-green-800 dark:hover:bg-green-900/20"
                              data-testid={`unblock-device-${device.id}`}
                            >
                              Unblock
                            </Button>
                          ) : (
                            <Button
                              onClick={() => handleBlockDevice(device.id)}
                              variant="outline"
                              size="sm"
                              icon={<Ban className="w-3 h-3" />}
                              className="text-red-700 border-red-200 hover:bg-red-50 dark:text-red-300 dark:border-red-800 dark:hover:bg-red-900/20"
                              data-testid={`block-device-${device.id}`}
                            >
                              Block
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" className="p-2">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {devices.length === 0 && (
            <div className="text-center py-16">
              <div className="p-4 bg-muted/20 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
                <Wifi className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-3">No devices detected</h3>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Start network scanning to discover and monitor connected devices on your network
              </p>
              <Button
                onClick={() => refetch()}
                variant="primary"
                size="lg"
                icon={<Wifi className="w-4 h-4" />}
                className="interactive-hover"
              >
                Start Network Scan
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}