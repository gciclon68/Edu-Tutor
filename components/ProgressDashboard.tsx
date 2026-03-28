import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { ProgressRecord } from '../types';

interface ProgressDashboardProps {
  records: ProgressRecord[];
}

export const ProgressDashboard: React.FC<ProgressDashboardProps> = ({ records }) => {
  // Simple analytics
  const quizRecords = records.filter(r => r.type === 'QUIZ');
  const tutorialRecords = records.filter(r => r.type === 'TUTORIAL');
  
  const avgScore = quizRecords.length > 0 
    ? (quizRecords.reduce((acc, curr) => acc + (curr.score || 0), 0) / quizRecords.length).toFixed(1)
    : 'N/A';

  // Group by date for chart
  const chartData = records.slice(0, 20).reverse().map(r => ({
    name: r.topic.substring(0, 10) + '...',
    score: r.score || (r.type === 'TUTORIAL' ? 100 : 0),
    type: r.type,
    fullTopic: r.topic
  }));

  return (
    <div className="p-8 h-full overflow-y-auto animate-fade-in bg-slate-900">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-end border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Progress Report</h1>
            <p className="text-slate-400">Track your learning journey and performance across topics.</p>
          </div>
          <div className="flex gap-4 mt-4 md:mt-0">
             <StatCard label="Quizzes Taken" value={quizRecords.length.toString()} />
             <StatCard label="Tutorials Started" value={tutorialRecords.length.toString()} />
             <StatCard label="Avg Quiz Mastery" value={avgScore + '%'} color="text-science-400" />
          </div>
        </div>

        {/* Chart */}
        <div className="bg-slate-800/50 p-6 rounded-xl border border-slate-700 h-80">
           <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Recent Activity Performance</h3>
           <ResponsiveContainer width="100%" height="100%">
             <BarChart data={chartData}>
               <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
               <XAxis dataKey="name" stroke="#94a3b8" tick={{fontSize: 12}} />
               <YAxis stroke="#94a3b8" />
               <Tooltip 
                  cursor={{fill: '#1e293b'}}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
                  labelFormatter={(l, p) => p[0]?.payload.fullTopic || l}
               />
               <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                 {chartData.map((entry, index) => (
                   <Cell key={`cell-${index}`} fill={entry.type === 'QUIZ' ? '#0ea5e9' : '#a855f7'} />
                 ))}
               </Bar>
             </BarChart>
           </ResponsiveContainer>
        </div>

        {/* Detailed List */}
        <div className="bg-slate-800/20 border border-slate-800 rounded-xl overflow-hidden">
            <div className="bg-slate-800/80 px-6 py-4 border-b border-slate-700 flex justify-between">
                <h3 className="font-bold text-white">Activity Log</h3>
                <span className="text-xs text-slate-500 uppercase font-bold tracking-wider">Most Recent First</span>
            </div>
            <div className="divide-y divide-slate-800">
                {records.map(record => (
                    <div key={record.id} className="px-6 py-4 hover:bg-slate-800/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-4">
                            <div className={`p-2 rounded-lg text-xl ${record.type === 'QUIZ' ? 'bg-science-900/50 text-science-400' : 'bg-purple-900/50 text-purple-400'}`}>
                                {record.type === 'QUIZ' ? '⚡' : '📖'}
                            </div>
                            <div>
                                <h4 className="font-bold text-slate-200">{record.topic}</h4>
                                <p className="text-sm text-slate-400">{record.feedback}</p>
                                <span className="text-xs text-slate-600 mt-1 block">{record.date}</span>
                            </div>
                        </div>
                        {record.score !== undefined && (
                            <div className={`px-4 py-1 rounded-full text-sm font-bold border ${
                                record.score >= 80 ? 'bg-green-900/30 text-green-400 border-green-800' :
                                record.score >= 50 ? 'bg-yellow-900/30 text-yellow-400 border-yellow-800' :
                                'bg-red-900/30 text-red-400 border-red-800'
                            }`}>
                                {record.score}% Mastery
                            </div>
                        )}
                    </div>
                ))}
                {records.length === 0 && (
                    <div className="p-8 text-center text-slate-500">No activity recorded yet. Start a tutorial or quiz!</div>
                )}
            </div>
        </div>

      </div>
    </div>
  );
};

const StatCard = ({ label, value, color = "text-white" }: any) => (
    <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 min-w-[140px]">
        <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">{label}</div>
        <div className={`text-2xl font-bold ${color}`}>{value}</div>
    </div>
);