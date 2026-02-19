import { Transaction, FraudRing, NodeStats, AnalysisResult, SuspiciousAccount } from './types';

// Helper to parse date
const parseDate = (ts: string) => new Date(ts);

export class FraudDetector {
  private transactions: Transaction[];
  private adjList: Map<string, Transaction[]>; // Outgoing edges
  private revAdjList: Map<string, Transaction[]>; // Incoming edges
  private nodeStats: Map<string, NodeStats>;

  constructor(transactions: Transaction[]) {
    this.transactions = transactions.map(t => ({
      ...t,
      dateObj: parseDate(t.timestamp)
    }));
    this.adjList = new Map();
    this.revAdjList = new Map();
    this.nodeStats = new Map();
    this.buildGraph();
  }

  private buildGraph() {
    for (const tx of this.transactions) {
      // Adjacency List (Sender -> Receiver)
      if (!this.adjList.has(tx.sender_id)) this.adjList.set(tx.sender_id, []);
      this.adjList.get(tx.sender_id)!.push(tx);

      // Reverse Adjacency List (Receiver -> Sender)
      if (!this.revAdjList.has(tx.receiver_id)) this.revAdjList.set(tx.receiver_id, []);
      this.revAdjList.get(tx.receiver_id)!.push(tx);

      // Stats init
      this.initNodeStat(tx.sender_id);
      this.initNodeStat(tx.receiver_id);

      // Update Stats
      const senderStats = this.nodeStats.get(tx.sender_id)!;
      senderStats.outDegree++;
      senderStats.totalTransactions++;
      senderStats.uniqueReceivers.add(tx.receiver_id);
      senderStats.timestamps.push(tx.dateObj!);

      const receiverStats = this.nodeStats.get(tx.receiver_id)!;
      receiverStats.inDegree++;
      receiverStats.totalTransactions++;
      receiverStats.uniqueSenders.add(tx.sender_id);
      receiverStats.timestamps.push(tx.dateObj!);
    }

    // Sort timestamps for each node
    for (const stats of this.nodeStats.values()) {
      stats.timestamps.sort((a, b) => a.getTime() - b.getTime());
    }
  }

  private initNodeStat(nodeId: string) {
    if (!this.nodeStats.has(nodeId)) {
      this.nodeStats.set(nodeId, {
        inDegree: 0,
        outDegree: 0,
        totalTransactions: 0,
        uniqueSenders: new Set(),
        uniqueReceivers: new Set(),
        timestamps: []
      });
    }
  }

  public analyze(): AnalysisResult {
    const rings: FraudRing[] = [];
    const suspiciousMap = new Map<string, SuspiciousAccount>();

    // 1. Circular Fund Routing
    const cycles = this.detectCycles();
    cycles.forEach((cycle, idx) => {
      const ringId = `CYCLE-${idx + 1}`;
      rings.push({
        ring_id: ringId,
        member_accounts: cycle,
        pattern_type: 'Circular Routing',
        details: `Cycle of length ${cycle.length}: ${cycle.join(' -> ')}`
      });
      this.updateSuspiciousMap(suspiciousMap, cycle, ringId, 'Circular Routing');
    });

    // 2. Layered Shell Networks
    const shells = this.detectShellNetworks();
    shells.forEach((path, idx) => {
      const ringId = `SHELL-${idx + 1}`;
      rings.push({
        ring_id: ringId,
        member_accounts: path,
        pattern_type: 'Layered Shell',
        details: `Shell path: ${path.join(' -> ')}`
      });
      this.updateSuspiciousMap(suspiciousMap, path, ringId, 'Layered Shell');
    });

    // 3. Smurfing
    const smurfs = this.detectSmurfing();
    smurfs.forEach((group, idx) => {
      const ringId = `SMURF-${idx + 1}`;
      rings.push({
        ring_id: ringId,
        member_accounts: group.members,
        pattern_type: group.type,
        details: `${group.type}: ${group.hub} connected to ${group.members.length - 1} others`
      });
      this.updateSuspiciousMap(suspiciousMap, group.members, ringId, group.type);
    });

    // Calculate stats
    const flaggedAccounts = new Set<string>();
    let flaggedValue = 0;
    
    // Naive flagged value calculation: sum of all transactions involving flagged accounts
    // A better metric might be specific to the fraud pattern, but this is a good proxy.
    const suspiciousIds = new Set(suspiciousMap.keys());
    for (const tx of this.transactions) {
        if (suspiciousIds.has(tx.sender_id) || suspiciousIds.has(tx.receiver_id)) {
            flaggedValue += tx.amount;
        }
    }

    return {
      rings,
      suspicious_accounts: Array.from(suspiciousMap.values()),
      graph_stats: {
        total_transactions: this.transactions.length,
        total_accounts: this.nodeStats.size,
        flagged_accounts: suspiciousMap.size,
        flagged_value: flaggedValue
      }
    };
  }

  private updateSuspiciousMap(
    map: Map<string, SuspiciousAccount>,
    accounts: string[],
    ringId: string,
    pattern: string
  ) {
    for (const acc of accounts) {
      if (!map.has(acc)) {
        map.set(acc, {
          account_id: acc,
          detected_patterns: [],
          ring_ids: [],
          risk_score: 0
        });
      }
      const record = map.get(acc)!;
      if (!record.detected_patterns.includes(pattern)) {
        record.detected_patterns.push(pattern);
        record.risk_score += 25; // Arbitrary score increment
      }
      if (!record.ring_ids.includes(ringId)) {
        record.ring_ids.push(ringId);
      }
    }
  }

  // --- Detection Algorithms ---

  // 1. Cycles (DFS)
  private detectCycles(): string[][] {
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const path: string[] = [];

    const dfs = (node: string, startNode: string, depth: number) => {
      visited.add(node);
      recursionStack.add(node);
      path.push(node);

      const neighbors = this.adjList.get(node) || [];
      for (const tx of neighbors) {
        const neighbor = tx.receiver_id;
        
        if (neighbor === startNode && depth >= 3 && depth <= 5) {
           // Found a cycle back to start
           cycles.push([...path]);
        } else if (!visited.has(neighbor) && depth < 5) {
           dfs(neighbor, startNode, depth + 1);
        }
      }

      recursionStack.delete(node);
      path.pop();
      // We don't remove from visited here because we want to avoid re-scanning nodes for the same cycle
      // However, for finding ALL cycles, this standard DFS needs modification to find cycles starting from other nodes
      // For this simplified version, we clear visited for each start node in the main loop loop
    };

    // To find all cycles properly without duplicates is complex. 
    // We will use a simplified approach: iterate all nodes, run DFS limited depth.
    // To avoid duplicates (A-B-C vs B-C-A), we can enforce startNode is the 'smallest' string or just dedup later.
    // Given the constraints, we'll just run DFS from each node and dedup results.
    
    const nodes = Array.from(this.nodeStats.keys());
    const foundCycleSignatures = new Set<string>();

    for (const node of nodes) {
        // Reset for each start node to find cycles starting here
        // Note: This is computationally expensive O(V * (V+E)) roughly, but depth is limited to 5.
        const localPath: string[] = [];
        const localStack = new Set<string>();
        
        const localDfs = (curr: string, d: number) => {
            localStack.add(curr);
            localPath.push(curr);

            const neighbors = this.adjList.get(curr) || [];
            for (const tx of neighbors) {
                const next = tx.receiver_id;
                if (next === node && d >= 3 && d <= 5) {
                    // Cycle found
                    const cycle = [...localPath];
                    // Normalize to dedup: find min element index, rotate
                    // Actually, just sorting the members is enough to check if we found this SET of members as a cycle?
                    // No, direction matters. A->B->C is different from A->C->B.
                    // But A->B->C is same ring as B->C->A.
                    // We can create a signature by rotating the array so the lexicographically smallest is first.
                    const minNode = cycle.reduce((min, n) => n < min ? n : min, cycle[0]);
                    const minIdx = cycle.indexOf(minNode);
                    const rotated = [...cycle.slice(minIdx), ...cycle.slice(0, minIdx)];
                    const sig = rotated.join('->');
                    
                    if (!foundCycleSignatures.has(sig)) {
                        foundCycleSignatures.add(sig);
                        cycles.push(cycle);
                    }
                } else if (!localStack.has(next) && d < 5) {
                    localDfs(next, d + 1);
                }
            }
            localStack.delete(curr);
            localPath.pop();
        };

        localDfs(node, 1);
    }

    return cycles;
  }

  // 2. Layered Shell Networks
  // Path of length >= 3 where intermediate nodes have low total degree (<= 3)
  private detectShellNetworks(): string[][] {
    const shells: string[][] = [];
    // We look for chains: Source -> Shell1 -> Shell2 -> ... -> ShellN -> Destination
    // Shell nodes: total transactions <= 3 (or strictly defined as in-degree + out-degree <= 3)
    
    // Strategy: Find all nodes that qualify as "Shells".
    // Then find connected components or paths of these shells.
    
    const isShell = (id: string) => {
        const s = this.nodeStats.get(id);
        return s && s.totalTransactions <= 3; // Strict shell definition
    };

    const shellNodes = Array.from(this.nodeStats.keys()).filter(isShell);
    const shellSet = new Set(shellNodes);
    
    // We want paths of at least 3 hops (A -> S1 -> S2 -> B) implies at least 2 intermediates?
    // Prompt says: "Directed paths of 3 or more hops. Intermediate accounts must have only 2-3 total transactions."
    // 3 hops: A -> B -> C -> D. Intermediates: B, C.
    
    // We can iterate over all edges. If receiver is a shell, start tracing.
    
    const visitedPaths = new Set<string>();

    for (const startNode of this.nodeStats.keys()) {
        // We only start DFS if the startNode is NOT a shell (the source of funds)
        // Or should we allow shells to start? Usually money comes from a non-shell victim/source.
        // Let's assume start can be anything, but we look for the pattern.
        
        const stack: {node: string, path: string[]}[] = [{node: startNode, path: [startNode]}];
        
        // Limited BFS/DFS
        while (stack.length > 0) {
            const {node, path} = stack.pop()!;
            
            // If path length >= 4 (3 hops), check if it matches pattern
            if (path.length >= 4) {
                // Check intermediates
                const intermediates = path.slice(1, path.length - 1);
                const allShells = intermediates.every(mid => isShell(mid));
                
                if (allShells) {
                    const sig = path.join('->');
                    if (!visitedPaths.has(sig)) {
                        visitedPaths.add(sig);
                        shells.push(path);
                    }
                }
            }
            
            // Stop if too long to prevent explosion
            if (path.length >= 6) continue;

            const neighbors = this.adjList.get(node) || [];
            for (const tx of neighbors) {
                const next = tx.receiver_id;
                // Avoid loops in path
                if (!path.includes(next)) {
                    // Optimization: Only continue if 'next' is a shell, OR if we are ending the chain.
                    // If 'next' is NOT a shell, it must be the end of the chain.
                    // If 'next' IS a shell, we can continue.
                    
                    const nextIsShell = isShell(next);
                    
                    // If we are just starting (path len 1), next MUST be shell to start a shell chain
                    if (path.length === 1 && !nextIsShell) continue;
                    
                    // If we are in the middle, and next is NOT shell, this terminates the chain (potential valid path)
                    // If next IS shell, we extend.
                    
                    if (nextIsShell) {
                        stack.push({node: next, path: [...path, next]});
                    } else {
                        // Terminating at a non-shell node.
                        // Check if we have enough hops (>= 3 hops means 4 nodes total)
                        const newPath = [...path, next];
                        if (newPath.length >= 4) {
                             const intermediates = newPath.slice(1, newPath.length - 1);
                             if (intermediates.every(mid => isShell(mid))) {
                                 const sig = newPath.join('->');
                                 if (!visitedPaths.has(sig)) {
                                     visitedPaths.add(sig);
                                     shells.push(newPath);
                                 }
                             }
                        }
                    }
                }
            }
        }
    }

    return shells;
  }

  // 3. Smurfing
  // Fan-in: 10+ unique senders -> 1 receiver within 72h
  // Fan-out: 1 sender -> 10+ unique receivers within 72h
  private detectSmurfing(): {type: 'Smurfing (Fan-in)' | 'Smurfing (Fan-out)', hub: string, members: string[]}[] {
    const results: {type: 'Smurfing (Fan-in)' | 'Smurfing (Fan-out)', hub: string, members: string[]}[] = [];
    const WINDOW_MS = 72 * 60 * 60 * 1000;

    // Fan-in
    for (const [receiver, txs] of this.revAdjList.entries()) {
        // Sort by time
        txs.sort((a, b) => a.dateObj!.getTime() - b.dateObj!.getTime());
        
        // Sliding window
        let left = 0;
        const uniqueSendersInWindow = new Map<string, number>(); // senderId -> count in window

        for (let right = 0; right < txs.length; right++) {
            const rightTx = txs[right];
            const rightTime = rightTx.dateObj!.getTime();
            
            // Add right
            uniqueSendersInWindow.set(rightTx.sender_id, (uniqueSendersInWindow.get(rightTx.sender_id) || 0) + 1);

            // Shrink left
            while (rightTime - txs[left].dateObj!.getTime() > WINDOW_MS) {
                const leftTx = txs[left];
                const count = uniqueSendersInWindow.get(leftTx.sender_id)!;
                if (count === 1) uniqueSendersInWindow.delete(leftTx.sender_id);
                else uniqueSendersInWindow.set(leftTx.sender_id, count - 1);
                left++;
            }

            if (uniqueSendersInWindow.size >= 10) {
                // Found Fan-in
                // Collect all involved
                const members = Array.from(uniqueSendersInWindow.keys());
                members.push(receiver);
                
                // Check if already reported? (Simplification: just report)
                // To avoid spamming, we might want to check if this hub was already reported for this window
                // For now, we'll push and maybe dedup later or just allow multiple hits
                // Let's just push unique hubs
                if (!results.find(r => r.hub === receiver && r.type === 'Smurfing (Fan-in)')) {
                     results.push({
                        type: 'Smurfing (Fan-in)',
                        hub: receiver,
                        members: members
                    });
                }
            }
        }
    }

    // Fan-out
    for (const [sender, txs] of this.adjList.entries()) {
        txs.sort((a, b) => a.dateObj!.getTime() - b.dateObj!.getTime());
        
        let left = 0;
        const uniqueReceiversInWindow = new Map<string, number>();

        for (let right = 0; right < txs.length; right++) {
            const rightTx = txs[right];
            const rightTime = rightTx.dateObj!.getTime();
            
            uniqueReceiversInWindow.set(rightTx.receiver_id, (uniqueReceiversInWindow.get(rightTx.receiver_id) || 0) + 1);

            while (rightTime - txs[left].dateObj!.getTime() > WINDOW_MS) {
                const leftTx = txs[left];
                const count = uniqueReceiversInWindow.get(leftTx.receiver_id)!;
                if (count === 1) uniqueReceiversInWindow.delete(leftTx.receiver_id);
                else uniqueReceiversInWindow.set(leftTx.receiver_id, count - 1);
                left++;
            }

            if (uniqueReceiversInWindow.size >= 10) {
                const members = Array.from(uniqueReceiversInWindow.keys());
                members.push(sender);
                
                if (!results.find(r => r.hub === sender && r.type === 'Smurfing (Fan-out)')) {
                     results.push({
                        type: 'Smurfing (Fan-out)',
                        hub: sender,
                        members: members
                    });
                }
            }
        }
    }

    return results;
  }
}
