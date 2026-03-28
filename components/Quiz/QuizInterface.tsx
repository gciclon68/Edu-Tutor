import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { QuizSession, startQuizSession } from '../../services/geminiService';
import { UploadedFile, QuizMessage, ProgressRecord } from '../../types';
import { Button } from '../Button';

interface QuizInterfaceProps {
  contextFiles: UploadedFile[];
  onProgress?: (record: Omit<ProgressRecord, 'id' | 'date'>) => void;
}

// Simple Message Component
const MessageBubble: React.FC<{ msg: QuizMessage }> = ({ msg }) => {
  return (
    <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] lg:max-w-[70%] rounded-2xl p-6 shadow-lg ${
        msg.role === 'user' 
          ? 'bg-science-600 text-white rounded-br-none' 
          : 'bg-slate-800 border border-slate-700 text-slate-200 rounded-bl-none'
      }`}>
        {/* Attachments Preview */}
        {msg.attachments && msg.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {msg.attachments.map((file, i) => (
              <div key={i} className="bg-black/20 rounded p-2 text-xs flex items-center gap-1">
                📄 {file.name}
              </div>
            ))}
          </div>
        )}
        
        {/* Content */}
        <div className="prose prose-lg prose-invert max-w-none prose-p:leading-8 prose-pre:bg-slate-950 prose-pre:border prose-pre:border-slate-800">
            <ReactMarkdown 
              remarkPlugins={[remarkMath]} 
              rehypePlugins={[rehypeKatex]}
            >
              {msg.content || ''}
            </ReactMarkdown>
        </div>
      </div>
    </div>
  );
};

export const QuizInterface: React.FC<QuizInterfaceProps> = ({ contextFiles, onProgress }) => {
  const [session, setSession] = useState<QuizSession | null>(null);
  const [messages, setMessages] = useState<QuizMessage[]>([]);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isMounted = useRef(true);
  const lastContextRef = useRef<number>(0);

  useEffect(() => {
    isMounted.current = true;
    
    const initSession = async () => {
      setIsLoading(true);
      try {
        // Initial setup
        const { session: newSession, initialMessage } = await startQuizSession({ contextFiles });
        
        if (isMounted.current) {
          setSession(newSession);
          // Only set messages if it's a new session start
          setMessages([{ role: 'model', content: initialMessage, type: 'question' }]);
          lastContextRef.current = contextFiles.length;
        }
      } catch (e) {
        console.error("Failed to initialize session:", e);
        if (isMounted.current) {
          setMessages([{ role: 'model', content: "Failed to start quiz session. Please check your connection and try again.", type: 'feedback' }]);
        }
      } finally {
        if (isMounted.current) {
          setIsLoading(false);
        }
      }
    };
    
    // Init if no session, OR if context length changed significantly (implying folder switch)
    // We check against ref to avoid loops, though contextFiles array ref changes on update
    if (!session || contextFiles.length !== lastContextRef.current) {
       // Only re-init if meaningful change. 
       // For this persistent view, if files are completely different we should restart.
       // Simplified: if contextFiles ref changed and we have files, or if no session.
       if (!session || (contextFiles.length > 0 && contextFiles !== session['__prevContext'])) {
          initSession();
       }
    }

    return () => {
      isMounted.current = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextFiles]); // Re-run when folder content changes

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSend = async (customMessage?: string) => {
    const textToSend = customMessage || input;
    if ((!textToSend.trim() && attachments.length === 0) || !session || isLoading) return;

    const userMsg: QuizMessage = {
      role: 'user',
      content: textToSend,
      attachments: [...attachments] // copy
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setAttachments([]);
    setIsLoading(true);

    try {
      const prompt = customMessage 
        ? customMessage 
        : `Student Answer/Response: "${userMsg.content}". Please grade this or respond to it. If it's an answer to a question, check for correctness. If wrong, give a hint. If right, move to next.`;
      
      const responseText = await session.sendMessage(prompt, userMsg.attachments);
      
      if (isMounted.current) {
        setMessages(prev => [...prev, {
          role: 'model',
          content: responseText,
          type: 'feedback'
        }]);

        // Heuristic to guess interaction outcome for Progress Report
        // In a real app, we'd force JSON output to get exact score.
        let resultType = 'Neutral';
        if (responseText.toLowerCase().includes('correct')) resultType = 'Correct';
        else if (responseText.toLowerCase().includes('incorrect') || responseText.toLowerCase().includes('mistake')) resultType = 'Incorrect/Hint';
        
        onProgress?.({
            type: 'QUIZ',
            topic: contextFiles.length > 0 ? 'Context Based' : 'General Physics',
            feedback: `Interaction: ${resultType}`,
            score: resultType === 'Correct' ? 100 : 50
        });
      }
    } catch (e) {
      console.error(e);
      if (isMounted.current) {
        setMessages(prev => [...prev, {
          role: 'model',
          content: "Error: Could not send message.",
          type: 'feedback'
        }]);
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
      }
    }
  };

  const handleNextQuestion = () => {
    handleSend("Please generate the next question.");
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      Array.from(e.target.files).forEach((file: File) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          setAttachments(prev => [...prev, {
            name: file.name,
            type: file.type,
            data: ev.target?.result as string
          }]);
        };
        reader.readAsDataURL(file);
      });
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 relative">
      {/* Header - Fixed Height */}
      <div className="flex-none p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/90 backdrop-blur z-20">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <span className="text-science-500">⚡</span> Quiz Session
        </h2>
        {contextFiles.length > 0 && (
          <span className="text-xs bg-slate-800 text-slate-400 px-2 py-1 rounded border border-slate-700">
            {contextFiles.length} context files active
          </span>
        )}
      </div>

      {/* Chat Area - Flexible Height */}
      <div className="flex-1 overflow-y-auto min-h-0 p-4 space-y-6">
        {messages.map((msg, idx) => (
          <MessageBubble key={idx} msg={msg} />
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-slate-800 rounded-2xl p-4 rounded-bl-none flex items-center gap-2 text-slate-400 text-sm animate-pulse">
              <span className="w-2 h-2 bg-science-500 rounded-full animate-bounce"></span>
              <span className="w-2 h-2 bg-science-500 rounded-full animate-bounce delay-75"></span>
              <span className="w-2 h-2 bg-science-500 rounded-full animate-bounce delay-150"></span>
              Thinking & Grading...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} className="h-4" />
      </div>

      {/* Input Area - Fixed Height */}
      <div className="flex-none p-4 bg-slate-900 border-t border-slate-800 z-20">
        <div className="flex flex-col gap-2 max-w-4xl mx-auto">
          {attachments.length > 0 && (
             <div className="flex gap-2 overflow-x-auto pb-2">
                {attachments.map((f, i) => (
                  <div key={i} className="bg-slate-800 border border-slate-700 px-3 py-1 rounded-full text-xs text-slate-300 flex items-center gap-2">
                    {f.name}
                    <button onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))} className="hover:text-red-400">×</button>
                  </div>
                ))}
             </div>
          )}
          
          <div className="flex items-end gap-2 bg-slate-800/50 p-2 rounded-xl border border-slate-700 focus-within:border-science-500 focus-within:bg-slate-800 transition-all">
            <label className="p-2 text-slate-400 hover:text-science-400 cursor-pointer transition-colors" title="Upload work (Image/PDF)">
              <input type="file" multiple className="hidden" onChange={handleFileAttach} accept="image/*,application/pdf" />
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="m18.375 12.739-7.693 7.693a4.5 4.5 0 0 1-6.364-6.364l10.94-10.94A3 3 0 1 1 19.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 0 0 2.112 2.13" />
              </svg>
            </label>
            
            <textarea
              className="flex-1 bg-transparent border-none focus:ring-0 text-slate-200 placeholder-slate-500 resize-none max-h-32 py-2"
              rows={1}
              placeholder="Type your answer or reasoning..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if(e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            
            <div className="flex flex-col gap-1">
               <Button 
                  onClick={() => handleSend()} 
                  disabled={isLoading || (!input.trim() && attachments.length === 0)}
                  className="py-1 px-3 text-sm h-full"
               >
                  Send
               </Button>
            </div>
          </div>
          <div className="flex justify-between items-center px-1">
             <p className="text-[10px] text-slate-500">
               Upload images of your handwritten work for better AI feedback.
             </p>
             <button 
               onClick={handleNextQuestion}
               disabled={isLoading}
               className="text-xs text-science-400 hover:text-science-300 font-semibold"
             >
               Skip / Next Question →
             </button>
          </div>
        </div>
      </div>
      
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css" />
    </div>
  );
};