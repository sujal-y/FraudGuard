'use client';

import { useState } from 'react';
import { FraudRing, Transaction } from '@/lib/types';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, Sector } from 'recharts';

interface FraudDistributionChartProps {
  rings: FraudRing[];
  transactions: Transaction[];
}

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-zinc-950 border border-white/10 p-3 rounded-lg shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: data.color, boxShadow: `0 0 8px ${data.color}` }}></div>
          <p className="font-bold text-white text-xs uppercase tracking-wider">{data.name}</p>
        </div>
        <div className="space-y-1 text-xs font-mono">
          <div className="flex justify-between gap-4">
            <span className="text-zinc-500">COUNT:</span>
            <span className="text-white">{data.value.toLocaleString()}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-zinc-500">SHARE:</span>
            <span className="text-white">{data.percentage}%</span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

export default function FraudDistributionChart({ rings, transactions }: FraudDistributionChartProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  // Helper to get unique accounts for a pattern type
  const getMembers = (type: string | string[]) => {
    const types = Array.isArray(type) ? type : [type];
    return new Set(
      rings
        .filter(r => types.some(t => r.pattern_type.includes(t)))
        .flatMap(r => r.member_accounts)
    );
  };

  const cyclicMembers = getMembers('Circular Routing');
  const shellMembers = getMembers('Layered Shell');
  const smurfMembers = getMembers('Smurfing');

  // Count transactions involved in each pattern
  const cyclicCount = transactions.filter(t => cyclicMembers.has(t.sender_id) || cyclicMembers.has(t.receiver_id)).length;
  const shellCount = transactions.filter(t => shellMembers.has(t.sender_id) || shellMembers.has(t.receiver_id)).length;
  const smurfCount = transactions.filter(t => smurfMembers.has(t.sender_id) || smurfMembers.has(t.receiver_id)).length;

  const totalSuspicious = cyclicCount + shellCount + smurfCount;

  const data = [
    { name: 'Cyclic Transactions', value: cyclicCount, color: '#ff0055' }, // Neon Red
    { name: 'Shell Transactions', value: shellCount, color: '#ff9900' }, // Neon Orange
    { name: 'Smurfing Transactions', value: smurfCount, color: '#ffff00' }, // Neon Yellow
  ].filter(d => d.value > 0).map(d => ({
    ...d,
    percentage: totalSuspicious > 0 ? ((d.value / totalSuspicious) * 100).toFixed(1) : '0'
  }));

  const onPieEnter = (_: any, index: number) => {
    setActiveIndex(index);
  };

  const renderActiveShape = (props: any) => {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload } = props;

    return (
      <g>
        <text x={cx} y={cy} dy={-10} textAnchor="middle" fill={fill} className="text-xl font-bold font-mono">
          {payload.value}
        </text>
        <text x={cx} y={cy} dy={15} textAnchor="middle" fill="#71717a" className="text-xs font-mono uppercase">
          Transactions
        </text>
        <Sector
          cx={cx}
          cy={cy}
          innerRadius={innerRadius}
          outerRadius={outerRadius + 8}
          startAngle={startAngle}
          endAngle={endAngle}
          fill={fill}
        />
        <Sector
          cx={cx}
          cy={cy}
          startAngle={startAngle}
          endAngle={endAngle}
          innerRadius={outerRadius + 12}
          outerRadius={outerRadius + 14}
          fill={fill}
          fillOpacity={0.3}
        />
      </g>
    );
  };

  return (
    <div className="bg-[#0a0a0a] rounded-xl border border-white/10 overflow-hidden shadow-lg h-full flex flex-col">
      <div className="p-4 border-b border-white/10 bg-white/5 flex justify-between items-center">
        <h3 className="font-mono text-xs text-zinc-400 uppercase tracking-widest">Fraud Mix</h3>
        <span className="text-[10px] font-mono text-zinc-500 bg-white/5 px-2 py-0.5 rounded border border-white/5">
          TOTAL: {totalSuspicious.toLocaleString()}
        </span>
      </div>
      <div className="flex-1 min-h-[300px] p-4 flex items-center justify-center">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              // @ts-ignore
              activeIndex={activeIndex}
              activeShape={renderActiveShape}
              data={data}
              cx="50%"
              cy="45%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={4}
              dataKey="value"
              onMouseEnter={onPieEnter}
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={entry.color} 
                  stroke="rgba(0,0,0,0)"
                  style={{ filter: `drop-shadow(0 0 4px ${entry.color}40)` }}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend 
              verticalAlign="bottom" 
              height={36}
              content={({ payload }) => (
                <div className="flex flex-wrap justify-center gap-4 mt-2">
                  {payload?.map((entry: any, index: number) => (
                    <div 
                      key={`item-${index}`} 
                      className="flex items-center gap-2 cursor-pointer opacity-70 hover:opacity-100 transition-opacity"
                      onMouseEnter={() => setActiveIndex(index)}
                    >
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color, boxShadow: `0 0 6px ${entry.color}` }}></div>
                      <span className="text-[10px] font-mono text-zinc-400 uppercase">{entry.value}</span>
                    </div>
                  ))}
                </div>
              )}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
