import { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  color: 'blue' | 'green' | 'red' | 'yellow' | 'purple';
  className?: string;
}

export function MetricCard({ 
  title, 
  value, 
  subtitle, 
  icon, 
  trend, 
  color, 
  className 
}: MetricCardProps) {
  const colorVariants = {
    blue: {
      gradient: 'from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50',
      border: 'border-blue-200 dark:border-blue-800',
      text: 'text-blue-600 dark:text-blue-400',
      valueText: 'text-blue-900 dark:text-blue-100',
      subtitleText: 'text-blue-500',
      iconBg: 'bg-blue-500/10',
      iconColor: 'text-blue-600',
      shadow: 'hover:shadow-blue-500/10'
    },
    green: {
      gradient: 'from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50',
      border: 'border-green-200 dark:border-green-800',
      text: 'text-green-600 dark:text-green-400',
      valueText: 'text-green-900 dark:text-green-100',
      subtitleText: 'text-green-500',
      iconBg: 'bg-green-500/10',
      iconColor: 'text-green-600',
      shadow: 'hover:shadow-green-500/10'
    },
    red: {
      gradient: 'from-red-50 to-red-100 dark:from-red-950/50 dark:to-red-900/50',
      border: 'border-red-200 dark:border-red-800',
      text: 'text-red-600 dark:text-red-400',
      valueText: 'text-red-900 dark:text-red-100',
      subtitleText: 'text-red-500',
      iconBg: 'bg-red-500/10',
      iconColor: 'text-red-600',
      shadow: 'hover:shadow-red-500/10'
    },
    yellow: {
      gradient: 'from-yellow-50 to-yellow-100 dark:from-yellow-950/50 dark:to-yellow-900/50',
      border: 'border-yellow-200 dark:border-yellow-800',
      text: 'text-yellow-600 dark:text-yellow-400',
      valueText: 'text-yellow-900 dark:text-yellow-100',
      subtitleText: 'text-yellow-500',
      iconBg: 'bg-yellow-500/10',
      iconColor: 'text-yellow-600',
      shadow: 'hover:shadow-yellow-500/10'
    },
    purple: {
      gradient: 'from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50',
      border: 'border-purple-200 dark:border-purple-800',
      text: 'text-purple-600 dark:text-purple-400',
      valueText: 'text-purple-900 dark:text-purple-100',
      subtitleText: 'text-purple-500',
      iconBg: 'bg-purple-500/10',
      iconColor: 'text-purple-600',
      shadow: 'hover:shadow-purple-500/10'
    }
  };

  const variant = colorVariants[color];

  return (
    <div className={cn(
      "group relative overflow-hidden bg-gradient-to-br border rounded-xl p-6 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 animate-slide-up",
      variant.gradient,
      variant.border,
      variant.shadow,
      className
    )}>
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className={cn("text-sm font-medium", variant.text)}>
            {title}
          </p>
          <p className={cn("text-3xl font-bold mt-2", variant.valueText)}>
            {value}
          </p>
          {subtitle && (
            <p className={cn("text-xs mt-1", variant.subtitleText)}>
              {subtitle}
            </p>
          )}
          {trend && (
            <div className={cn(
              "flex items-center mt-2 text-xs",
              trend.isPositive ? "text-green-600" : "text-red-600"
            )}>
              <span className="mr-1">
                {trend.isPositive ? '↗' : '↘'}
              </span>
              {Math.abs(trend.value)}%
            </div>
          )}
        </div>
        <div className={cn("p-3 rounded-lg", variant.iconBg)}>
          <div className={cn("w-8 h-8", variant.iconColor)}>
            {icon}
          </div>
        </div>
      </div>
      <div className={cn(
        "absolute top-0 right-0 w-20 h-20 rounded-full -translate-y-10 translate-x-10 opacity-10",
        variant.gradient
      )}></div>
    </div>
  );
}
