import React, { useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Briefcase, FileText, LayoutDashboard, Settings, LogOut, Terminal, Bell, Shield } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const [unreadAlerts, setUnreadAlerts] = useState(2);

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/resume', label: 'Resume Parser', icon: FileText },
    { path: '/jobs', label: 'Job Search', icon: Briefcase },
    { path: '/applications', label: 'Applications', icon: Terminal },
    { path: '/settings', label: 'Settings', icon: Settings },
  ];

  const activeClass = "flex items-center gap-2 px-4 py-2 border-2 border-[#141414] bg-[#141414] text-[#E4E3E0] font-mono font-bold text-xs uppercase tracking-tight transition-all";
  const inactiveClass = "flex items-center gap-2 px-4 py-2 border-2 border-transparent text-[#141414] hover:bg-[#141414] hover:text-[#E4E3E0] font-mono font-semibold text-xs uppercase tracking-tight transition-all";

  return (
    <nav className="border-b-4 border-[#141414] bg-[#E4E3E0] sticky top-0 z-40 px-6 py-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Logo and Brand */}
        <Link to="/dashboard" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center border-2 border-[#141414] bg-[#141414] text-[#E4E3E0] font-bold">
            <Shield className="h-5 w-5 text-[#E4E3E0] stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-lg font-bold uppercase tracking-tighter italic font-serif flex items-center gap-2 text-[#141414] leading-tight">
              AI_JOB_AGENT // SYSTEM_CORE
              <span className="text-[9px] bg-[#141414] text-[#E4E3E0] font-mono font-bold px-1.5 py-0.5 uppercase tracking-wider not-italic">Local</span>
            </h1>
            <span className="text-[10px] text-[#141414]/60 font-mono tracking-widest block leading-none">LOCAL_INSTANCE_USER: siva_dev_admin</span>
          </div>
        </Link>

        {/* Navigation Items */}
        <div className="flex flex-wrap items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link key={item.path} to={item.path} className={isActive ? activeClass : inactiveClass}>
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Profile and System Status Info */}
        <div className="flex items-center gap-4">
          
          {/* Email notifications notifier */}
          <div className="relative cursor-pointer hover:bg-[#141414]/10 p-2 border-2 border-[#141414] bg-transparent text-[#141414] transition-colors" onClick={() => setUnreadAlerts(0)}>
            <Bell className="h-4 w-4" />
            {unreadAlerts > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-none bg-red-700 text-[10px] font-bold text-white leading-none border border-white">
                {unreadAlerts}
              </span>
            )}
          </div>

          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold uppercase tracking-tight text-[#141414]">SIVA_DEV_ADMIN</p>
            <p className="text-[9px] text-blue-800 font-bold font-mono uppercase">SPRING_BOOT: ACTIVE</p>
          </div>

          {/* Logout Action */}
          <button 
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-2 border-2 border-[#141414] hover:bg-red-700 hover:text-white text-[#141414] font-mono font-bold text-xs bg-transparent transition-all"
            title="Log Out Session"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
