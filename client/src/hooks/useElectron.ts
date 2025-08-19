import { useEffect, useState } from 'react';

interface ElectronAPI {
  showNotification: (title: string, body: string, severity?: 'info' | 'warning' | 'critical') => Promise<boolean>;
  updateSecurityStatus: (status: 'ok' | 'warning' | 'critical') => Promise<boolean>;
  getAppInfo: () => Promise<{
    version: string;
    name: string;
    platform: string;
    isPackaged: boolean;
  }>;
  minimizeToTray: () => Promise<boolean>;
  platform: string;
  versions: {
    node: string;
    chrome: string;
    electron: string;
  };
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export function useElectron() {
  const [isElectron, setIsElectron] = useState(false);
  const [appInfo, setAppInfo] = useState<any>(null);

  useEffect(() => {
    const checkElectron = async () => {
      if (window.electronAPI) {
        setIsElectron(true);
        try {
          const info = await window.electronAPI.getAppInfo();
          setAppInfo(info);
        } catch (error) {
          console.error('Failed to get app info:', error);
        }
      }
    };

    checkElectron();
  }, []);

  const showNotification = async (title: string, body: string, severity: 'info' | 'warning' | 'critical' = 'info') => {
    if (window.electronAPI) {
      try {
        return await window.electronAPI.showNotification(title, body, severity);
      } catch (error) {
        console.error('Failed to show notification:', error);
        return false;
      }
    }
    return false;
  };

  const updateSecurityStatus = async (status: 'ok' | 'warning' | 'critical') => {
    if (window.electronAPI) {
      try {
        return await window.electronAPI.updateSecurityStatus(status);
      } catch (error) {
        console.error('Failed to update security status:', error);
        return false;
      }
    }
    return false;
  };

  const minimizeToTray = async () => {
    if (window.electronAPI) {
      try {
        return await window.electronAPI.minimizeToTray();
      } catch (error) {
        console.error('Failed to minimize to tray:', error);
        return false;
      }
    }
    return false;
  };

  return {
    isElectron,
    appInfo,
    showNotification,
    updateSecurityStatus,
    minimizeToTray,
    platform: window.electronAPI?.platform || 'web'
  };
}
