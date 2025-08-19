import { cn } from '../../lib/utils';

interface StatusIndicatorProps {
  status: 'online' | 'offline' | 'warning' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  label?: string;
  className?: string;
}

export function StatusIndicator({ 
  status, 
  size = 'md', 
  animated = true, 
  label,
  className 
}: StatusIndicatorProps) {
  const sizes = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4'
  };

  const colors = {
    online: 'bg-green-500',
    offline: 'bg-gray-400',
    warning: 'bg-yellow-500',
    danger: 'bg-red-500'
  };

  const shadowColors = {
    online: 'shadow-green-500/50',
    offline: 'shadow-gray-400/50',
    warning: 'shadow-yellow-500/50',
    danger: 'shadow-red-500/50'
  };

  return (
    <div className={cn("flex items-center space-x-2", className)}>
      <div className="relative">
        <div 
          className={cn(
            "rounded-full",
            sizes[size],
            colors[status],
            animated && "animate-pulse shadow-lg",
            animated && shadowColors[status]
          )}
        />
        {animated && (
          <div 
            className={cn(
              "absolute inset-0 rounded-full opacity-75 animate-ping",
              colors[status]
            )}
          />
        )}
      </div>
      {label && (
        <span className="text-sm text-muted-foreground capitalize">
          {label || status}
        </span>
      )}
    </div>
  );
}
