import { useState } from 'react';
import { FraudRing, AnalysisResult } from '@/lib/types';
import { Download, Filter } from 'lucide-react';
import Papa from 'papaparse';

export default function FraudTable({ rings, result }: { rings: FraudRing[], result: AnalysisResult }) {
  const [filter, setFilter] = useState<'All' | 'Circular Routing' | 'Layered Shell' | 'Smurfing'>('All');

  if (rings.length === 0) return null;

  const filteredRings = rings.filter(r => {
    if (filter === 'All') return true;
    if (filter === 'Smurfing') return r.pattern_type.includes('Smurfing');
    return r.pattern_type === filter;
  });

  const handleDownloadCSV = () => {
    const csvData = filteredRings.map(ring => ({
      RingID: ring.ring_id,
      PatternType: ring.pattern_type,
      MemberCount: ring.member_accounts.length,
      RiskScore: ring.risk_score,
      MemberAccountIDs: ring.member_accounts.join(', ')
    }));
    
    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "fraud_rings_report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadJSON = () => {
    const jsonOutput = {
      suspicious_accounts: result.suspicious_accounts.map(acc => ({
        account_id: acc.account_id,
        suspicion_score: acc.suspicion_score,
        detected_patterns: acc.detected_patterns,
        ring_id: acc.ring_id
      })),
      fraud_rings: filteredRings.map(ring => ({
        ring_id: ring.ring_id,
        member_accounts: ring.member_accounts,
        pattern_type: ring.pattern_type === 'Circular Routing' ? 'cycle' : 
                      ring.pattern_type === 'Layered Shell' ? 'layered_shell' :
                      ring.pattern_type === 'Smurfing (Fan-in)' ? 'smurfing_fan_in' : 'smurfing_fan_out',
        risk_score: ring.risk_score
      })),
      summary: {
        total_accounts_analyzed: result.graph_stats.total_accounts,
        suspicious_accounts_flagged: result.graph_stats.flagged_accounts,
        fraud_rings_detected: rings.length,
        processing_time_seconds: result.processing_time_seconds || 0
      }
    };
    
    const json = JSON.stringify(jsonOutput, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "fraud_analysis_report.json");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-[#0a0a0a] rounded-xl border border-white/10 overflow-hidden shadow-lg h-full flex flex-col">
      <div className="p-4 border-b border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/5">
        <div className="flex items-center gap-4">
          <h3 className="font-mono text-xs text-zinc-400 uppercase tracking-widest">Detected Fraud Rings</h3>
          <span className="text-xs font-mono text-zinc-500 bg-white/5 px-2 py-0.5 rounded border border-white/5">
            {filteredRings.length} / {rings.length}
          </span>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          {/* Filter Buttons */}
          <div className="flex items-center gap-1 bg-zinc-900/50 p-1 rounded-lg border border-white/5">
            {(['All', 'Circular Routing', 'Layered Shell', 'Smurfing'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setFilter(type)}
                className={`
                  px-2 py-1 rounded text-[10px] font-mono uppercase transition-colors
                  ${filter === type 
                    ? 'bg-white/10 text-white shadow-sm' 
                    : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5'}
                `}
              >
                {type === 'All' ? 'All' : type.split(' ')[0]}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-white/10 mx-1 hidden sm:block"></div>

          <div className="flex gap-2">
            <button 
              onClick={handleDownloadCSV}
              className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded text-xs text-zinc-400 hover:text-white transition-colors"
              title="Download CSV"
            >
              <Download className="w-3 h-3" />
            </button>
            <button 
              onClick={handleDownloadJSON}
              className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded text-xs text-zinc-400 hover:text-white transition-colors"
              title="Download JSON"
            >
              <span className="font-mono text-[10px] font-bold">JSON</span>
            </button>
          </div>
        </div>
      </div>
      <div className="overflow-x-auto flex-1 custom-scrollbar">
        <table className="w-full text-left text-sm">
          <thead className="bg-black text-zinc-500 font-mono text-xs uppercase tracking-wider border-b border-white/10 sticky top-0 z-10">
            <tr>
              <th className="px-6 py-3 font-medium bg-black">Ring ID</th>
              <th className="px-6 py-3 font-medium bg-black">Pattern Type</th>
              <th className="px-6 py-3 font-medium bg-black">Member Count</th>
              <th className="px-6 py-3 font-medium bg-black">Risk Score</th>
              <th className="px-6 py-3 font-medium bg-black">Member Account IDs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-zinc-300">
            {filteredRings.map((ring) => (
              <tr key={ring.ring_id} className="hover:bg-white/5 transition-colors group">
                <td className="px-6 py-4 font-mono text-xs text-zinc-400 group-hover:text-white transition-colors">
                  {ring.ring_id}
                </td>
                <td className="px-6 py-4">
                  <span className={`
                    inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border
                    ${ring.pattern_type === 'Circular Routing' ? 'bg-red-500/10 text-red-400 border-red-500/20' : ''}
                    ${ring.pattern_type === 'Layered Shell' ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' : ''}
                    ${ring.pattern_type.includes('Smurfing') ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' : ''}
                  `}>
                    {ring.pattern_type}
                  </span>
                </td>
                <td className="px-6 py-4 font-mono text-sm text-white">
                  {ring.member_accounts.length}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-zinc-800 rounded-full h-1.5 overflow-hidden max-w-[100px]">
                      <div 
                        className={`h-full rounded-full transition-all ${
                          ring.risk_score >= 75 ? 'bg-red-500' :
                          ring.risk_score >= 50 ? 'bg-orange-500' :
                          'bg-yellow-500'
                        }`}
                        style={{ width: `${ring.risk_score}%` }}
                      ></div>
                    </div>
                    <span className={`font-mono text-xs font-bold min-w-[2.5rem] text-right ${
                      ring.risk_score >= 75 ? 'text-red-400' :
                      ring.risk_score >= 50 ? 'text-orange-400' :
                      'text-yellow-400'
                    }`}>
                      {ring.risk_score}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="font-mono text-xs text-zinc-400 max-w-md">
                    {ring.member_accounts.join(', ')}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
