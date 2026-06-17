import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import axios from 'axios';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [activeToast, setActiveToast] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  // Sync notifications from DB
  const fetchNotifications = async () => {
    try {
      const res = await axios.get('/api/notifications');
      setNotifications(res.data);
    } catch (err) {
      console.error('Failed syncing notification inventory:', err);
    }
  };

  // Manage Websocket Link
  const connectWebSocket = () => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.CONNECTING || wsRef.current.readyState === WebSocket.OPEN)) {
      return;
    }

    setConnectionStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    
    console.log(`[NotificationCenter Engine] Linking to raw WS stream: ${wsUrl}`);
    const socket = new WebSocket(wsUrl);
    wsRef.current = socket;

    socket.onopen = () => {
      setConnectionStatus('connected');
      console.log('[NotificationCenter Engine] WebSocket pipeline ESTABLISHED.');
      // Keep-alive heartbeat sync on successful handshake
      fetchNotifications();
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        console.log('[NotificationCenter Engine] Received stream message:', payload);
        
        if (payload.event === 'notification') {
          const newNotif = payload.data;
          
          // Append and display live toast immediately on the screen
          setNotifications((prev) => {
            // Guard against duplicate ids (idempotent design)
            if (prev.some((n) => n.id === newNotif.id)) return prev;
            return [newNotif, ...prev];
          });

          // Trigger dynamic visual banner
          setActiveToast(newNotif);
          
          // Audio alert chime using standard modern audio APIs (web synthesized speech or gentle retro sound)
          try {
            const context = new (window.AudioContext || window.webkitAudioContext)();
            const osc = context.createOscillator();
            const gain = context.createGain();
            osc.connect(gain);
            gain.connect(context.destination);
            
            osc.frequency.setValueAtTime(587.33, context.currentTime); // D5 chord note
            gain.gain.setValueAtTime(0.08, context.currentTime);
            osc.start();
            osc.stop(context.currentTime + 0.15);
          } catch (_) {
            // Silent catch if audio policies suppress Context playout
          }
        }
      } catch (err) {
        console.error('[NotificationCenter Engine] Stream parse failure:', err);
      }
    };

    socket.onclose = () => {
      setConnectionStatus('disconnected');
      console.warn('[NotificationCenter Engine] WebSocket pipeline TERMINATED. Re-establishing link...');
      
      // Auto-reconnect flow
      reconnectTimeoutRef.current = setTimeout(() => {
        connectWebSocket();
      }, 5000); // 5s debounce check
    };

    socket.onerror = (err) => {
      console.error('[NotificationCenter Engine] Connection encountered error:', err);
      socket.close();
    };
  };

  useEffect(() => {
    fetchNotifications();
    connectWebSocket();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  // APIs for Client consumption
  const markAsRead = async (id) => {
    try {
      const res = await axios.post(`/api/notifications/${id}/read`);
      setNotifications(res.data.notifications);
    } catch (err) {
      console.error('Failed reading alert:', err);
      // Client-side optimistic update fallback
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    }
  };

  const markAllAsRead = async () => {
    try {
      const res = await axios.post('/api/notifications/read-all');
      setNotifications(res.data.notifications);
    } catch (err) {
      console.error('Failed marking all read:', err);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  const clearAllNotifications = async () => {
    try {
      const res = await axios.post('/api/notifications/clear');
      setNotifications(res.data.notifications);
    } catch (err) {
      console.error('Failed sweeping notification inventory:', err);
      setNotifications((prev) => prev.filter((n) => !n.read));
    }
  };

  const triggerTestEvent = async (type, title, message) => {
    try {
      await axios.post('/api/notifications/test-trigger', { type, title, message });
    } catch (err) {
      console.error('Could not submit demo trigger request:', err);
    }
  };

  const dismissToast = () => {
    setActiveToast(null);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        connectionStatus,
        activeToast,
        dismissToast,
        markAsRead,
        markAllAsRead,
        clearAllNotifications,
        triggerTestEvent,
      }}
    >
      {children}
      
      {/* Absolute floating active toast alert */}
      {activeToast && (
        <div 
          id="live-toast-alert"
          className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-[#141414] text-[#E4E3E0] border-4 border-[#141414] shadow-[4px_4px_0px_0px_#8F1414] p-4 flex flex-col gap-2 font-mono uppercase text-xs"
        >
          <div className="flex items-center justify-between border-b border-[#E4E3E0]/30 pb-2">
            <span className="font-bold flex items-center gap-1.5 text-rose-500">
              <span className="animate-ping inline-block h-2 w-2 rounded-full bg-red-600"></span>
              REALTIME_ALERT_STREAM
            </span>
            <button 
              onClick={dismissToast} 
              className="text-[#E4E3E0]/60 hover:text-white font-bold cursor-pointer"
            >
              [X]
            </button>
          </div>
          <div>
            <p className="font-serif italic font-bold text-sm tracking-tight normal-case text-white">
              {activeToast.title}
            </p>
            <p className="text-[10px] text-[#E4E3E0]/80 mt-1 normal-case font-sans tracking-normal leading-relaxed">
              {activeToast.message}
            </p>
          </div>
          <div className="flex justify-end pt-1">
            <button 
              onClick={() => {
                markAsRead(activeToast.id);
                dismissToast();
              }}
              className="bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-2.5 py-1 text-[9px] cursor-pointer"
            >
              ACKNOWLEDGE_READ
            </button>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be evaluated inside a NotificationProvider');
  }
  return context;
}
