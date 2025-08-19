import { useQuery } from '@tanstack/react-query';
import { Shield, AlertTriangle, Eye, Ban, CheckCircle, Clock, Search, Filter, RefreshCw, Activity } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { SecurityEvent } from '@shared/schema';
import { cn, formatRelativeTime, getSeverityColor } from '../lib/utils';
import { useState } from 'react';

export default function Security() {
  const { socket, recentEvents } = useSocket();
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const { data: eventsData, isLoading, refetch } = useQuery<any>({
    queryKey: ['/api/security-events'],
    refetchInterval: 5000,
  });

  const allEvents: SecurityEvent[] = eventsData?.data || recentEvents || [];
  
  const filteredEvents = allEvents.filter(event => {
    if (filterSeverity !== 'all' && event.severity !== filterSeverity) return false;
    if (filterStatus !== 'all' && event.status !== filterStatus) return false;
    return true;
  });

  const severityStats = allEvents.reduce((acc, event) => {
    acc[event.severity] = (acc[event.severity] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const statusStats = allEvents.reduce((acc, event) => {
    acc[event.status] = (acc[event.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const handleManualScan = () => {
    if (socket) {
      socket.emit('manual-security-scan');
      setTimeout(() => refetch(), 1000);
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return <AlertTriangle className="w-4 h-4 text-red-500 animate-pulse" />;
      case 'high': return <AlertTriangle className="w-4 h-4 text-red-400" />;
      case 'medium': return <Eye className="w-4 h-4 text-yellow-500" />;
      case 'low': return <Activity className="w-4 h-4 text-blue-500" />;
      default: return <Shield className="w-4 h-4 text-gray-500" />;
    }
  };

  const getEventTypeIcon = (eventType: string) => {
    switch (eventType) {
      case 'arp_spoofing': return '🕵️';
      case 'dos_attack': return '⚡';
      case 'port_scan': return '🔍';
      case 'unauthorized_access': return '🚫';
      case 'malicious_activity': return '⚠️';
      default: return '❓';
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Security</h1>
          <p className="text-muted-foreground">Monitor threats and security events</p>
        </div>
        <div className="dashboard-card">
          <div className="animate-pulse">
            <div className="h-4 bg-muted rounded w-1/3 mb-4"></div>
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-20 bg-muted rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Security</h1>
          <p className="text-muted-foreground">Monitor threats and security events</p>
        </div>
        <button
          onClick={handleManualScan}
          className="flex items-center px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          data-testid="manual-security-scan"
        >
          <Search className="w-4 h-4 mr-2" />
          Security Scan
        </button>
      </div>

      {/* Security Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="dashboard-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Active Threats</p>
              <p className={cn(
                "text-2xl font-bold",
                statusStats.active > 0 ? "text-red-600 animate-pulse" : "text-green-600"
              )}>
                {statusStats.active || 0}
              </p>
            </div>
            <AlertTriangle className={cn(
              "w-6 h-6",
              statusStats.active > 0 ? "text-red-500 animate-pulse" : "text-green-500"
            )} />
          </div>
        </div>
        <div className="dashboard-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Critical Events</p>
              <p className="text-2xl font-bold text-red-600">{severityStats.critical || 0}</p>
            </div>
            <Shield className="w-6 h-6 text-red-500" />
          </div>
        </div>
        <div className="dashboard-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Total Events</p>
              <p className="text-2xl font-bold text-foreground">{allEvents.length}</p>
            </div>
            <Activity className="w-6 h-6 text-blue-500" />
          </div>
        </div>
        <div className="dashboard-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Resolved</p>
              <p className="text-2xl font-bold text-green-600">{statusStats.resolved || 0}</p>
            </div>
            <CheckCircle className="w-6 h-6 text-green-500" />
          </div>
        </div>
      </div>

      {/* Live Threat Indicator */}
      {statusStats.active > 0 && (
        <div className="dashboard-card border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-red-100 dark:bg-red-900 rounded-full animate-pulse">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-red-800 dark:text-red-200">Active Security Threats Detected</h3>
                <p className="text-sm text-red-600 dark:text-red-300">
                  {statusStats.active} active threat{statusStats.active > 1 ? 's' : ''} requiring immediate attention
                </p>
              </div>
            </div>
            <button className="px-3 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors text-sm">
              View All Threats
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="dashboard-card">
        <div className="flex flex-wrap items-center gap-4 mb-4">
          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">Filters:</span>
          </div>
          
          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="px-3 py-1 bg-background border border-border rounded-md text-sm"
            data-testid="filter-severity"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1 bg-background border border-border rounded-md text-sm"
            data-testid="filter-status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
          </select>

          <button
            onClick={() => {
              setFilterSeverity('all');
              setFilterStatus('all');
            }}
            className="px-3 py-1 bg-muted text-muted-foreground rounded-md hover:bg-muted/80 transition-colors text-sm"
          >
            Clear Filters
          </button>

          <button
            onClick={() => refetch()}
            className="ml-auto flex items-center px-3 py-1 bg-muted text-muted-foreground rounded-md hover:bg-muted/80 transition-colors text-sm"
          >
            <RefreshCw className="w-3 h-3 mr-1" />
            Refresh
          </button>
        </div>

        {/* Events List */}
        <div className="space-y-4">
          {filteredEvents.length === 0 ? (
            <div className="text-center py-12">
              <Shield className="w-12 h-12 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No Security Events</h3>
              <p className="text-muted-foreground mb-4">
                {allEvents.length === 0 
                  ? "Your network is secure. No threats detected." 
                  : "No events match your current filters."}
              </p>
              {allEvents.length === 0 && (
                <button
                  onClick={handleManualScan}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                >
                  Run Security Scan
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEvents.map((event) => (
                <div 
                  key={event.id}
                  className={cn(
                    "p-4 border rounded-lg transition-colors hover:bg-muted/50",
                    event.status === 'active' && event.severity === 'critical' 
                      ? "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20"
                      : event.status === 'active' && event.severity === 'high'
                      ? "border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950/20"
                      : "border-border"
                  )}
                  data-testid={`security-event-${event.id}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3 flex-1">
                      <div className="flex items-center space-x-2 mt-1">
                        <span className="text-lg">{getEventTypeIcon(event.eventType)}</span>
                        {getSeverityIcon(event.severity)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-3 mb-2">
                          <h4 className="font-semibold text-foreground">
                            {event.eventType.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </h4>
                          <span className={cn(
                            "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium",
                            getSeverityColor(event.severity)
                          )}>
                            {event.severity.toUpperCase()}
                          </span>
                          <span className={cn(
                            "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium",
                            event.status === 'active' ? "bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300" :
                            event.status === 'investigating' ? "bg-yellow-100 dark:bg-yellow-900 text-yellow-700 dark:text-yellow-300" :
                            "bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300"
                          )}>
                            {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                          </span>
                        </div>
                        
                        <p className="text-sm text-foreground mb-2">
                          {event.description}
                        </p>
                        
                        <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                          <div className="flex items-center">
                            <span className="font-medium mr-1">Source:</span>
                            <span className="font-mono">{event.sourceIp}</span>
                            {event.sourceDevice && (
                              <span className="ml-1">({event.sourceDevice})</span>
                            )}
                          </div>
                          {event.targetIp && (
                            <div className="flex items-center">
                              <span className="font-medium mr-1">Target:</span>
                              <span className="font-mono">{event.targetIp}</span>
                            </div>
                          )}
                          <div className="flex items-center">
                            <Clock className="w-3 h-3 mr-1" />
                            {formatRelativeTime(event.timestamp)}
                          </div>
                        </div>
                        
                        {event.actionTaken && (
                          <div className="mt-2 p-2 bg-muted/50 rounded-md">
                            <p className="text-xs text-foreground">
                              <span className="font-medium">Action Taken:</span> {event.actionTaken}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 ml-4">
                      {event.blocked && (
                        <div className="flex items-center px-2 py-1 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 rounded-md text-xs">
                          <Ban className="w-3 h-3 mr-1" />
                          Blocked
                        </div>
                      )}
                      <button className="p-1 rounded-md hover:bg-muted transition-colors">
                        <Eye className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}