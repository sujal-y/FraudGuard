'use client';

import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Transaction, FraudRing } from '@/lib/types';
import { Maximize2, ZoomIn, ZoomOut, RefreshCw } from 'lucide-react';

interface NetworkGraphProps {
  transactions: Transaction[];
  rings: FraudRing[];
}

export default function NetworkGraph({ transactions, rings }: NetworkGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [transform, setTransform] = useState({ k: 1, x: 0, y: 0 });

  // Reset view handler
  const handleResetZoom = () => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(750).call(
      // @ts-ignore
      d3.zoom().transform, 
      d3.zoomIdentity
    );
  };

  useEffect(() => {
    if (!transactions.length || !svgRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = 600;
    
    // Clear previous
    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3.select(svgRef.current)
      .attr("viewBox", [0, 0, width, height])
      .attr("style", "width: 100%; height: 100%;");

    // --- Definitions for Glow Effects ---
    const defs = svg.append("defs");

    // Glow filter
    const filter = defs.append("filter")
      .attr("id", "glow");
    filter.append("feGaussianBlur")
      .attr("stdDeviation", "2.5")
      .attr("result", "coloredBlur");
    const feMerge = filter.append("feMerge");
    feMerge.append("feMergeNode").attr("in", "coloredBlur");
    feMerge.append("feMergeNode").attr("in", "SourceGraphic");

    // Arrowhead marker
    defs.append("marker")
      .attr("id", "arrowhead")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 20) // Position
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", "#52525b"); // zinc-600

    // --- Data Processing ---
    const nodes = new Set<string>();
    const links: any[] = [];
    
    // Filter logic: Show suspicious nodes + 1-hop neighbors, or top 300 transactions if no fraud
    const suspiciousNodes = new Set<string>();
    rings.forEach(r => r.member_accounts.forEach(m => suspiciousNodes.add(m)));
    
    let displayTransactions = transactions;
    if (suspiciousNodes.size > 0) {
      displayTransactions = transactions.filter(t => 
        suspiciousNodes.has(t.sender_id) || suspiciousNodes.has(t.receiver_id)
      );
      // If still too many, limit
      if (displayTransactions.length > 500) displayTransactions = displayTransactions.slice(0, 500);
    } else {
      displayTransactions = transactions.slice(0, 300);
    }

    displayTransactions.forEach(t => {
      nodes.add(t.sender_id);
      nodes.add(t.receiver_id);
      links.push({ source: t.sender_id, target: t.receiver_id, value: t.amount });
    });

    const nodesData = Array.from(nodes).map(id => ({ 
      id, 
      isSuspicious: suspiciousNodes.has(id),
      group: rings.find(r => r.member_accounts.includes(id))?.pattern_type || 'Normal',
      // Calculate degree for size
      degree: links.filter(l => l.source === id || l.target === id).length
    }));

    // --- Zoom Behavior ---
    const g = svg.append("g");
    
    const zoom = d3.zoom()
      .scaleExtent([0.1, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
        setTransform(event.transform);
      });

    // @ts-ignore
    svg.call(zoom);

    // --- Simulation ---
    const simulation = d3.forceSimulation(nodesData as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(80))
      .force("charge", d3.forceManyBody().strength(-150))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide().radius((d: any) => 5 + Math.sqrt(d.degree) * 2));

    // --- Drawing ---
    
    // Links
    const link = g.append("g")
      .attr("stroke", "#3f3f46") // zinc-700
      .attr("stroke-opacity", 0.4)
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke-width", 1)
      .attr("marker-end", "url(#arrowhead)");

    // Nodes
    const node = g.append("g")
      .attr("stroke", "#18181b") // zinc-950
      .attr("stroke-width", 1.5)
      .selectAll("circle")
      .data(nodesData)
      .join("circle")
      .attr("r", (d: any) => 4 + Math.sqrt(d.degree) * 1.5) // Size based on degree
      .attr("fill", (d: any) => {
        if (d.group === 'Circular Routing') return "#ef4444"; // Red
        if (d.group === 'Layered Shell') return "#f97316"; // Orange
        if (d.group.includes('Smurfing')) return "#eab308"; // Yellow
        return "#3b82f6"; // Blue
      })
      .style("filter", (d: any) => d.isSuspicious ? "url(#glow)" : null)
      .style("cursor", "pointer")
      .call(drag(simulation) as any)
      .on("click", (event, d: any) => {
        event.stopPropagation();
        setSelectedNode(d.id);
      });

    // Hover effects
    node.on("mouseover", function(event, d: any) {
      d3.select(this).attr("stroke", "#fff").attr("stroke-width", 2);
    }).on("mouseout", function(event, d: any) {
      d3.select(this).attr("stroke", "#18181b").attr("stroke-width", 1.5);
    });

    // Simulation tick
    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      node
        .attr("cx", (d: any) => d.x)
        .attr("cy", (d: any) => d.y);
    });

    function drag(simulation: any) {
      function dragstarted(event: any) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
      }
      
      function dragged(event: any) {
        event.subject.fx = event.x;
        event.subject.fy = event.y;
      }
      
      function dragended(event: any) {
        if (!event.active) simulation.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
      }
      
      return d3.drag()
        .on("start", dragstarted)
        .on("drag", dragged)
        .on("end", dragended);
    }

  }, [transactions, rings]);

  return (
    <div className="relative bg-[#0a0a0a] rounded-xl overflow-hidden border border-white/10 shadow-2xl h-[700px] flex flex-col">
      {/* Header / Toolbar */}
      <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-start pointer-events-none z-10">
        <div className="pointer-events-auto bg-black/50 backdrop-blur-md border border-white/10 rounded-lg p-3">
          <h3 className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-2">Network Topology</h3>
          <div className="flex flex-col gap-2 text-[10px] font-mono">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]"></span> 
              <span className="text-zinc-300">Circular Loop</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.6)]"></span> 
              <span className="text-zinc-300">Shell Chain</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.6)]"></span> 
              <span className="text-zinc-300">Smurfing Hub</span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-col gap-2">
           <button 
            onClick={handleResetZoom}
            className="p-2 bg-black/50 backdrop-blur-md border border-white/10 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
            title="Reset View"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Graph Area */}
      <div ref={containerRef} className="flex-1 w-full h-full cursor-move bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-zinc-900/20 to-black">
        <svg ref={svgRef} className="w-full h-full block"></svg>
      </div>

      {/* Node Inspector */}
      {selectedNode && (
        <div className="absolute bottom-4 right-4 w-80 bg-black/80 backdrop-blur-xl border border-white/10 rounded-lg shadow-2xl p-0 overflow-hidden z-20 animate-in slide-in-from-right-4 duration-200">
          <div className="p-3 border-b border-white/10 flex justify-between items-center bg-white/5">
            <h4 className="font-mono text-sm font-bold text-white">NODE_ID: <span className="text-blue-400">{selectedNode}</span></h4>
            <button onClick={() => setSelectedNode(null)} className="text-zinc-500 hover:text-white">×</button>
          </div>
          <div className="p-4 space-y-3">
            {rings.filter(r => r.member_accounts.includes(selectedNode)).length > 0 ? (
              rings.filter(r => r.member_accounts.includes(selectedNode)).map(r => (
                <div key={r.ring_id} className="text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-zinc-400 font-mono">PATTERN DETECTED</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide
                      ${r.pattern_type === 'Circular Routing' ? 'bg-red-500/20 text-red-400' : ''}
                      ${r.pattern_type === 'Layered Shell' ? 'bg-orange-500/20 text-orange-400' : ''}
                      ${r.pattern_type.includes('Smurfing') ? 'bg-yellow-500/20 text-yellow-400' : ''}
                    `}>
                      {r.pattern_type}
                    </span>
                  </div>
                  <div className="font-mono text-zinc-300 bg-black/50 p-2 rounded border border-white/5">
                    ID: {r.ring_id}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-xs text-zinc-500 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                No suspicious patterns detected.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
