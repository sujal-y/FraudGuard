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

    // We'll use a simplified approach: iterate all nodes, run DFS limited depth.
    const nodes = Array.from(this.nodeStats.keys());
    const foundCycleSignatures = new Set<string>();

    for (const node of nodes) {
        const localPath: string[] = [];
        const localStack = new Set<string>();
        
        const localDfs = (curr: string, d: number) => {
            localStack.add(curr);
            localPath.push(curr);

            const neighbors = this.adjList.get(curr) || [];
            for (const tx of neighbors) {
                const next = tx.receiver_id;
                // Increased depth limit to 8 to catch larger rings
                if (next === node && d >= 3 && d <= 8) {
                    const cycle = [...localPath];
                    // Normalize signature
                    const minNode = cycle.reduce((min, n) => n < min ? n : min, cycle[0]);
                    const minIdx = cycle.indexOf(minNode);
                    const rotated = [...cycle.slice(minIdx), ...cycle.slice(0, minIdx)];
                    const sig = rotated.join('->');
                    
                    if (!foundCycleSignatures.has(sig)) {
                        foundCycleSignatures.add(sig);
                        cycles.push(cycle);
                    }
                } else if (!localStack.has(next) && d < 8) {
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
  private detectShellNetworks(): string[][] {
    const shells: string[][] = [];
    
    const isShell = (id: string) => {
        const s = this.nodeStats.get(id);
        // Relaxed shell definition: low volume relative to neighbors, or just absolute low volume
        // Increased threshold to 5 to catch slightly more active shells
        return s && s.totalTransactions <= 5; 
    };

    const visitedPaths = new Set<string>();

    for (const startNode of this.nodeStats.keys()) {
        const stack: {node: string, path: string[]}[] = [{node: startNode, path: [startNode]}];
        
        while (stack.length > 0) {
            const {node, path} = stack.pop()!;
            
            // Check for shell chain pattern (at least 3 hops = 4 nodes)
            if (path.length >= 4) {
                const intermediates = path.slice(1, path.length - 1);
                // Allow 1 non-shell in the middle to be robust? No, stick to strict for now but relaxed definition of isShell
                const allShells = intermediates.every(mid => isShell(mid));
                
                if (allShells) {
                    const sig = path.join('->');
                    if (!visitedPaths.has(sig)) {
                        visitedPaths.add(sig);
                        shells.push(path);
                    }
                }
            }
            
            // Increased max length to 8
            if (path.length >= 8) continue;

            const neighbors = this.adjList.get(node) || [];
            for (const tx of neighbors) {
                const next = tx.receiver_id;
                if (!path.includes(next)) {
                    const nextIsShell = isShell(next);
                    
                    if (path.length === 1 && !nextIsShell) continue;
                    
                    if (nextIsShell) {
                        stack.push({node: next, path: [...path, next]});
                    } else {
                        // Terminating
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
  private detectSmurfing(): {type: 'Smurfing (Fan-in)' | 'Smurfing (Fan-out)', hub: string, members: string[]}[] {
    const results: {type: 'Smurfing (Fan-in)' | 'Smurfing (Fan-out)', hub: string, members: string[]}[] = [];
    const WINDOW_MS = 72 * 60 * 60 * 1000;
    // Lowered threshold to 5 to catch smaller smurfing groups
    const THRESHOLD = 5; 

    // Fan-in
    for (const [receiver, txs] of this.revAdjList.entries()) {
        txs.sort((a, b) => a.dateObj!.getTime() - b.dateObj!.getTime());
        
        let left = 0;
        const uniqueSendersInWindow = new Map<string, number>();

        for (let right = 0; right < txs.length; right++) {
            const rightTx = txs[right];
            const rightTime = rightTx.dateObj!.getTime();
            
            uniqueSendersInWindow.set(rightTx.sender_id, (uniqueSendersInWindow.get(rightTx.sender_id) || 0) + 1);

            while (rightTime - txs[left].dateObj!.getTime() > WINDOW_MS) {
                const leftTx = txs[left];
                const count = uniqueSendersInWindow.get(leftTx.sender_id)!;
                if (count === 1) uniqueSendersInWindow.delete(leftTx.sender_id);
                else uniqueSendersInWindow.set(leftTx.sender_id, count - 1);
                left++;
            }

            if (uniqueSendersInWindow.size >= THRESHOLD) {
                const members = Array.from(uniqueSendersInWindow.keys());
                members.push(receiver);
                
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

            if (uniqueReceiversInWindow.size >= THRESHOLD) {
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
