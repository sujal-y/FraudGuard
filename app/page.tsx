'use client';

import { useState } from 'react';
import FileUpload from '@/components/file-upload';
import NetworkGraph from '@/components/network-graph';
import StatsPanel from '@/components/stats-panel';
import FraudTable from '@/components/fraud-table';
import { Transaction, AnalysisResult } from '@/lib/types';
import { FraudDetector } from '@/lib/fraud-detection';
import { Shield, ChevronRight, Loader2 } from 'lucide-react';

import FraudDistributionChart from '@/components/fraud-distribution-chart';

export default function Home() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleDataLoaded = (data: Transaction[]) => {
    setTransactions(data);
    setIsAnalyzing(true);
    
    // Use setTimeout to allow UI to update before heavy synchronous calculation
    setTimeout(() => {
      try {
        const detector = new FraudDetector(data);
        const result = detector.analyze();
        setAnalysisResult(result);
      } catch (error) {
        console.error("Analysis failed:", error);
      } finally {
        setIsAnalyzing(false);
      }
    }, 100);
  };

  return (
    <main className="min-h-screen bg-[#050505] text-white p-6 md:p-12 font-sans selection:bg-red-500/30">
      <div className="max-w-7xl mx-auto space-y-12">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-white/5 pb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-red-500/10 rounded-lg border border-red-500/20">
                <Shield className="w-6 h-6 text-red-500" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-white">
                Fraud<span className="text-red-500">Guard</span>
                <span className="text-zinc-600 text-lg font-normal ml-2">v2.0</span>
              </h1>
            </div>
            <p className="text-zinc-500 max-w-xl text-sm leading-relaxed">
              Next-generation financial crime detection system utilizing graph theory to identify 
              circular routing, shell networks, and smurfing patterns in real-time.
            </p>
          </div>
          
          {analysisResult && (
             <button 
                onClick={() => {
                  setAnalysisResult(null);
                  setTransactions([]);
                }}
                className="group flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-sm text-zinc-400 hover:text-white transition-all"
              >
                Start New Analysis
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
          )}
        </header>

        {isAnalyzing ? (
          <div className="flex flex-col items-center justify-center py-32 animate-in fade-in duration-500">
            <div className="relative">
              <div className="absolute inset-0 bg-red-500/20 blur-xl rounded-full"></div>
              <Loader2 className="w-12 h-12 text-red-500 animate-spin relative z-10" />
            </div>
            <h2 className="mt-8 text-xl font-mono text-white">Analyzing Transaction Graph</h2>
            <p className="mt-2 text-zinc-500 text-sm font-mono">Processing {transactions.length.toLocaleString()} transactions...</p>
          </div>
        ) : !analysisResult ? (
          <div className="py-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <FileUpload onDataLoaded={handleDataLoaded} />
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20 max-w-5xl mx-auto">
              {[
                {
                  title: "Circular Routing",
                  desc: "Detects closed loops (A→B→C→A) used to obscure fund origins.",
                  color: "text-red-400",
                  border: "hover:border-red-500/30"
                },
                {
                  title: "Layered Shells",
                  desc: "Identifies long chains of low-activity shell accounts relaying funds.",
                  color: "text-orange-400",
                  border: "hover:border-orange-500/30"
                },
                {
                  title: "Smurfing / Structuring",
                  desc: "Flags high-volume fan-in/fan-out patterns typical of money laundering.",
                  color: "text-yellow-400",
                  border: "hover:border-yellow-500/30"
                }
              ].map((item) => (
                <div key={item.title} className={`p-6 bg-zinc-900/30 rounded-xl border border-white/5 ${item.border} transition-colors group`}>
                  <h3 className={`font-mono font-bold ${item.color} mb-3 text-sm uppercase tracking-wider`}>{item.title}</h3>
                  <p className="text-sm text-zinc-500 leading-relaxed group-hover:text-zinc-400 transition-colors">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-500">
            <StatsPanel result={analysisResult} />
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 h-[700px]">
                <NetworkGraph 
                  transactions={transactions} 
                  rings={analysisResult.rings} 
                />
              </div>
              <div className="lg:col-span-1 flex flex-col gap-6">
                <div className="bg-[#0a0a0a] rounded-xl border border-white/10 p-6 flex-1">
                  <h3 className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-6 border-b border-white/5 pb-4">Detection Logic</h3>
                  <div className="space-y-6">
                    <div className="group">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                        <strong className="text-zinc-200 text-sm font-medium group-hover:text-red-400 transition-colors">Cycle Detection</strong>
                      </div>
                      <p className="text-xs text-zinc-500 leading-relaxed pl-4 border-l border-white/5 ml-[3px]">
                        DFS traversal (depth 3-5) identifying closed loops where funds return to the originator.
                      </p>
                    </div>
                    
                    <div className="group">
                      <div className="flex items-center gap-3 mb-2">
                         <div className="w-1.5 h-1.5 rounded-full bg-orange-500"></div>
                        <strong className="text-zinc-200 text-sm font-medium group-hover:text-orange-400 transition-colors">Shell Networks</strong>
                      </div>
                      <p className="text-xs text-zinc-500 leading-relaxed pl-4 border-l border-white/5 ml-[3px]">
                        Path finding algorithms isolating chains of accounts with low transactional volume (≤3 txs).
                      </p>
                    </div>

                    <div className="group">
                      <div className="flex items-center gap-3 mb-2">
                         <div className="w-1.5 h-1.5 rounded-full bg-yellow-500"></div>
                        <strong className="text-zinc-200 text-sm font-medium group-hover:text-yellow-400 transition-colors">Smurfing</strong>
                      </div>
                      <p className="text-xs text-zinc-500 leading-relaxed pl-4 border-l border-white/5 ml-[3px]">
                        Temporal sliding window (72h) analysis detecting rapid fan-in/fan-out operations (&gt;10 peers).
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-zinc-900 to-black rounded-xl border border-white/5 p-6">
                   <h3 className="font-mono text-xs text-zinc-500 uppercase tracking-widest mb-2">System Status</h3>
                   <div className="flex items-center gap-2">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                      <span className="text-sm text-emerald-500 font-mono">OPERATIONAL</span>
                   </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2">
                <FraudTable rings={analysisResult.rings} result={analysisResult} />
              </div>
              <div className="lg:col-span-1">
                <FraudDistributionChart rings={analysisResult.rings} transactions={transactions} />
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
