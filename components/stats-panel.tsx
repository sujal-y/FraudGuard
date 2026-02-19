import { AnalysisResult } from '@/lib/types';
import { ShieldAlert, Users, Activity, DollarSign } from 'lucide-react';

export default function StatsPanel({ result }: { result: AnalysisResult }) {
  const stats = [
    {
      label: 'TOTAL TRANSACTIONS',
      value: result.graph_stats.total_transactions.toLocaleString(),
      icon: Activity,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/20'
    },
    {
      label: 'ACCOUNTS ANALYZED',
      value: result.graph_stats.total_accounts.toLocaleString(),
      icon: Users,
      color: 'text-zinc-400',
      bg: 'bg-zinc-500/10',
      border: 'border-zinc-500/20'
    },
    {
      label: 'FRAUD RINGS',
      value: result.rings.length,
      icon: ShieldAlert,
      color: 'text-red-500',
      bg: 'bg-red-500/10',
      border: 'border-red-500/20'
    },
    {
      label: 'RISK VOLUME',
      value: `$${result.graph_stats.flagged_value.toLocaleString()}`,
      icon: DollarSign,
      color: 'text-orange-400',
      bg: 'bg-orange-500/10',
      border: 'border-orange-500/20'
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map((stat) => (
        <div key={stat.label} className={`relative overflow-hidden bg-[#0a0a0a] border ${stat.border} p-6 rounded-xl group hover:border-opacity-50 transition-colors`}>
          <div className={`absolute top-0 right-0 p-3 rounded-bl-xl ${stat.bg} ${stat.color}`}>
            <stat.icon className="w-5 h-5" />
          </div>
          <div className="flex flex-col justify-end h-full">
            <span className="text-zinc-500 text-[10px] font-mono tracking-widest uppercase mb-1">{stat.label}</span>
            <div className="text-3xl font-bold text-white font-mono tracking-tight">
              {stat.value}
            </div>
          </div>
          {/* Decorative corner */}
          <div className="absolute bottom-0 left-0 w-8 h-8 border-l border-b border-white/5 rounded-bl-xl"></div>
        </div>
      ))}
    </div>
  );
}
