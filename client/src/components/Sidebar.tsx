import { Link, useLocation } from 'wouter';
import { 
  Shield, 
  Monitor, 
  Wifi, 
  AlertTriangle, 
  Settings, 
  FileText,
  Home
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useSocket } from '../context/SocketContext';
import { StatusIndicator } from './ui/StatusIndicator';

const navigation = [
  { name: 'Dashboard', href: '/', icon: Home },
  { name: 'Devices', href: '/devices', icon: Monitor },
  { name: 'Security', href: '/security', icon: Shield },
  { name: 'Router', href: '/router', icon: Wifi },
  { name: 'Logs', href: '/logs', icon: FileText },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export default function Sidebar() {
  const [location] = useLocation();
  const { connected, networkStatus } = useSocket();

  return (
    <div className="flex flex-col w-64 bg-card/95 backdrop-blur-sm border-r border-border/50 shadow-lg">
      {/* Logo */}
      <div className="flex items-center px-6 py-6 border-b border-border/50 bg-gradient-to-r from-primary/5 to-blue-500/5">
        <div className="p-2 bg-primary/10 rounded-lg mr-3">
          <Shield className="w-8 h-8 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">Shabakawy</h1>
          <p className="text-sm text-muted-foreground font-medium">Network Security</p>
        </div>
      </div>

      {/* Connection Status */}
      <div className="px-6 py-4 border-b border-border/50 bg-gradient-to-r from-background to-muted/20">
        <div className="flex items-center justify-between">
          <StatusIndicator 
            status={connected ? 'online' : 'offline'} 
            label={connected ? 'Connected' : 'Disconnected'}
            size="md"
          />
          {connected && (
            <div className="text-xs text-green-600 dark:text-green-400 font-medium px-2 py-1 bg-green-500/10 rounded-full border border-green-200 dark:border-green-800">
              Active
            </div>
          )}
        </div>
        {networkStatus && (
          <div className="mt-3 p-3 bg-muted/30 rounded-lg border border-border/30">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Devices Online</span>
              <span className="font-semibold text-foreground">{networkStatus.onlineDevices}/{networkStatus.totalDevices}</span>
            </div>
            {networkStatus.activeThreats > 0 && (
              <div className="flex items-center justify-between text-xs mt-2 p-2 bg-red-500/10 rounded border border-red-200 dark:border-red-800">
                <div className="flex items-center text-red-600 dark:text-red-400">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  <span>Active Threats</span>
                </div>
                <span className="font-semibold text-red-700 dark:text-red-300">{networkStatus.activeThreats}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6">
        <div className="space-y-1">
          {navigation.map((item, index) => {
            const Icon = item.icon;
            const isActive = location === item.href;
            
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "group flex items-center px-3 py-3 text-sm font-medium rounded-lg transition-all duration-200 animate-slide-up",
                  isActive
                    ? "bg-gradient-to-r from-primary to-primary/80 text-primary-foreground shadow-lg shadow-primary/20"
                    : "text-muted-foreground hover:bg-gradient-to-r hover:from-accent hover:to-accent/80 hover:text-accent-foreground hover:shadow-md hover:scale-105"
                )}
                style={{ animationDelay: `${index * 50}ms` }}
                data-testid={`nav-link-${item.name.toLowerCase()}`}
              >
                <div className={cn(
                  "p-1.5 rounded-md mr-3 transition-all duration-200",
                  isActive 
                    ? "bg-white/20" 
                    : "group-hover:bg-accent-foreground/10"
                )}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="font-medium">{item.name}</span>
                {isActive && (
                  <div className="ml-auto w-2 h-2 bg-white rounded-full animate-pulse" />
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* System Status */}
      <div className="px-6 py-4 border-t border-border/50 bg-gradient-to-r from-muted/20 to-background">
        <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border border-border/30">
          <div>
            <div className="text-xs font-semibold text-foreground mb-1">Network Monitor</div>
            <StatusIndicator 
              status={connected ? 'online' : 'offline'} 
              label={connected ? 'Active' : 'Inactive'}
              size="sm"
            />
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Status</div>
            <div className={cn(
              "text-xs font-bold",
              connected ? "text-green-600" : "text-red-600"
            )}>
              {connected ? 'ONLINE' : 'OFFLINE'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}