import { Moon, Sun, Bell, AlertTriangle } from 'lucide-react';
import { useSocket } from '../hooks/useSocket';
import { useTheme } from '../context/ThemeContext';
import { StatusIndicator } from './ui/StatusIndicator';
import { Button } from './ui/Button';

export default function Header() {
  const { setTheme, actualTheme } = useTheme();
  const { connected, networkStatus, recentEvents } = useSocket();

  const toggleTheme = () => {
    setTheme(actualTheme === 'dark' ? 'light' : 'dark');
  };

  const activeThreats = recentEvents?.filter(event => event.status === 'active') || [];

  return (
    <header className="bg-card/95 backdrop-blur-sm border-b border-border/50 px-6 py-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div>
            <h2 className="text-xl font-semibold bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
              Network Security Dashboard
            </h2>
            <div className="text-xs text-muted-foreground mt-1">
              Real-time monitoring and threat detection
            </div>
          </div>
          {!connected && (
            <div className="flex items-center px-3 py-1.5 bg-red-500/10 text-red-600 rounded-lg border border-red-200 dark:border-red-800 animate-bounce-in">
              <StatusIndicator status="danger" size="sm" />
              <span className="text-sm font-medium ml-2">Connection Lost</span>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-3">
          {/* Threat Indicator */}
          {activeThreats.length > 0 && (
            <div className="flex items-center px-4 py-2 bg-gradient-to-r from-red-50 to-red-100 dark:from-red-950/50 dark:to-red-900/50 text-red-600 dark:text-red-200 rounded-lg border border-red-200 dark:border-red-800 shadow-sm animate-bounce-in">
              <AlertTriangle className="w-4 h-4 mr-2 animate-pulse" />
              <span className="text-sm font-semibold">
                {activeThreats.length} Active Threat{activeThreats.length > 1 ? 's' : ''}
              </span>
            </div>
          )}

          {/* Network Status */}
          <div className="flex items-center px-3 py-2 bg-muted/30 rounded-lg border border-border/30">
            <StatusIndicator 
              status={connected ? 'online' : 'offline'} 
              size="sm" 
            />
            <div className="ml-2 text-sm">
              <div className="font-medium text-foreground">
                {networkStatus ? `${networkStatus.onlineDevices}/${networkStatus.totalDevices}` : '--'}
              </div>
              <div className="text-xs text-muted-foreground">devices</div>
            </div>
          </div>

          {/* Notifications */}
          <Button
            variant="ghost"
            size="sm"
            className="relative"
            data-testid="notifications-button"
          >
            <Bell className="w-5 h-5" />
            {activeThreats.length > 0 && (
              <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center animate-pulse shadow-lg">
                {Math.min(activeThreats.length, 9)}
              </div>
            )}
          </Button>

          {/* Theme Toggle */}
          <Button
            onClick={toggleTheme}
            variant="ghost"
            size="sm"
            className="interactive-hover"
            data-testid="theme-toggle"
          >
            {actualTheme === 'dark' ? (
              <Sun className="w-5 h-5" />
            ) : (
              <Moon className="w-5 h-5" />
            )}
          </Button>
        </div>
      </div>
    </header>
  );
}