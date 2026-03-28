import React, { useState, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { ContextManager } from './components/ContextManager';
import { QuizInterface } from './components/Quiz/QuizInterface';
import { SimulationHub } from './components/Simulations/SimulationHub';
import { TutorialSystem } from './components/Tutorial/TutorialSystem';
import { ProgressDashboard } from './components/ProgressDashboard';
import { AppMode, ContextFolder, ProgressRecord } from './types';

// Helper defined OUTSIDE component to prevent re-creation on render
const ContentWrapper: React.FC<{ children: React.ReactNode; active: boolean }> = ({ children, active }) => (
  <div style={{ display: active ? 'block' : 'none', height: '100%' }}>
    {children}
  </div>
);

function App() {
  const [mode, setMode] = useState<AppMode>(AppMode.HOME);
  
  // State for Context Folders
  const [folders, setFolders] = useState<ContextFolder[]>([
    { id: 'default', name: 'General Physics II', files: [] }
  ]);
  const [activeFolderId, setActiveFolderId] = useState<string>('default');
  
  // State for Student Progress
  const [progressData, setProgressData] = useState<ProgressRecord[]>([
    { id: '1', date: new Date().toLocaleDateString(), type: 'TUTORIAL', topic: 'Welcome', feedback: 'Started the Physics II journey.' }
  ]);

  const activeFolder = useMemo(() => 
    folders.find(f => f.id === activeFolderId) || folders[0], 
  [folders, activeFolderId]);

  const addProgress = (record: Omit<ProgressRecord, 'id' | 'date'>) => {
    const newRecord: ProgressRecord = {
      ...record,
      id: Date.now().toString(),
      date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setProgressData(prev => [newRecord, ...prev]);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-200 font-sans selection:bg-science-500/30">
      <Sidebar 
        currentMode={mode} 
        setMode={setMode} 
        contextCount={activeFolder.files.length}
      />
      <main className="flex-1 overflow-hidden relative">
         {/* Background decoration */}
         <div className="absolute top-0 left-0 w-full h-full pointer-events-none z-0 overflow-hidden">
            <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-science-900/20 rounded-full blur-[100px]"></div>
            <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-purple-900/20 rounded-full blur-[100px]"></div>
         </div>
         
         <div className="relative z-10 h-full">
           
           {/* HOME (Does not need persistence, can unmount) */}
           {mode === AppMode.HOME && (
              <div className="flex flex-col items-center justify-center h-full text-center p-8 animate-fade-in">
                <div className="bg-science-900/30 p-8 rounded-2xl border border-science-700/30 max-w-2xl backdrop-blur-sm">
                  <h1 className="text-5xl font-bold bg-gradient-to-r from-science-400 to-neon-purple bg-clip-text text-transparent mb-6">
                    Physics II AI Tutor
                  </h1>
                  <p className="text-xl text-slate-300 mb-8 leading-relaxed">
                    Master Electromagnetism, Circuits, and Waves with an intelligent tutor that sees your work and knows your course material.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <button 
                      onClick={() => setMode(AppMode.TUTORIAL)}
                      className="p-6 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all group"
                    >
                      <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">📖</div>
                      <h3 className="font-bold text-white mb-1">Tutorials</h3>
                      <p className="text-sm text-slate-400">Concept Deep Dives</p>
                    </button>
                    <button 
                      onClick={() => setMode(AppMode.CONTEXT)}
                      className="p-6 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all group"
                    >
                      <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">📚</div>
                      <h3 className="font-bold text-white mb-1">Upload Material</h3>
                      <p className="text-sm text-slate-400">Folders & Project Ingestion</p>
                    </button>
                    <button 
                       onClick={() => setMode(AppMode.SIMULATION)}
                       className="p-6 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all group"
                    >
                      <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">⚡</div>
                      <h3 className="font-bold text-white mb-1">Simulations</h3>
                      <p className="text-sm text-slate-400">Interactive Labs</p>
                    </button>
                    <button 
                       onClick={() => setMode(AppMode.PROGRESS)}
                       className="p-6 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all group"
                    >
                      <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">📈</div>
                      <h3 className="font-bold text-white mb-1">Progress</h3>
                      <p className="text-sm text-slate-400">Grades & Reports</p>
                    </button>
                  </div>
                  <div className="mt-8">
                    <button 
                      onClick={() => setMode(AppMode.QUIZ)}
                      className="w-full bg-gradient-to-r from-science-600 to-neon-purple hover:from-science-500 hover:to-purple-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-purple-900/50 transition-all transform hover:-translate-y-1"
                    >
                      Start Interactive Quiz Session
                    </button>
                  </div>
                </div>
              </div>
           )}

           {/* PERSISTENT VIEWS using ContentWrapper */}
           <ContentWrapper active={mode === AppMode.CONTEXT}>
             <ContextManager 
               folders={folders} 
               setFolders={setFolders}
               activeFolderId={activeFolderId}
               setActiveFolderId={setActiveFolderId}
             />
           </ContentWrapper>

           <ContentWrapper active={mode === AppMode.QUIZ}>
             <QuizInterface contextFiles={activeFolder.files} onProgress={addProgress} />
           </ContentWrapper>

           <ContentWrapper active={mode === AppMode.SIMULATION}>
             <SimulationHub />
           </ContentWrapper>
           
           <ContentWrapper active={mode === AppMode.TUTORIAL}>
             <TutorialSystem activeFolder={activeFolder} onProgress={addProgress} />
           </ContentWrapper>
           
           <ContentWrapper active={mode === AppMode.PROGRESS}>
             <ProgressDashboard records={progressData} />
           </ContentWrapper>

         </div>
      </main>
    </div>
  );
}

export default App;