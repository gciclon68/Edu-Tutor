import React from 'react';
import { AppMode } from '../types';

interface SidebarProps {
  currentMode: AppMode;
  setMode: (mode: AppMode) => void;
  contextCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentMode, setMode, contextCount }) => {
  return (
    <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-screen sticky top-0 z-50">
      <div className="p-6 border-b border-slate-800">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-science-500 to-neon-purple bg-clip-text text-transparent">
          PhysII.AI
        </h1>
        <p className="text-xs text-slate-500 mt-1">Advanced Physics Tutor</p>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        <SidebarItem 
          active={currentMode === AppMode.TUTORIAL} 
          onClick={() => setMode(AppMode.TUTORIAL)}
          icon="📖"
          label="Tutorials"
        />
        <SidebarItem 
          active={currentMode === AppMode.CONTEXT} 
          onClick={() => setMode(AppMode.CONTEXT)}
          icon="📚"
          label="Materials"
          badge={contextCount > 0 ? contextCount.toString() : undefined}
        />
        <SidebarItem 
          active={currentMode === AppMode.QUIZ} 
          onClick={() => setMode(AppMode.QUIZ)}
          icon="🎓"
          label="Interactive Quiz"
        />
        <SidebarItem 
          active={currentMode === AppMode.SIMULATION} 
          onClick={() => setMode(AppMode.SIMULATION)}
          icon="⚡"
          label="Simulations"
        />
        <SidebarItem 
          active={currentMode === AppMode.PROGRESS} 
          onClick={() => setMode(AppMode.PROGRESS)}
          icon="📈"
          label="Progress Report"
        />
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="bg-slate-800/50 p-3 rounded text-xs text-slate-400">
          Powered by Gemini 2.5 Pro
        </div>
      </div>
    </div>
  );
};

const SidebarItem = ({ active, onClick, icon, label, badge }: any) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center justify-between p-3 rounded-lg transition-all ${
      active 
        ? 'bg-science-900/40 text-science-100 border border-science-700/50' 
        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
    }`}
  >
    <div className="flex items-center gap-3">
      <span>{icon}</span>
      <span className="font-medium">{label}</span>
    </div>
    {badge && (
      <span className="bg-science-600 text-white text-[10px] px-2 py-0.5 rounded-full">
        {badge}
      </span>
    )}
  </button>
);