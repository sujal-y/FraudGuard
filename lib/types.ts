export interface Transaction {
  transaction_id: string;
  sender_id: string;
  receiver_id: string;
  amount: number;
  timestamp: string; // ISO string or similar
  dateObj?: Date; // Parsed date for easier calc
}

export interface NodeStats {
  inDegree: number;
  outDegree: number;
  totalTransactions: number;
  uniqueSenders: Set<string>;
  uniqueReceivers: Set<string>;
  timestamps: Date[];
}

export interface FraudRing {
  ring_id: string;
  member_accounts: string[];
  pattern_type: 'Circular Routing' | 'Layered Shell' | 'Smurfing (Fan-in)' | 'Smurfing (Fan-out)';
  details: string;
  risk_score: number;
}

export interface SuspiciousAccount {
  account_id: string;
  suspicion_score: number;
  detected_patterns: string[];
  ring_id: string;
}

export interface AnalysisResult {
  rings: FraudRing[];
  suspicious_accounts: SuspiciousAccount[];
  graph_stats: {
    total_transactions: number;
    total_accounts: number;
    flagged_accounts: number;
    flagged_value: number;
  };
  processing_time_seconds?: number;
}
