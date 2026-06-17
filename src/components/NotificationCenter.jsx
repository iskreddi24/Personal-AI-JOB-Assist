import React, { useState, useRef, useEffect } from 'react';
import { useNotifications } from '../context/NotificationContext';
import { 
  Bell, 
  Sparkles, 
  RefreshCw, 
  Mail, 
  AlertCircle, 
  Check, 
  CheckCheck, 
  Trash2, 
  Wifi, 
  WifiOff, 
  Layers, 
  Terminal, 
  PlusSquare,
  ExternalLink 
} from 'lucide-react';

export default function NotificationCenter() {
  const { 
    notifications, 
    unreadCount, 
    connectionStatus, 
    markAsRead, 
    markAllAsRead, 
    clearAllNotifications, 
    triggerTestEvent 
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Simulation form states
  const [simType, setSimType] = useState('match');
  const [simTitle, setSimTitle] = useState('New 95% Match: Senior Backend');
  const [simDesc, setSimDesc] = useState('EPAM is seeking Java full stack experts with Spring Boot microservices experience.');

  // Pre-fill fields on type selection
  useEffect(() => {
    if (simType === 'match') {
      setSimTitle('New 94% Direct Match Found');
      setSimDesc('Accenture India is hiring a Java + React microservices consultant matching your tech stack.');
    } else if (simType === 'status') {
      setSimTitle('Application status update: EPAM');
      setSimDesc('Status moved from Applied to [Tech Screening Scheduled] for Wednesday.');
    } else if (simType === 'reply') {
      setSimTitle('Inbound recruiter email intercepted');
      setSimDesc('From hr@epam.com: "Hi Siva, we reviewed your ATS summary and would like to sync."');
    } else {
      setSimTitle('Active job crawler heartbeat');
      setSimDesc('All portal feeds monitored. Deduplicated 14 duplicate LinkedIn cards in background.');
    }
  }, [simType]);

  // Click outside listener to dismiss dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSimulatePulse = async (e) => {
    e.preventDefault();
    await triggerTestEvent(simType, simTitle, simDesc);
  };

  // Helper mapping category elements
  const getIcon = (type) => {
    switch (type) {
      case 'match':
        return <Sparkles className="h-4 w-4 text-emerald-700" />;
      case 'status':
        return <RefreshCw className="h-4 w-4 text-blue-700" />;
      case 'reply':
        return <Mail className="h-4 w-4 text-purple-700" />;
      default:
        return <AlertCircle className="h-4 w-4 text-rose-700" />;
    }
  };

  const getStyleClass = (type) => {
    switch (type) {
      case 'match':
        return 'bg-emerald-500/10 border-emerald-600/30 text-emerald-800';
      case 'status':
        return 'bg-blue-500/10 border-blue-600/30 text-blue-800';
      case 'reply':
        return 'bg-purple-500/10 border-purple-600/30 text-purple-800';
      default:
        return 'bg-amber-500/10 border-amber-600/30 text-amber-800';
    }
  };

  return (
    <div className="relative inline-block" ref={containerRef} id="notification-center-container">
      {/* Bell Trigger with Live unread indicator badge */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="relative cursor-pointer hover:bg-[#141414]/10 p-2 border-2 border-[#141414] bg-[#ECEBE9] text-[#141414] transition-all flex items-center justify-center"
        title="Agent Event Stream Feed"
      >
        <Bell className={`h-4.5 w-4.5 ${unreadCount > 0 ? 'animate-[bounce_1.5s_infinite]' : ''}`} />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-none bg-red-700 text-[10px] font-mono font-bold text-white leading-none border-2 border-[#141414] shadow-[1px_1px_0px_#141414]">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Main Brutalist Dropdown Deck */}
      {isOpen && (
        <div 
          id="notification-hub-dropdown"
          className="absolute right-0 mt-3.5 w-96 bg-[#ECEBE9] border-4 border-[#141414] shadow-[6px_6px_0px_0px_#141414] z-50 overflow-hidden font-mono text-xs flex flex-col max-h-[85vh]"
        >
          {/* Header & WebSocket connection state indicators */}
          <div className="bg-[#141414] text-[#E4E3E0] p-4 flex items-center justify-between border-b-2 border-[#141414]">
            <div className="space-y-1">
              <h4 className="font-serif italic font-bold tracking-tight text-sm uppercase text-white flex items-center gap-1.5">
                <Layers className="h-4.5 w-4.5 text-blue-500" /> EVENT_STREAM_HUB
              </h4>
              <div className="flex items-center gap-1.5">
                {connectionStatus === 'connected' ? (
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400">
                    <Wifi className="h-3 w-3 animate-pulse" /> WEBSOCKET: LIVE
                  </span>
                ) : connectionStatus === 'connecting' ? (
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-400">
                    <Wifi className="h-3 w-3 animate-spin" /> ESTABLISHING LINK...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-red-500">
                    <WifiOff className="h-3 w-3" /> PIPELINE_DISCONNECTED
                  </span>
                )}
              </div>
            </div>
            
            {unreadCount > 0 && (
              <span className="bg-red-700 text-white font-bold text-[9px] px-2 py-0.5 border border-white">
                {unreadCount} NEW
              </span>
            )}
          </div>

          {/* Quick Hub Controls */}
          <div className="border-b-2 border-[#141414] bg-white p-2.5 flex items-center justify-between gap-2">
            <button 
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold bg-[#ECEBE9] text-[#141414] border-2 border-[#141414] hover:bg-[#141414] hover:text-[#E4E3E0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <CheckCheck className="h-3.5 w-3.5" /> MARK_ALL_READ
            </button>
            <button 
              onClick={clearAllNotifications}
              disabled={notifications.length === 0}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold bg-[#ECEBE9] text-[#141414] border-2 border-[#141414] hover:bg-red-700 hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <Trash2 className="h-3.5 w-3.5" /> SWEEP_READ
            </button>
          </div>

          {/* Scrollable Feed List */}
          <div className="overflow-y-auto max-h-76 divide-y-2 divide-[#141414]/20 bg-[#ECEBE9]">
            {notifications.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Terminal className="h-8 w-8 text-[#141414]/30 mx-auto" />
                <p className="text-[#141414]/40 font-bold uppercase text-[10px] tracking-widest">
                  NO_ALERTS_LOGGED_YET
                </p>
                <p className="text-[9px] text-[#141414]/60 max-w-[200px] mx-auto normal-case tracking-normal">
                  Real-time crawlers are monitoring career pages. Connect with test form below to inspect active signals.
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div 
                  key={notif.id} 
                  className={`p-3.5 transition-all text-xs flex gap-3 relative ${notif.read ? 'bg-transparent text-[#141414]/60' : 'bg-white text-[#141414] font-semibold border-l-4 border-l-red-600'}`}
                >
                  {/* Category icon */}
                  <div className={`h-7 w-7 border border-[#141414] flex items-center justify-center shrink-0 self-start ${getStyleClass(notif.type)}`}>
                    {getIcon(notif.type)}
                  </div>

                  <div className="space-y-1 w-full">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold tracking-tight text-[11px] uppercase truncate max-w-[180px]">
                        {notif.title}
                      </span>
                      <span className="text-[8px] text-[#141414]/50 shrink-0 uppercase">
                        {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#141414]/75 leading-normal normal-case break-words pr-3">
                      {notif.message}
                    </p>
                    
                    {/* Action buttons */}
                    <div className="flex items-center gap-2 pt-1">
                      {!notif.read && (
                        <button 
                          onClick={() => markAsRead(notif.id)}
                          className="text-[9px] font-bold uppercase hover:underline text-emerald-800 cursor-pointer flex items-center gap-0.5"
                        >
                          <Check className="h-2.5 w-2.5" /> ACKNOWLEDGE
                        </button>
                      )}
                      
                      {notif.link && (
                        <span className="text-[8px] text-[#141414]/40 flex items-center gap-0.5 uppercase">
                          FEED: {notif.link}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Simulate Feed Generator Box */}
          <div className="border-t-4 border-[#141414] bg-[#D4D3D0] p-4 space-y-3">
            <div className="flex items-center gap-1.5 border-b border-[#141414]/20 pb-1.5">
              <PlusSquare className="h-4 w-4 text-[#141414]" />
              <h5 className="font-bold text-[10px] uppercase text-[#141414]">
                TRIGGER_LIVE_DEMO_ALERT
              </h5>
            </div>
            
            <form onSubmit={handleSimulatePulse} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[8px] font-bold uppercase tracking-wider text-[#141414]/70 mb-1">EVENT TYPE</label>
                  <select 
                    className="w-full bg-white text-[#141414] px-1.5 py-1 border-2 border-[#141414] text-[9px] font-bold outline-none uppercase"
                    value={simType}
                    onChange={(e) => setSimType(e.target.value)}
                  >
                    <option value="match">Match Signal</option>
                    <option value="status">Status Step</option>
                    <option value="reply">Recruiter Reply</option>
                    <option value="system">System Crawler</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[8px] font-bold uppercase tracking-wider text-[#141414]/70 mb-1">PREVIEW SUBJECT</label>
                  <input 
                    type="text" 
                    className="w-full bg-white text-[#141414] px-1.5 py-1 border-2 border-[#141414] text-[9px] font-bold outline-none"
                    value={simTitle}
                    onChange={(e) => setSimTitle(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[8px] font-bold uppercase tracking-wider text-[#141414]/70 mb-1">MESSAGE DESCRIPTION</label>
                <textarea 
                  className="w-full bg-white text-[#141414] px-1.5 py-1 border-2 border-[#141414] text-[9px] font-bold outline-none resize-none h-11"
                  value={simDesc}
                  onChange={(e) => setSimDesc(e.target.value)}
                  required
                />
              </div>

              <button 
                type="submit"
                className="w-full bg-[#141414] text-[#E4E3E0] hover:bg-transparent hover:text-[#141414] border-2 border-[#141414] py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                FIRE_TEST_WS_EVENT
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
