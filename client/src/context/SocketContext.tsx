import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { SecurityEvent, NetworkTraffic } from '../../../shared/schema';

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
  networkStatus: any;
  recentEvents: SecurityEvent[];
  currentTraffic: NetworkTraffic | null;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [networkStatus, setNetworkStatus] = useState<any>(null);
  const [recentEvents, setRecentEvents] = useState<SecurityEvent[]>([]);
  const [currentTraffic, setCurrentTraffic] = useState<NetworkTraffic | null>(null);

  useEffect(() => {
    const newSocket = io({
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      console.log('Connected to server');
      setConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('Disconnected from server');
      setConnected(false);
    });

    newSocket.on('live-update', (data) => {
      setNetworkStatus(data.networkStatus);
      setRecentEvents(data.recentEvents || []);
      setCurrentTraffic(data.currentTraffic);
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  return (
    <SocketContext.Provider 
      value={{ 
        socket, 
        connected, 
        networkStatus, 
        recentEvents, 
        currentTraffic 
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}