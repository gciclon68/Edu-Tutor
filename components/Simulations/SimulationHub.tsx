import React, { useState } from 'react';
import { SimulationType } from '../../types';
import { TransientSim } from './TransientSim';
import { PhasorSim } from './PhasorSim';

export const SimulationHub: React.FC = () => {
  const [activeSim, setActiveSim] = useState<SimulationType>(SimulationType.TRANSIENT);

  return (
    <div className="h-full flex flex-col animate-fade-in bg-slate-950">
      <div className="flex items-center justify-between px-6 py-3 border-b border-slate-800 bg-slate-900/50">
        <h2 className="text-white font-bold text-lg hidden md:block">Physics Lab</h2>
        <div className="flex gap-2">
            <SimTab 
            active={activeSim === SimulationType.TRANSIENT} 
            onClick={() => setActiveSim(SimulationType.TRANSIENT)}
            label="⚡ AI Circuit Solver"
            />
            <SimTab 
            active={activeSim === SimulationType.PHASOR} 
            onClick={() => setActiveSim(SimulationType.PHASOR)}
            label="🌊 AC Phasor Lab"
            />
        </div>
      </div>

      <div className="flex-1 overflow-hidden relative">
        {activeSim === SimulationType.TRANSIENT && <TransientSim />}
        {activeSim === SimulationType.PHASOR && <PhasorSim />}
      </div>
    </div>
  );
};

const SimTab = ({ active, onClick, label }: any) => (
  <button
    onClick={onClick}
    className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
      active 
        ? 'bg-science-600 text-white shadow-lg shadow-science-900/50 ring-1 ring-science-400' 
        : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
    }`}
  >
    {label}
  </button>
);
