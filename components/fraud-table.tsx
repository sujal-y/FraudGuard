import { FraudRing } from '@/lib/types';

export default function FraudTable({ rings }: { rings: FraudRing[] }) {
  if (rings.length === 0) return null;

  return (
    <div className="bg-[#0a0a0a] rounded-xl border border-white/10 overflow-hidden shadow-lg">
      <div className="p-4 border-b border-white/10 flex justify-between items-center bg-white/5">
        <h3 className="font-mono text-xs text-zinc-400 uppercase tracking-widest">Detected Fraud Rings</h3>
        <span className="text-xs font-mono text-zinc-500">{rings.length} RECORDS FOUND</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-black text-zinc-500 font-mono text-xs uppercase tracking-wider border-b border-white/10">
            <tr>
              <th className="px-6 py-3 font-medium">ID</th>
              <th className="px-6 py-3 font-medium">Pattern</th>
              <th className="px-6 py-3 font-medium">Involved Accounts</th>
              <th className="px-6 py-3 font-medium">Analysis</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-zinc-300">
            {rings.map((ring) => (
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
                <td className="px-6 py-4">
                  <div className="flex flex-wrap gap-1">
                    {ring.member_accounts.slice(0, 4).map(acc => (
                      <span key={acc} className="font-mono text-[10px] bg-white/5 px-1.5 py-0.5 rounded text-zinc-400 border border-white/5">
                        {acc}
                      </span>
                    ))}
                    {ring.member_accounts.length > 4 && (
                      <span className="font-mono text-[10px] text-zinc-500 px-1.5 py-0.5">
                        +{ring.member_accounts.length - 4}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 text-xs text-zinc-500 font-mono">
                  {ring.details}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
