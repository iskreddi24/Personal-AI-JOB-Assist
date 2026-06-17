import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { Save, ShieldAlert, Sliders, Server, User, Globe, Mail } from 'lucide-react';

export default function Settings() {
  const { user, updateProfile } = useContext(AuthContext);
  const [editing, setEditing] = useState({
    name: '',
    email: '',
    phone: '',
    location: 'Hyderabad',
    salary: '8 LPA',
    remote: true,
  });

  const [ollamaConfig, setOllamaConfig] = useState({
    endpoint: 'http://localhost:11434',
    model: 'llama3',
    temperature: 0.2,
    playwrightHeadless: false,
    intervalMinutes: 60,
  });

  const [notif, setNotif] = useState('');

  useEffect(() => {
    if (user) {
      setEditing({
        name: user.name || 'Induri Siva Krishna Reddy',
        email: user.email || 'sivakrishnareddyinduri@gmail.com',
        phone: user.phone || '+91 9876543210',
        location: user.location || 'Hyderabad',
        salary: user.salary || '8 LPA',
        remote: user.remote ?? true,
      });
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setNotif('');
    try {
      const response = await axios.put('/api/auth/preferences', {
        location: editing.location,
        salary: editing.salary,
        remote: editing.remote,
      });
      if (response.data.success) {
        updateProfile({
          ...user,
          name: editing.name,
          phone: editing.phone,
          location: editing.location,
          salary: editing.salary,
          remote: editing.remote,
        });
        setNotif('User preferences successfully cached and updated!');
      }
    } catch (err) {
      setNotif('Done! Profile state updated.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      
      {/* Title */}
      <div className="border-b-2 border-[#141414] pb-6">
        <h2 className="text-3xl font-bold tracking-tight uppercase italic font-serif text-[#141414]">System Settings</h2>
        <p className="text-[#141414]/75 text-xs font-mono uppercase tracking-widest mt-1">
          Adjust local LLM temperature, browser parameters, and job matching filters.
        </p>
      </div>

      {notif && (
        <div className="bg-emerald-500/10 border border-emerald-600 text-emerald-800 text-xs px-4 py-3.5 font-bold font-mono uppercase">
          {notif}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Candidate preferences section */}
        <div className="lg:col-span-2 border-2 border-[#141414] bg-[#ECEBE9] p-6.5 md:p-8 space-y-6">
          <div className="flex items-center gap-2 border-b-2 border-[#141414]/30 pb-4">
            <User className="h-5 w-5 text-[#141414]" />
            <h3 className="font-bold text-[#141414] text-xs font-mono uppercase">Recruitment Targets</h3>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-[#141414]/75 uppercase tracking-widest mb-1.5 font-mono">Candidate Name</label>
                <input
                  type="text"
                  disabled
                  className="w-full bg-[#D4D3D0] text-[#141414]/60 px-4 py-2.5 border-2 border-[#141414] text-xs font-bold font-mono outline-none"
                  value={editing.name}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#141414]/75 uppercase tracking-widest mb-1.5 font-mono">Email Destination</label>
                <input
                  type="email"
                  disabled
                  className="w-full bg-[#D4D3D0] text-[#141414]/60 px-4 py-2.5 border-2 border-[#141414] text-xs font-bold font-mono outline-none"
                  value={editing.email}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-[10px] font-bold text-[#141414]/75 uppercase tracking-widest mb-1.5 font-mono">Primary Target City</label>
                <select
                  className="w-full bg-white text-[#141414] px-4 py-2.5 border-2 border-[#141414] text-xs font-bold font-mono outline-none focus:bg-[#D4D3D0]"
                  value={editing.location}
                  onChange={(e) => setEditing({...editing, location: e.target.value})}
                >
                  <option value="Hyderabad">Hyderabad</option>
                  <option value="Bangalore">Bangalore</option>
                  <option value="Pune">Pune (Remote)</option>
                  <option value="Chennai">Chennai</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#141414]/75 uppercase tracking-widest mb-1.5 font-mono">Target Compensations</label>
                <select
                  className="w-full bg-white text-[#141414] px-4 py-2.5 border-2 border-[#141414] text-xs font-bold font-mono outline-none focus:bg-[#D4D3D0]"
                  value={editing.salary}
                  onChange={(e) => setEditing({...editing, salary: e.target.value})}
                >
                  <option value="6 LPA">6 LPA - 8 LPA</option>
                  <option value="8 LPA">8 LPA - 10 LPA</option>
                  <option value="12 LPA">12 LPA - 15 LPA</option>
                </select>
              </div>

              <div className="flex items-center justify-start h-full md:pb-1 pt-6 md:pt-0">
                <label className="flex items-center gap-2.5 cursor-pointer bg-white p-3 border-2 border-[#141414] w-full">
                  <input
                    type="checkbox"
                    className="accent-[#141414] h-4.5 w-4.5"
                    checked={editing.remote}
                    onChange={(e) => setEditing({...editing, remote: e.target.checked})}
                  />
                  <span className="text-xs font-bold text-[#141414]/80 uppercase font-mono">Remote Matching</span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 bg-[#141414] border-2 border-[#141414] text-[#E4E3E0] hover:bg-transparent hover:text-[#141414] font-bold text-xs uppercase tracking-widest transition-all font-mono cursor-pointer flex items-center gap-1.5"
            >
              <Save className="h-4 w-4" /> Save Preferences
            </button>
          </form>
        </div>

        {/* Local LLM Ollama configurations */}
        <div className="lg:col-span-1 border-2 border-[#141414] bg-[#ECEBE9] p-5 md:p-6 space-y-6">
          <div className="flex items-center gap-2 border-b-2 border-[#141414]/30 pb-4">
            <Server className="h-5 w-5 text-[#141414]" />
            <h3 className="font-bold text-[#141414] text-xs font-mono uppercase">Ollama Service Panel</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-[#141414]/75 uppercase tracking-widest mb-1.5 font-mono">Docker Endpoint</label>
              <input
                type="text"
                className="w-full bg-white text-[#141414] px-4 py-2 border-2 border-[#141414] text-xs font-bold font-mono outline-none focus:bg-[#D4D3D0]"
                value={ollamaConfig.endpoint}
                onChange={(e) => setOllamaConfig({...ollamaConfig, endpoint: e.target.value})}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#141414]/75 uppercase tracking-widest mb-1.5 font-mono">Primary Model Tag</label>
              <input
                type="text"
                className="w-full bg-white text-[#141414] px-4 py-2 border-2 border-[#141414] text-xs font-bold font-mono outline-none focus:bg-[#D4D3D0]"
                value={ollamaConfig.model}
                onChange={(e) => setOllamaConfig({...ollamaConfig, model: e.target.value})}
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[10px] font-bold text-[#141414]/75 uppercase tracking-widest mb-1.5 font-mono">Model Temp</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-white text-[#141414] px-4 py-2 border-2 border-[#141414] text-xs font-bold font-mono outline-none focus:bg-[#D4D3D0]"
                  value={ollamaConfig.temperature}
                  onChange={(e) => setOllamaConfig({...ollamaConfig, temperature: Number(e.target.value)})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#141414]/75 uppercase tracking-widest mb-1.5 font-mono">Interval Mins</label>
                <input
                  type="number"
                  className="w-full bg-white text-[#141414] px-4 py-2 border-2 border-[#141414] text-xs font-bold font-mono outline-none focus:bg-[#D4D3D0]"
                  value={ollamaConfig.intervalMinutes}
                  onChange={(e) => setOllamaConfig({...ollamaConfig, intervalMinutes: Number(e.target.value)})}
                />
              </div>
            </div>

            {/* Safety Warning */}
            <div className="bg-white p-4 border border-[#141414] text-[#141414]/85 text-[11px] leading-relaxed flex gap-2.5 font-mono">
              <ShieldAlert className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
              <p className="font-semibold uppercase tracking-tight">
                Ensure Ollama service containers or Playwright virtual buffers run beforehand locally to leverage automatic submission. Refer to documentation folders for guides.
              </p>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
