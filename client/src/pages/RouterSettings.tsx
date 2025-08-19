import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '../lib/queryClient';
import { useToast } from '../hooks/use-toast';
import { cn } from '../lib/utils';
import { RouterCredentials, WifiSettings, QoSSettings, DeviceLimit, ParentalControlSettings, SignalPower, deviceIdentifierSchema } from '../../../shared/schema';
import { Skeleton, CardSkeleton, TabsSkeleton } from '../components/Skeleton';
import { 
  Wifi, 
  Shield, 
  Settings, 
  AlertTriangle, 
  CheckCircle, 
  RefreshCw, 
  Eye, 
  EyeOff,
  Router
} from 'lucide-react';

interface RouterInfo {
  model: string;
  firmwareVersion: string;
  uptime: string;
}

interface RouterStatus {
  connected: boolean;
  info?: RouterInfo;
}

export default function RouterSettings() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('connection');
  const [showPassword, setShowPassword] = useState(false);
  const [credentials, setCredentials] = useState<RouterCredentials>({
    ip: '',
    username: '',
    password: ''
  });

  // Fetch router status
  const { data: statusData, isLoading: statusLoading } = useQuery({
    queryKey: ['/api/router/status'],
    queryFn: async () => {
      const response = await apiRequest('/api/router/status');
      return response.json();
    },
    refetchInterval: 10000,
  });

  const routerStatus: RouterStatus = (statusData as RouterStatus) || { connected: false };

  const { data: infoData } = useQuery({
    queryKey: ['/api/router/info'],
    queryFn: async () => {
      const response = await apiRequest('/api/router/info');
      return response.json();
    },
    enabled: !!routerStatus.connected,
    refetchInterval: 30000,
  });

  // Router connection mutation
  const connectMutation = useMutation({
    mutationFn: async (creds: RouterCredentials) => {
      const response = await apiRequest('/api/router/connect', {
        method: 'POST',
        body: JSON.stringify(creds)
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/router/status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/router/info'] });
      toast({ title: 'Router Connected', description: 'Successfully connected to router.' });
    },
    onError: (error: any) => {
      toast({ title: 'Connection Failed', description: error.message || 'Failed to connect to router.', variant: 'destructive' });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('/api/router/disconnect', {
        method: 'POST'
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/router/status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/router/info'] });
      toast({ title: 'Router Disconnected', description: 'Disconnected from router.' });
    },
  });

  const handleConnect = () => {
    connectMutation.mutate(credentials);
  };

  const handleDisconnect = () => {
    disconnectMutation.mutate();
  };

  // WiFi settings mutation
  const wifiMutation = useMutation({
    mutationFn: async (payload: WifiSettings) => {
      const response = await apiRequest('/api/router/wifi', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'WiFi Updated', description: 'WiFi settings saved successfully.' });
    },
    onError: (error: any) => {
      toast({ title: 'WiFi Update Failed', description: error.message || 'Failed to update WiFi.', variant: 'destructive' });
    },
  });

  // Device limit mutation
  const deviceLimitMutation = useMutation({
    mutationFn: async (payload: DeviceLimit) => {
      const response = await apiRequest('/api/router/device-limit', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Device Limit Updated', description: 'Device limit saved successfully.' });
    },
    onError: (error: any) => {
      toast({ title: 'Update Failed', description: error.message || 'Failed to set device limit.', variant: 'destructive' });
    },
  });

  // QoS mutation
  const qosMutation = useMutation({
    mutationFn: async (payload: QoSSettings) => {
      const response = await apiRequest('/api/router/qos', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'QoS Updated', description: 'QoS settings saved successfully.' });
    },
    onError: (error: any) => {
      toast({ title: 'Update Failed', description: error.message || 'Failed to update QoS.', variant: 'destructive' });
    },
  });

  // Signal power mutation
  const signalMutation = useMutation({
    mutationFn: async (payload: SignalPower) => {
      const response = await apiRequest('/api/router/signal', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Signal Power Updated', description: 'Signal power changed successfully.' });
    },
    onError: (error: any) => {
      toast({ title: 'Update Failed', description: error.message || 'Failed to change signal power.', variant: 'destructive' });
    },
  });

  // Parental control mutation
  const parentalMutation = useMutation({
    mutationFn: async (payload: ParentalControlSettings) => {
      const response = await apiRequest('/api/router/parental', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Parental Control Updated', description: 'Parental control settings saved successfully.' });
    },
    onError: (error: any) => {
      toast({ title: 'Update Failed', description: error.message || 'Failed to update parental control.', variant: 'destructive' });
    },
  });

  // Block device mutation
  const blockDeviceMutation = useMutation({
    mutationFn: async (payload: { mac?: string; ip?: string }) => {
      // client-side quick validation
      deviceIdentifierSchema.parse(payload);
      const response = await apiRequest('/api/router/block', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return response.json();
    },
    onSuccess: (_data, variables) => {
      toast({ title: 'Device Blocked', description: `Blocked ${variables.mac || variables.ip}` });
    },
    onError: (error: any) => {
      toast({ title: 'Block Failed', description: error.message || 'Failed to block device.', variant: 'destructive' });
    },
  });

  // Local UI state for forms (simple primitives)
  const [ssid, setSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [channel, setChannel] = useState<number | undefined>(undefined);
  const [bandwidth, setBandwidth] = useState<'20MHz'|'40MHz'|'80MHz'|undefined>(undefined);

  const [qosEnabledState, setQosEnabled] = useState(false);
  const [qosUpload, setQosUpload] = useState<number | undefined>(undefined);
  const [qosDownload, setQosDownload] = useState<number | undefined>(undefined);
  const [deviceLimitValue, setDeviceLimitValue] = useState<number | undefined>(undefined);

  const [parentalEnabledState, setParentalEnabled] = useState(false);
  const [dnsBlocklistText, setDnsBlocklistText] = useState('');

  const [signalLevelState, setSignalLevel] = useState<'low'|'medium'|'high'>('medium');
  const [blockMacState, setBlockMac] = useState('');
  const [blockIpState, setBlockIp] = useState('');

  const tabs = [
    { id: 'connection', label: 'Connection', icon: Router },
    { id: 'wifi', label: 'WiFi Settings', icon: Wifi },
    { id: 'qos', label: 'QoS & Limits', icon: Settings },
    { id: 'parental', label: 'Parental Control', icon: Shield },
    { id: 'advanced', label: 'Advanced', icon: Settings },
  ];

  if (statusLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-5 w-96" />
          </div>
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
        <TabsSkeleton />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
            Router Settings
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground mt-2">Configure your router settings and security preferences</p>
        </div>
        <div className={cn(
          "flex items-center space-x-3 px-4 py-2 rounded-lg border transition-all duration-300",
          routerStatus.connected 
            ? "bg-green-50 dark:bg-green-950/50 border-green-200 dark:border-green-800 shadow-lg shadow-green-500/10" 
            : "bg-yellow-50 dark:bg-yellow-950/50 border-yellow-200 dark:border-yellow-800 shadow-lg shadow-yellow-500/10"
        )}>
          {routerStatus.connected ? (
            <>
              <CheckCircle className="w-5 h-5 text-green-500 animate-pulse" />
              <span className="text-sm font-medium text-green-700 dark:text-green-300">Connected</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-5 h-5 text-yellow-500 animate-pulse" />
              <span className="text-sm font-medium text-yellow-700 dark:text-yellow-300">Disconnected</span>
            </>
          )}
        </div>
      </div>

      <div className="relative bg-gradient-to-r from-background to-muted/20 rounded-xl p-1 border border-border/50 shadow-lg">
        <nav className="flex flex-wrap gap-1 sm:flex-nowrap sm:space-x-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative flex items-center space-x-2 py-2 px-3 sm:py-3 sm:px-4 rounded-lg font-medium text-xs sm:text-sm transition-all duration-300 group flex-1 sm:flex-initial justify-center sm:justify-start",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-105"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50 hover:scale-102"
                )}
              >
                <Icon className={cn(
                  "w-4 h-4 transition-all duration-300",
                  isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"
                )} />
                <span className="relative z-10 hidden sm:inline">{tab.label}</span>
                <span className="relative z-10 sm:hidden">{tab.label.split(' ')[0]}</span>
                {isActive && (
                  <div className="absolute inset-0 bg-gradient-to-r from-primary to-purple-600 rounded-lg opacity-90 -z-10" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-6">
        {activeTab === 'connection' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Connection Form */}
              <div className="group relative overflow-hidden bg-gradient-to-br from-card to-muted/20 border border-border/50 rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-16 translate-x-16"></div>
                <h3 className="text-xl font-bold mb-6 bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
                  Router Connection
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Router IP Address</label>
                    <input
                      type="text"
                      placeholder="192.168.1.1"
                      value={credentials.ip}
                      onChange={(e) => setCredentials(prev => ({ ...prev, ip: e.target.value }))}
                      className={cn(
                        "w-full px-4 py-3 border rounded-lg bg-background/50 backdrop-blur-sm transition-all duration-300 focus:ring-2 focus:ring-primary/20 focus:border-primary",
                        routerStatus.connected 
                          ? "border-muted text-muted-foreground cursor-not-allowed" 
                          : "border-border hover:border-primary/50"
                      )}
                      disabled={routerStatus.connected}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Admin Username</label>
                    <input
                      type="text"
                      placeholder="admin"
                      value={credentials.username}
                      onChange={(e) => setCredentials(prev => ({ ...prev, username: e.target.value }))}
                      className="w-full px-3 py-2 border border-border rounded-md bg-background"
                      disabled={routerStatus.connected}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Admin Password</label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter admin password"
                        value={credentials.password}
                        onChange={(e) => setCredentials(prev => ({ ...prev, password: e.target.value }))}
                        className="w-full px-3 py-2 pr-10 border border-border rounded-md bg-background"
                        disabled={routerStatus.connected}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        disabled={routerStatus.connected}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="flex space-x-3">
                  {!routerStatus.connected ? (
                    <button
                      onClick={handleConnect}
                      disabled={connectMutation.isPending || !credentials.ip || !credentials.username || !credentials.password}
                      className="flex items-center px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50"
                    >
                      {connectMutation.isPending ? (
                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Router className="w-4 h-4 mr-2" />
                      )}
                      Connect to Router
                    </button>
                  ) : (
                    <button
                      onClick={handleDisconnect}
                      disabled={disconnectMutation.isPending}
                      className="flex items-center px-4 py-2 bg-destructive text-destructive-foreground rounded-md hover:bg-destructive/90 transition-colors disabled:opacity-50"
                    >
                      {disconnectMutation.isPending ? (
                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 mr-2" />
                      )}
                      Disconnect
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-lg">Connection Status</h4>
                <div className="p-4 border border-border rounded-lg">
                  <div className="flex items-center space-x-3 mb-3">
                    {routerStatus.connected ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-yellow-500" />
                    )}
                    <span className="font-medium">
                      {routerStatus.connected ? 'Connected' : 'Not Connected'}
                    </span>
                  </div>
                  {routerStatus.connected && (
                    <div className="space-y-2 text-sm text-muted-foreground">
                      <div>Model: {(infoData && (infoData as any).data?.model) || 'Unknown'}</div>
                      <div>Firmware: {(infoData && (infoData as any).data?.firmwareVersion) || 'Unknown'}</div>
                      <div>Uptime: {(infoData && (infoData as any).data?.uptime) || 'Unknown'}</div>
                    </div>
                  )}
                  {!routerStatus.connected && (
                    <p className="text-sm text-muted-foreground">
                      Enter your router credentials and click connect to manage your router settings.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {(activeTab !== 'connection') && (
          <div className="space-y-6">
            {activeTab === 'wifi' && (
              <div className="group relative overflow-hidden bg-gradient-to-br from-card to-muted/20 border border-border/50 rounded-xl p-6 shadow-lg">
                <h3 className="text-xl font-bold mb-6">WiFi Settings</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">SSID</label>
                    <input className="w-full px-3 py-2 border border-border rounded-md bg-background" onChange={(e)=>setSsid(e.target.value)} value={ssid} placeholder="MyWiFi" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Password</label>
                    <input className="w-full px-3 py-2 border border-border rounded-md bg-background" type="password" onChange={(e)=>setWifiPass(e.target.value)} value={wifiPass} placeholder="********" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Channel</label>
                    <input className="w-full px-3 py-2 border border-border rounded-md bg-background" type="number" min={1} max={14} onChange={(e)=>setChannel(Number(e.target.value))} value={channel ?? ''} placeholder="Auto" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Bandwidth</label>
                    <select className="w-full px-3 py-2 border border-border rounded-md bg-background" onChange={(e)=>setBandwidth((e.target.value || undefined) as any)} value={bandwidth ?? ''}>
                      <option value="">Auto</option>
                      <option value="20MHz">20MHz</option>
                      <option value="40MHz">40MHz</option>
                      <option value="80MHz">80MHz</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => wifiMutation.mutate({ ssid, password: wifiPass, channel: channel || undefined, bandwidth: bandwidth || undefined })}
                    disabled={!routerStatus.connected || wifiMutation.isPending}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50"
                  >
                    Save WiFi
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'qos' && (
              <div className="group relative overflow-hidden bg-gradient-to-br from-card to-muted/20 border border-border/50 rounded-xl p-6 shadow-lg space-y-6">
                <h3 className="text-xl font-bold">QoS & Limits</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex items-center gap-2">
                    <input id="qos-enabled" type="checkbox" checked={qosEnabledState} onChange={(e)=>setQosEnabled(e.target.checked)} />
                    <label htmlFor="qos-enabled" className="text-sm font-medium">Enable QoS</label>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Upload Limit (Mbps)</label>
                    <input type="number" className="w-full px-3 py-2 border border-border rounded-md bg-background" value={qosUpload ?? ''} onChange={(e)=>setQosUpload(Number(e.target.value))} placeholder="e.g. 20" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Download Limit (Mbps)</label>
                    <input type="number" className="w-full px-3 py-2 border border-border rounded-md bg-background" value={qosDownload ?? ''} onChange={(e)=>setQosDownload(Number(e.target.value))} placeholder="e.g. 100" />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => qosMutation.mutate({ enabled: qosEnabledState, uploadLimit: qosUpload || undefined, downloadLimit: qosDownload || undefined })}
                    disabled={!routerStatus.connected || qosMutation.isPending}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50"
                  >
                    Save QoS
                  </button>
                </div>

                <div className="pt-4 border-t border-border/50 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Device Limit</label>
                    <input type="number" className="w-full px-3 py-2 border border-border rounded-md bg-background" value={deviceLimitValue ?? ''} min={1} max={255} onChange={(e)=>setDeviceLimitValue(Number(e.target.value))} placeholder="e.g. 50" />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={() => deviceLimitMutation.mutate({ limit: deviceLimitValue || 1 })}
                      disabled={!routerStatus.connected || deviceLimitMutation.isPending}
                      className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50"
                    >
                      Set Device Limit
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'parental' && (
              <div className="group relative overflow-hidden bg-gradient-to-br from-card to-muted/20 border border-border/50 rounded-xl p-6 shadow-lg space-y-4">
                <h3 className="text-xl font-bold">Parental Control</h3>
                <div className="flex items-center gap-2">
                  <input id="parental-enabled" type="checkbox" checked={parentalEnabledState} onChange={(e)=>setParentalEnabled(e.target.checked)} />
                  <label htmlFor="parental-enabled" className="text-sm font-medium">Enable Parental Control</label>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">DNS Blocklist (comma separated)</label>
                  <textarea className="w-full px-3 py-2 border border-border rounded-md bg-background" rows={3} value={dnsBlocklistText} onChange={(e)=>setDnsBlocklistText(e.target.value)} placeholder="ads.example.com, tracker.com" />
                </div>
                <div>
                  <button
                    onClick={() => parentalMutation.mutate({ enabled: parentalEnabledState, dnsBlocklist: dnsBlocklistText.split(',').map(s=>s.trim()).filter(Boolean) })}
                    disabled={!routerStatus.connected || parentalMutation.isPending}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50"
                  >
                    Save Parental Control
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'advanced' && (
              <div className="group relative overflow-hidden bg-gradient-to-br from-card to-muted/20 border border-border/50 rounded-xl p-6 shadow-lg space-y-6">
                <h3 className="text-xl font-bold">Advanced</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Signal Power</label>
                    <select className="w-full px-3 py-2 border border-border rounded-md bg-background" value={signalLevelState} onChange={(e)=>setSignalLevel(e.target.value as any)}>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={() => signalMutation.mutate({ level: signalLevelState })}
                      disabled={!routerStatus.connected || signalMutation.isPending}
                      className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50"
                    >
                      Apply Signal Power
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-border/50 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Block Device by MAC</label>
                    <input className="w-full px-3 py-2 border border-border rounded-md bg-background" value={blockMacState} onChange={(e)=>setBlockMac(e.target.value)} placeholder="AA:BB:CC:DD:EE:FF" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">or IP</label>
                    <input className="w-full px-3 py-2 border border-border rounded-md bg-background" value={blockIpState} onChange={(e)=>setBlockIp(e.target.value)} placeholder="192.168.1.50" />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={() => blockDeviceMutation.mutate({ mac: blockMacState || undefined, ip: blockIpState || undefined })}
                      disabled={!routerStatus.connected || blockDeviceMutation.isPending}
                      className="px-4 py-2 bg-destructive text-destructive-foreground rounded-md disabled:opacity-50"
                    >
                      Block Device
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
