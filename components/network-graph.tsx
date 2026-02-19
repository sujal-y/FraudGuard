'use client';

import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Transaction, FraudRing } from '@/lib/types';
import { Maximize2, ZoomIn, ZoomOut, RefreshCw, Download } from 'lucide-react';

interface NetworkGraphProps {
  transactions: Transaction[];
  rings: FraudRing[];
}

export default function NetworkGraph({ transactions, rings }: NetworkGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [transform, setTransform] = useState({ k: 1, x: 0, y: 0 });
  const [filter, setFilter] = useState<'All' | 'Circular' | 'Shell' | 'Smurf'>('All');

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

  const handleDownload = () => {
    if (!svgRef.current) return;
    
    // Serialize SVG
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgRef.current);
    
    // Add namespaces
    if(!source.match(/^<svg[^>]+xmlns="http\:\/\/www\.w3\.org\/2000\/svg"/)){
        source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    if(!source.match(/^<svg[^>]+xmlns:xlink="http\:\/\/www\.w3\.org\/1999\/xlink"/)){
        source = source.replace(/^<svg/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
    }
  
    // Create blob
    const blob = new Blob([source], {type: "image/svg+xml;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    
    // Download
    const link = document.createElement("a");
    link.href = url;
    link.download = "fraud_network_graph.svg";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
    const filterDef = defs.append("filter")
      .attr("id", "glow")
      .attr("x", "-50%")
      .attr("y", "-50%")
      .attr("width", "200%")
      .attr("height", "200%");
    
    filterDef.append("feGaussianBlur")
      .attr("stdDeviation", "3.5")
      .attr("result", "coloredBlur");
      
    const feMerge = filterDef.append("feMerge");
    feMerge.append("feMergeNode").attr("in", "coloredBlur");
    feMerge.append("feMergeNode").attr("in", "SourceGraphic");

    // Arrowhead marker
    defs.append("marker")
      .attr("id", "arrowhead")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 24) // Adjusted for larger nodes
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", "#71717a"); // zinc-500

    // --- Data Processing ---
    const nodes = new Set<string>();
    const links: any[] = [];
    
    // Filter logic
    const suspiciousNodes = new Set<string>();
    
    // Filter rings based on selection
    const activeRings = rings.filter(r => {
      if (filter === 'All') return true;
      if (filter === 'Circular') return r.pattern_type === 'Circular Routing';
      if (filter === 'Shell') return r.pattern_type === 'Layered Shell';
      if (filter === 'Smurf') return r.pattern_type.includes('Smurfing');
      return true;
    });

    activeRings.forEach(r => r.member_accounts.forEach(m => suspiciousNodes.add(m)));
    
    let displayTransactions = transactions;
    
    if (filter !== 'All') {
      displayTransactions = transactions.filter(t => 
        suspiciousNodes.has(t.sender_id) || suspiciousNodes.has(t.receiver_id)
      );
    } else if (suspiciousNodes.size > 0) {
      displayTransactions = transactions.filter(t => 
        suspiciousNodes.has(t.sender_id) || suspiciousNodes.has(t.receiver_id)
      );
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
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(100))
      .force("charge", d3.forceManyBody().strength(-250))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide().radius((d: any) => 8 + Math.sqrt(d.degree) * 3));

    // --- Drawing ---
    
    // Links
    const link = g.append("g")
      .attr("stroke", "#52525b") // zinc-600
      .attr("stroke-opacity", 0.3)
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke-width", 1)
      .attr("marker-end", "url(#arrowhead)");

    // Nodes
    const node = g.append("g")
      .attr("stroke", "#09090b") // zinc-950
      .attr("stroke-width", 2)
      .selectAll("circle")
      .data(nodesData)
      .join("circle")
      .attr("r", (d: any) => 6 + Math.sqrt(d.degree) * 2) // Larger base size
      .attr("fill", (d: any) => {
        if (d.group === 'Circular Routing') return "#ff0055"; // Neon Red
        if (d.group === 'Layered Shell') return "#ff9900"; // Neon Orange
        if (d.group.includes('Smurfing')) return "#ffff00"; // Neon Yellow
        return "#00ccff"; // Neon Cyan
      })
      .style("filter", (d: any) => d.isSuspicious ? "url(#glow)" : null)
      .style("cursor", "pointer")
      .style("transition", "all 0.3s ease") // CSS transition for smooth hover
      .call(drag(simulation) as any)
      .on("click", (event, d: any) => {
        event.stopPropagation();
        setSelectedNode(d.id);
      });

    // Hover effects using D3 transitions
    node.on("mouseover", function(event, d: any) {
      // Highlight node
      d3.select(this)
        .transition().duration(200)
        .attr("r", (d: any) => (6 + Math.sqrt(d.degree) * 2) * 1.3) // Scale up
        .attr("stroke", "#fff")
        .attr("stroke-width", 3);
      
      // Highlight connected links
      link
        .transition().duration(200)
        .style("stroke", (l: any) => (l.source.id === d.id || l.target.id === d.id) ? "#fff" : "#52525b")
        .style("stroke-opacity", (l: any) => (l.source.id === d.id || l.target.id === d.id) ? 1 : 0.1)
        .style("stroke-width", (l: any) => (l.source.id === d.id || l.target.id === d.id) ? 2 : 1);

    }).on("mouseout", function(event, d: any) {
      // Reset node
      d3.select(this)
        .transition().duration(200)
        .attr("r", (d: any) => 6 + Math.sqrt(d.degree) * 2)
        .attr("stroke", "#09090b")
        .attr("stroke-width", 2);
      
      // Reset links
      link
        .transition().duration(200)
        .style("stroke", "#52525b")
        .style("stroke-opacity", 0.3)
        .style("stroke-width", 1);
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

  }, [transactions, rings, filter]);

  return (
    <div className="relative bg-[#0a0a0a] rounded-xl overflow-hidden border border-white/10 shadow-2xl h-[700px] flex flex-col">
      {/* Header / Toolbar */}
      <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-start pointer-events-none z-10">
        <div className="pointer-events-auto bg-black/50 backdrop-blur-md border border-white/10 rounded-lg p-3">
          <h3 className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-2">Network Topology</h3>
          <div className="flex flex-col gap-2 text-[10px] font-mono">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#ff0055] shadow-[0_0_8px_#ff0055]"></span> 
              <span className="text-zinc-300">Circular Loop</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#ff9900] shadow-[0_0_8px_#ff9900]"></span> 
              <span className="text-zinc-300">Shell Chain</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#ffff00] shadow-[0_0_8px_#ffff00]"></span> 
              <span className="text-zinc-300">Smurfing Hub</span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-col gap-2 items-end">
           {/* Filter Controls */}
           <div className="flex gap-1 bg-black/50 backdrop-blur-md border border-white/10 rounded-lg p-1 mb-2">
            {(['All', 'Circular', 'Shell', 'Smurf'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`
                  px-2 py-1 rounded text-[10px] font-mono uppercase transition-colors
                  ${filter === f 
                    ? 'bg-white/20 text-white' 
                    : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5'}
                `}
              >
                {f}
              </button>
            ))}
           </div>

           <div className="flex gap-2">
            <button 
              onClick={handleResetZoom}
              className="p-2 bg-black/50 backdrop-blur-md border border-white/10 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
              title="Reset View"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button 
              onClick={handleDownload}
              className="p-2 bg-black/50 backdrop-blur-md border border-white/10 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
              title="Download Graph (SVG)"
            >
              <Download className="w-4 h-4" />
            </button>
           </div>
        </div>
      </div>

      {/* Graph Area */}
      <div ref={containerRef} className="flex-1 w-full h-full cursor-move bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-zinc-900/20 to-black">
        <svg ref={svgRef} className="w-full h-full block"></svg>
      </div>

      {/* Node Inspector */}
      {selectedNode && (
        <div className="absolute top-4 right-4 bottom-4 w-96 bg-black/90 backdrop-blur-xl border border-white/10 rounded-lg shadow-2xl flex flex-col z-20 animate-in slide-in-from-right-4 duration-200">
          <div className="p-4 border-b border-white/10 flex justify-between items-center bg-white/5">
            <div>
              <h4 className="font-mono text-sm font-bold text-white">ACCOUNT DETAILS</h4>
              <div className="text-xs text-zinc-400 font-mono mt-0.5">ID: <span className="text-blue-400">{selectedNode}</span></div>
            </div>
            <button onClick={() => setSelectedNode(null)} className="text-zinc-500 hover:text-white p-1 hover:bg-white/10 rounded">
              <Maximize2 className="w-4 h-4 rotate-45" /> {/* Close icon proxy */}
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
            {/* Fraud Patterns Section */}
            <div>
              <h5 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-3">Detected Patterns</h5>
              {rings.filter(r => r.member_accounts.includes(selectedNode)).length > 0 ? (
                <div className="space-y-2">
                  {rings.filter(r => r.member_accounts.includes(selectedNode)).map(r => (
                    <div key={r.ring_id} className="bg-white/5 rounded border border-white/5 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide
                          ${r.pattern_type === 'Circular Routing' ? 'bg-red-500/20 text-red-400' : ''}
                          ${r.pattern_type === 'Layered Shell' ? 'bg-orange-500/20 text-orange-400' : ''}
                          ${r.pattern_type.includes('Smurfing') ? 'bg-yellow-500/20 text-yellow-400' : ''}
                        `}>
                          {r.pattern_type}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500">{r.ring_id}</span>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{r.details}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-zinc-500 flex items-center gap-2 bg-white/5 p-3 rounded border border-white/5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                  No suspicious patterns detected.
                </div>
              )}
            </div>

            {/* Transaction History Section */}
            <div>
              <h5 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-3">Transaction History</h5>
              <div className="space-y-2">
                {transactions
                  .filter(t => t.sender_id === selectedNode || t.receiver_id === selectedNode)
                  .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                  .map(t => {
                    const isSender = t.sender_id === selectedNode;
                    return (
                      <div key={t.transaction_id} className="flex items-center justify-between text-xs p-2 hover:bg-white/5 rounded border border-transparent hover:border-white/5 transition-colors group">
                        <div className="flex items-center gap-3">
                          <div className={`w-1.5 h-1.5 rounded-full ${isSender ? 'bg-red-500' : 'bg-emerald-500'}`}></div>
                          <div>
                            <div className="text-zinc-300 font-mono">
                              {isSender ? `→ ${t.receiver_id}` : `← ${t.sender_id}`}
                            </div>
                            <div className="text-[10px] text-zinc-600 group-hover:text-zinc-500">
                              {new Date(t.timestamp).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono text-right">
                          <div className={isSender ? 'text-zinc-400' : 'text-emerald-400'}>
                            {isSender ? '-' : '+'}${t.amount.toLocaleString()}
                          </div>
                          <div className="text-[10px] text-zinc-700 group-hover:text-zinc-600">
                            {t.transaction_id}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
