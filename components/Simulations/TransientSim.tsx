import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { UploadedFile } from '../../types';
import { Button } from '../Button';
import { analyzeCircuit, CircuitAnalysisResult } from '../../services/geminiService';

export const TransientSim: React.FC = () => {
  const [image, setImage] = useState<UploadedFile | null>(null);
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<CircuitAnalysisResult | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (ev) => {
        setImage({
          name: file.name,
          type: file.type,
          data: ev.target?.result as string
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!image) return;
    setIsLoading(true);
    setResult(null);
    try {
      const finalPrompt = prompt || "Solve for the voltage across the capacitor and the total current.";
      const data = await analyzeCircuit(image, finalPrompt);
      setResult(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full p-4 overflow-y-auto">
      {/* Input Section */}
      <div className="flex flex-col gap-6">
        <div className="bg-slate-800/50 p-6 rounded-xl border border-slate-700">
          <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <span>📷</span> AI Circuit Solver
          </h3>
          <p className="text-slate-400 mb-6 text-sm">
            Upload a picture of your circuit problem (Handwritten or Screenshot). The AI will analyze it, solve for values, and plot transient/AC responses.
          </p>

          {!image ? (
            <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-slate-700 border-dashed rounded-lg cursor-pointer bg-slate-900/50 hover:bg-slate-800 transition-colors">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <svg className="w-10 h-10 mb-3 text-science-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg>
                <p className="mb-2 text-sm text-slate-400"><span className="font-semibold text-science-400">Click to upload circuit</span></p>
                <p className="text-xs text-slate-500">PNG, JPG or PDF</p>
              </div>
              <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
            </label>
          ) : (
            <div className="relative group rounded-lg overflow-hidden border border-slate-600 bg-black">
              <img src={image.data} alt="Circuit" className="w-full h-48 object-contain opacity-80 group-hover:opacity-100 transition-opacity" />
              <button 
                onClick={() => setImage(null)}
                className="absolute top-2 right-2 bg-red-600/80 hover:bg-red-600 text-white p-1 rounded-full text-xs"
              >
                ✕ Remove
              </button>
            </div>
          )}

          <div className="mt-4">
            <label className="block text-slate-400 text-xs mb-2 uppercase font-bold tracking-wider">What should I solve for?</label>
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Find the voltage across R2, or plot the transient response of the capacitor voltage."
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-slate-200 text-sm focus:border-science-500 focus:ring-0 resize-none h-24"
            />
          </div>

          <div className="mt-4">
            <Button onClick={handleAnalyze} isLoading={isLoading} disabled={!image} className="w-full">
              Analyze Circuit
            </Button>
          </div>
        </div>
      </div>

      {/* Results Section */}
      <div className="flex flex-col gap-6">
        {result ? (
          <>
            {/* Graph if data points exist */}
            {result.dataPoints && result.dataPoints.length > 0 && (
              <div className="bg-slate-800/30 p-4 rounded-xl border border-slate-700 min-h-[300px] flex flex-col">
                 <h4 className="text-slate-300 font-semibold mb-2 text-center text-sm uppercase tracking-wider">System Response</h4>
                 <div className="flex-1">
                    <ResponsiveContainer width="100%" height="100%" minHeight={250}>
                      <LineChart data={result.dataPoints} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis 
                          dataKey="t" 
                          stroke="#94a3b8" 
                          tickFormatter={(val) => val.toPrecision(2)}
                          label={{ value: 'Time (s)', position: 'insideBottom', offset: -5, fill: '#94a3b8' }} 
                        />
                        <YAxis stroke="#94a3b8" />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
                          itemStyle={{ fontSize: '12px' }}
                          labelFormatter={(l) => `t = ${Number(l).toPrecision(3)}s`}
                        />
                        <Legend wrapperStyle={{ paddingTop: '10px' }} />
                        <Line type="monotone" dataKey="v" stroke="#0ea5e9" strokeWidth={2} dot={false} name={result.y1Label || "Voltage (V)"} />
                        <Line type="monotone" dataKey="i" stroke="#a855f7" strokeWidth={2} dot={false} name={result.y2Label || "Current (I)"} />
                      </LineChart>
                    </ResponsiveContainer>
                 </div>
              </div>
            )}

            {/* Markdown Explanation */}
            <div className="bg-slate-900/80 p-6 rounded-xl border border-slate-700 overflow-y-auto max-h-[500px]">
              <div className="prose prose-invert prose-sm max-w-none prose-p:leading-relaxed prose-headings:text-science-400">
                <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                  {result.explanation}
                </ReactMarkdown>
              </div>
            </div>
          </>
        ) : (
          <div className="h-full flex items-center justify-center bg-slate-800/20 border border-slate-800 rounded-xl text-slate-500 p-8 text-center">
            {isLoading ? (
              <div className="animate-pulse">Analyzing circuit topology and generating equations...</div>
            ) : (
              <div>
                <p className="text-4xl mb-2 opacity-20">📊</p>
                <p>Upload a circuit to see the analysis and plots here.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
