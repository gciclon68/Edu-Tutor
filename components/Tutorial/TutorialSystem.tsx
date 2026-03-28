import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { QuizSession, generateTutorial, generateStudyTopics } from '../../services/geminiService';
import { Button } from '../Button';
import { TutorialTopic, ContextFolder, ProgressRecord, QuizMessage } from '../../types';

const DEFAULT_TOPICS: TutorialTopic[] = [
  { id: 'electrostatics', title: "Coulomb's Law & Electric Fields", description: "Point charges, superposition, and field lines.", prompt: "Coulomb's Law and Electric Fields" },
  { id: 'gauss', title: "Gauss's Law", description: "Flux, symmetry, and calculating fields for shells/cylinders.", prompt: "Gauss's Law and Electric Flux" },
  { id: 'potential', title: "Electric Potential", description: "Work, energy, and potential difference.", prompt: "Electric Potential and Potential Energy" },
  { id: 'capacitance', title: "Capacitance & Dielectrics", description: "Parallel plates, stored energy, and dielectric constant.", prompt: "Capacitance and Dielectrics" },
  { id: 'circuits_dc', title: "DC Circuits", description: "Ohm's Law, Kirchhoff's Rules, and RC Circuits.", prompt: "DC Circuits and Kirchhoff's Rules" },
  { id: 'magnetism', title: "Magnetic Fields", description: "Biot-Savart Law and Ampere's Law.", prompt: "Magnetic Fields and Forces" },
  { id: 'induction', title: "Induction", description: "Faraday's Law and Lenz's Law.", prompt: "Electromagnetic Induction and Faraday's Law" },
  { id: 'ac', title: "AC Circuits", description: "Phasors, Impedance, and Resonance.", prompt: "AC Circuits, Phasors, and RLC Resonance" },
];

interface TutorialSystemProps {
  activeFolder?: ContextFolder;
  onProgress?: (record: Omit<ProgressRecord, 'id' | 'date'>) => void;
}

// Persistent Store for Tutorial Sessions
type TutorialState = {
  messages: QuizMessage[];
  session: QuizSession;
  infographic?: string;
};

export const TutorialSystem: React.FC<TutorialSystemProps> = ({ activeFolder, onProgress }) => {
  const [activeTopic, setActiveTopic] = useState<TutorialTopic | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  // Custom topics derived from context
  const [customTopics, setCustomTopics] = useState<TutorialTopic[]>([]);
  const [isGeneratingTopics, setIsGeneratingTopics] = useState(false);

  // Persistence: Map topicID -> State
  const topicStates = useRef<Record<string, TutorialState>>({});
  
  // Current active view state
  const [messages, setMessages] = useState<QuizMessage[]>([]);
  const [infographic, setInfographic] = useState<string | undefined>(undefined);
  const currentSession = useRef<QuizSession | null>(null);

  const startTutorial = async (topic: TutorialTopic) => {
    setActiveTopic(topic);
    setInfographic(undefined);
    
    // Check if we have state for this topic
    if (topicStates.current[topic.id]) {
      const state = topicStates.current[topic.id];
      setMessages(state.messages);
      currentSession.current = state.session;
      setInfographic(state.infographic);
      return;
    }

    // New Topic Start
    setIsLoading(true);
    setMessages([]);
    try {
      const filesToUse = activeFolder?.files || [];
      const result = await generateTutorial(topic.prompt, filesToUse);
      
      const initialMsg: QuizMessage = { role: 'model', content: result.initialMessage };
      
      // Update State
      currentSession.current = result.session;
      setMessages([initialMsg]);
      setInfographic(result.infographic);
      
      // Save to persistence
      topicStates.current[topic.id] = {
        session: result.session,
        messages: [initialMsg],
        infographic: result.infographic
      };

      // Log Progress
      onProgress?.({
        type: 'TUTORIAL',
        topic: topic.title,
        feedback: 'Started module.'
      });

    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateTopics = async () => {
    if (!activeFolder || activeFolder.files.length === 0) return;
    setIsGeneratingTopics(true);
    try {
      const topics = await generateStudyTopics(activeFolder.files);
      setCustomTopics(topics);
    } catch (e) {
      console.error(e);
    } finally {
      setIsGeneratingTopics(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !currentSession.current) return;
    const userMsg: QuizMessage = { role: 'user', content: input };
    
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const responseText = await currentSession.current.sendMessage(input);
      const botMsg: QuizMessage = { role: 'model', content: responseText };
      
      const updatedMessages = [...newMessages, botMsg];
      setMessages(updatedMessages);

      // Update Persistence
      if (activeTopic) {
        topicStates.current[activeTopic.id] = {
            ...topicStates.current[activeTopic.id],
            messages: updatedMessages
        };
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const hasFiles = activeFolder && activeFolder.files.length > 0;

  return (
    <div className="h-full flex bg-slate-900">
      {/* Topic List */}
      <div className="w-1/3 border-r border-slate-800 p-4 overflow-y-auto hidden md:flex flex-col gap-6">
        
        {/* Context Aware Section */}
        {hasFiles && (
          <div className="bg-science-900/20 border border-science-800 rounded-xl p-4">
            <h3 className="font-bold text-science-400 mb-2 flex items-center gap-2">
              📚 Context: {activeFolder.name}
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              {customTopics.length === 0 
                ? "Generate a custom syllabus based on your uploaded files." 
                : "Topics found in your documents:"}
            </p>
            
            {customTopics.length === 0 ? (
              <Button 
                onClick={handleGenerateTopics} 
                isLoading={isGeneratingTopics}
                className="w-full text-xs"
              >
                Analyze Documents & Suggest Topics
              </Button>
            ) : (
              <div className="space-y-2">
                {customTopics.map((topic, i) => (
                   <button
                    key={i}
                    onClick={() => startTutorial(topic)}
                    className={`w-full text-left p-3 rounded-lg border transition-all text-xs ${
                      activeTopic?.id === topic.id 
                        ? 'bg-science-600 border-science-500 text-white' 
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-bold">{topic.title}</div>
                    <div className="opacity-70 truncate">{topic.description}</div>
                  </button>
                ))}
                <button 
                  onClick={handleGenerateTopics}
                  className="w-full text-center text-[10px] text-science-400 hover:text-science-300 mt-2"
                >
                  ↻ Re-analyze
                </button>
              </div>
            )}
          </div>
        )}

        {/* Standard Topics */}
        <div>
          <h2 className="text-xl font-bold text-white mb-4">Standard Modules</h2>
          <div className="space-y-3">
            {DEFAULT_TOPICS.map(topic => (
              <button
                key={topic.id}
                onClick={() => startTutorial(topic)}
                className={`w-full text-left p-4 rounded-xl border transition-all ${
                  activeTopic?.id === topic.id 
                    ? 'bg-science-600 border-science-500 text-white shadow-lg' 
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <h3 className="font-bold">{topic.title}</h3>
                <p className="text-xs opacity-70 mt-1">{topic.description}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {!activeTopic ? (
          <div className="flex-1 flex items-center justify-center text-slate-500">
            <div className="text-center">
              <span className="text-6xl block mb-4">📖</span>
              <p>Select a topic to start learning</p>
              {hasFiles && (
                <p className="text-sm mt-2 text-science-500">
                  Tip: Use the panel on the left to generate topics from your files.
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
               <div className="flex justify-between items-center pb-4 border-b border-slate-800">
                  <h2 className="text-2xl font-bold text-science-400">{activeTopic.title}</h2>
                  <button onClick={() => setActiveTopic(null)} className="md:hidden text-slate-400">Back</button>
               </div>
               
               {/* Infographic Area */}
               {infographic && (
                 <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col items-center">
                    <h4 className="text-xs text-slate-400 uppercase tracking-widest font-bold mb-4">AI Concept Visualization</h4>
                    <div 
                        className="w-full max-w-lg svg-container"
                        dangerouslySetInnerHTML={{ __html: infographic }} 
                    />
                 </div>
               )}

               {messages.map((msg, i) => (
                 <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                   <div className={`max-w-[90%] p-6 rounded-2xl shadow-md ${
                     msg.role === 'user' 
                       ? 'bg-science-600 text-white' 
                       : 'bg-slate-800/80 border border-slate-700 text-slate-200'
                   }`}>
                      {/* Enlarge text via prose-lg and ensure math is visible */}
                      <div className="prose prose-lg prose-invert max-w-none prose-headings:text-science-300 prose-strong:text-science-400 prose-p:leading-8">
                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                   </div>
                 </div>
               ))}

               {isLoading && (
                 <div className="flex justify-start">
                   <div className="bg-slate-800 p-4 rounded-2xl animate-pulse text-slate-400">
                     Thinking...
                   </div>
                 </div>
               )}
            </div>

            {/* Chat Input */}
            <div className="p-4 bg-slate-900 border-t border-slate-800 z-10">
              <div className="flex gap-2 max-w-4xl mx-auto">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask a question..."
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-slate-200 focus:border-science-500 focus:outline-none"
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                />
                <Button onClick={handleSend} disabled={isLoading || !input.trim()}>
                  Send
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
      <style>{`
        .svg-container svg {
            width: 100%;
            height: auto;
            max-height: 300px;
        }
      `}</style>
    </div>
  );
};