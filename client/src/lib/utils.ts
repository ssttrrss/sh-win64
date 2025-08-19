import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function formatMbps(mbps: number) {
  if (mbps < 1) {
    return `${(mbps * 1000).toFixed(0)} Kbps`;
  }
  return `${mbps.toFixed(1)} Mbps`;
}

export function formatUptime(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function getDeviceIcon(deviceType: string) {
  const icons = {
    router: '🌐',
    computer: '💻',
    mobile: '📱',
    smart_device: '🏠',
    unknown: '❓'
  };
  return icons[deviceType as keyof typeof icons] || '❓';
}

export function getSeverityColor(severity: string) {
  const colors = {
    low: 'text-blue-600 bg-blue-50 dark:bg-blue-950 dark:text-blue-200',
    medium: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-950 dark:text-yellow-200',
    high: 'text-red-600 bg-red-50 dark:bg-red-950 dark:text-red-200',
    critical: 'text-red-800 bg-red-100 dark:bg-red-900 dark:text-red-200'
  };
  return colors[severity as keyof typeof colors] || colors.low;
}

export function getStatusColor(status: string) {
  const colors = {
    online: 'text-green-600 bg-green-50 dark:bg-green-950 dark:text-green-200',
    offline: 'text-gray-600 bg-gray-50 dark:bg-gray-950 dark:text-gray-200',
    blocked: 'text-red-600 bg-red-50 dark:bg-red-950 dark:text-red-200',
    suspicious: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-950 dark:text-yellow-200'
  };
  return colors[status as keyof typeof colors] || colors.offline;
}

export function formatDate(date: Date | string) {
  const d = new Date(date);
  return d.toLocaleString();
}

export function formatRelativeTime(date: Date | string) {
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return `${seconds}s ago`;
}