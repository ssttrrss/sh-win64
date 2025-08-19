import { useQuery } from '@tanstack/react-query';
import { Shield, Wifi, TrendingUp, TrendingDown, Activity, Users, Lock, Zap } from 'lucide-react';
import { useSocket } from '../hooks/useSocket';
import { formatMbps, cn, getSeverityColor, formatRelativeTime } from '../lib/utils';
import { Chart } from '../components/Chart';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { MetricCard } from '../components/ui/MetricCard';
import { StatusIndicator } from '../components/ui/StatusIndicator';

export default function Dashboard() {
  const { networkStatus, recentEvents, currentTraffic } = useSocket();

  const { data: dashboardData } = useQuery({
    queryKey: ['/api/dashboard'],
    queryFn: async () => {
      const response = await fetch('/api/dashboard');
      return response.json();
    },
    refetchInterval: 5000,
  });

  const stats = dashboardData?.data || {
    totalDevices: 0,
    onlineDevices: 0,
    blockedDevices: 0,
    activeThreats: 0,
    networkSpeed: { upload: 0, download: 0 },
    recentEvents: []
  };

  return (
    <div className="space-y-8">
      {/* Header Section */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">
            Network Dashboard
          </h1>
          <p className="text-lg text-muted-foreground mt-2">Monitor your network security and performance in real-time</p>
        </div>
        <div className="flex items-center space-x-3 px-4 py-2 bg-card border border-border rounded-lg shadow-sm">
          <div className={cn(
            "w-3 h-3 rounded-full animate-pulse",
            networkStatus ? "bg-green-500 shadow-lg shadow-green-500/50" : "bg-red-500 shadow-lg shadow-red-500/50"
          )} />
          <span className="text-sm font-medium">
            {networkStatus ? 'Monitoring Active' : 'Monitoring Inactive'}
          </span>
        </div>
      </div>

      {/* Enhanced Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Total Devices"
          value={stats.totalDevices}
          subtitle="Network connected"
          icon={<Users className="w-8 h-8" />}
          color="blue"
        />
        
        <MetricCard
          title="Online Devices"
          value={stats.onlineDevices}
          subtitle="Currently active"
          icon={<Activity className="w-8 h-8" />}
          color="green"
        />
        
        <MetricCard
          title="Blocked Devices"
          value={stats.blockedDevices}
          subtitle="Security blocked"
          icon={<Lock className="w-8 h-8" />}
          color="red"
        />
        
        <MetricCard
          title="Active Threats"
          value={stats.activeThreats}
          subtitle="Requires attention"
          icon={<Zap className="w-8 h-8" />}
          color="yellow"
        />
      </div>

      {/* Network Speed and Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Network Speed */}
        <Card variant="glass" hover animate>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wifi className="w-5 h-5 text-primary" />
              Network Speed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-green-50 to-green-100 dark:from-green-950/30 dark:to-green-900/30 rounded-lg border border-green-200 dark:border-green-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-500/10 rounded-lg">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <span className="text-sm font-medium text-green-700 dark:text-green-300">Upload</span>
                    <div className="text-xs text-green-600 dark:text-green-400">Outbound traffic</div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xl font-bold text-green-800 dark:text-green-200" data-testid="speed-upload">
                    {formatMbps(currentTraffic?.uploadSpeed || networkStatus?.averageUpload || stats.networkSpeed.upload)}
                  </span>
                </div>
              </div>
              
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-950/30 dark:to-blue-900/30 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-500/10 rounded-lg">
                    <TrendingDown className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <span className="text-sm font-medium text-blue-700 dark:text-blue-300">Download</span>
                    <div className="text-xs text-blue-600 dark:text-blue-400">Inbound traffic</div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xl font-bold text-blue-800 dark:text-blue-200" data-testid="speed-download">
                    {formatMbps(currentTraffic?.downloadSpeed || networkStatus?.averageDownload || stats.networkSpeed.download)}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Events */}
        <Card variant="glass" hover animate>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              Recent Security Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-80 overflow-y-auto custom-scrollbar">
              {recentEvents && recentEvents.length > 0 ? (
                recentEvents.slice(0, 5).map((event: any, index: number) => (
                  <div
                    key={event.id}
                    className={cn(
                      "flex items-center justify-between p-4 rounded-lg border transition-all duration-200 hover:shadow-md animate-slide-up",
                      getSeverityColor(event.severity)
                    )}
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-background/50 rounded-lg">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{event.eventType}</p>
                        <p className="text-xs text-muted-foreground">{formatRelativeTime(event.timestamp)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusIndicator 
                        status={event.severity === 'critical' ? 'danger' : event.severity === 'high' ? 'warning' : 'online'} 
                        size="sm" 
                      />
                      <span className="text-xs font-medium px-2 py-1 rounded-full bg-background/80 border">
                        {event.severity}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Shield className="w-12 h-12 text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground text-sm">No recent security events</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">Your network is secure</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Data Visualization Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card variant="glass" hover animate>
          <CardContent className="p-0">
            <Chart
              title="Device Types Distribution"
              type="donut"
              data={[
                { label: 'Smartphones', value: Math.floor(stats.onlineDevices * 0.4), color: '#3b82f6' },
                { label: 'Laptops', value: Math.floor(stats.onlineDevices * 0.3), color: '#10b981' },
                { label: 'IoT Devices', value: Math.floor(stats.onlineDevices * 0.2), color: '#f59e0b' },
                { label: 'Other', value: Math.floor(stats.onlineDevices * 0.1), color: '#ef4444' }
              ]}
            />
          </CardContent>
        </Card>
        
        <Card variant="glass" hover animate>
          <CardContent className="p-0">
            <Chart
              title="Network Traffic by Protocol"
              type="bar"
              data={[
                { label: 'HTTPS', value: 85, color: '#10b981' },
                { label: 'HTTP', value: 45, color: '#f59e0b' },
                { label: 'DNS', value: 30, color: '#3b82f6' },
                { label: 'SSH', value: 15, color: '#8b5cf6' },
                { label: 'FTP', value: 8, color: '#ef4444' }
              ]}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}