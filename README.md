# FraudGuard v2.0

<div align="center">
  <img width="1200" height="475" alt="FraudGuard Banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
  
  **Next-generation financial crime detection system utilizing graph theory to identify circular routing, shell networks, and smurfing patterns in real-time.**
</div>

---

## 🔗 Live Demo

**[View Live Demo](https://ai.studio/apps/9542b7ae-31d0-4df3-bbfb-427b88ef7c8d)**

---

## 🛠️ Tech Stack

### Frontend
- **Next.js 15.4.9** - React framework with App Router
- **React 19.2.1** - UI library
- **TypeScript 5.9.3** - Type-safe development
- **Tailwind CSS 4.1.11** - Utility-first styling
- **Recharts 3.7.0** - Data visualization (pie charts)
- **D3.js 7.9.0** - Network graph visualization
- **Lucide React** - Icon library

### Data Processing
- **PapaParse 5.5.3** - CSV parsing and export
- **Custom Graph Algorithms** - DFS, BFS, cycle detection

### Development Tools
- **ESLint** - Code linting
- **PostCSS** - CSS processing
- **Firebase Tools** - Deployment

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (Next.js)                      │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ File Upload  │  │ Network Graph│  │ Stats Panel  │     │
│  │  Component   │  │  (D3.js)     │  │              │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│  ┌──────────────┐  ┌──────────────┐                       │
│  │ Fraud Table  │  │ Distribution │                       │
│  │              │  │    Chart     │                       │
│  └──────────────┘  └──────────────┘                       │
├─────────────────────────────────────────────────────────────┤
│                   Core Detection Engine                     │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────┐  │
│  │         FraudDetector Class                          │  │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐    │  │
│  │  │   Cycle    │  │   Shell    │  │  Smurfing  │    │  │
│  │  │ Detection  │  │  Network   │  │ Detection  │    │  │
│  │  │   (DFS)    │  │ Detection  │  │  (Window)  │    │  │
│  │  └────────────┘  └────────────┘  └────────────┘    │  │
│  └──────────────────────────────────────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│                    Data Structures                          │
├─────────────────────────────────────────────────────────────┤
│  • Adjacency List (Outgoing edges)                         │
│  • Reverse Adjacency List (Incoming edges)                 │
│  • Node Statistics Map                                      │
│  • Transaction Array                                        │
└─────────────────────────────────────────────────────────────┘
```

---

## 🧮 Algorithm Approach

### 1. Circular Routing Detection (Cycle Detection)

**Algorithm:** Depth-First Search (DFS) with path tracking

**Approach:**
- Iterate through all nodes as potential cycle starting points
- Perform DFS with depth limit (3-8 hops)
- Track visited nodes in current path using a stack
- Detect when a path returns to the starting node
- Normalize cycle signatures to avoid duplicates

**Time Complexity:** O(V × (V + E)) where V = vertices, E = edges
- Outer loop: O(V) for each starting node
- Inner DFS: O(V + E) per node

**Space Complexity:** O(V) for recursion stack and visited set

**Code Implementation:**
```typescript
private detectCycles(): string[][] {
  const cycles: string[][] = [];
  const foundCycleSignatures = new Set<string>();

  for (const node of nodes) {
    const localDfs = (curr: string, depth: number) => {
      if (curr === node && depth >= 3 && depth <= 8) {
        // Cycle found - normalize and store
      }
      // Continue DFS...
    };
    localDfs(node, 1);
  }
  return cycles;
}
```

---

### 2. Layered Shell Network Detection

**Algorithm:** Path finding with shell account filtering

**Approach:**
- Identify "shell" accounts (low transaction volume ≤ 5)
- Use iterative DFS to find paths through shell accounts
- Require minimum 4 nodes (3 hops) with intermediate nodes being shells
- Track visited paths to avoid duplicates

**Time Complexity:** O(V × E × L) where L = max path length (8)
- For each node: O(V)
- Explore neighbors: O(E)
- Path length: O(L)

**Space Complexity:** O(V × L) for storing paths

**Characteristics:**
- Intermediate accounts have ≤ 5 total transactions
- Path length: 4-8 nodes
- Start and end can be non-shell accounts

---

### 3. Smurfing Detection (Structuring)

**Algorithm:** Sliding window temporal analysis

**Approach:**
- Use 72-hour sliding window
- Track unique senders (fan-in) or receivers (fan-out) per hub
- Flag when ≥ 5 unique counterparties within window
- Separate detection for fan-in and fan-out patterns

**Time Complexity:** O(T × log T) where T = transactions
- Sorting transactions: O(T log T)
- Sliding window: O(T) with amortized O(1) per transaction

**Space Complexity:** O(U) where U = unique accounts in window

**Parameters:**
- Window size: 72 hours (259,200,000 ms)
- Threshold: 5 unique counterparties
- Detects both fan-in and fan-out patterns

---

## 📊 Suspicion Score Methodology

### Account-Level Scoring

Accounts receive suspicion scores (0-100) based on detected patterns:

| Pattern Type | Base Score | Additional Factors |
|-------------|------------|-------------------|
| Cycle Detection | +25 | Per unique cycle |
| Layered Shell | +25 | Per shell network |
| Smurfing (Fan-in) | +25 | Per smurfing group |
| Smurfing (Fan-out) | +25 | Per smurfing group |
| High Velocity | +15 | If >20 transactions |

**Formula:**
```
suspicion_score = min(100, Σ pattern_scores)
```

**Sorting:** Accounts sorted by suspicion_score in descending order

---

### Ring-Level Risk Scoring

Fraud rings receive risk scores (0-100) based on multiple factors:

#### Base Score by Pattern Type
- **Circular Routing:** 40 points
- **Layered Shell:** 35 points
- **Smurfing:** 30 points

#### Size Factor (up to 30 points)
```
size_score = min(30, member_count × 2)
```

#### Volume Factor (up to 20 points)
- Total volume > $100,000: +20
- Total volume > $50,000: +15
- Total volume > $10,000: +10
- Total volume > $1,000: +5

**Formula:**
```
risk_score = min(100, base_score + size_score + volume_score)
```

**Risk Levels:**
- 🔴 **High Risk:** 75-100 (Red)
- 🟠 **Medium Risk:** 50-74 (Orange)
- 🟡 **Low Risk:** 0-49 (Yellow)

---

## 📥 Installation & Setup

### Prerequisites
- **Node.js** 20.x or higher
- **npm** or **yarn**

### Step 1: Clone Repository
```bash
git clone <repository-url>
cd fraudguard
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Environment Configuration
Create a `.env.local` file (optional for Gemini API):
```env
GEMINI_API_KEY=your_api_key_here
```

### Step 4: Run Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Step 5: Build for Production
```bash
npm run build
npm start
```

---

## 📖 Usage Instructions

### 1. Upload Transaction Data

**Required CSV Format:**
```csv
transaction_id,sender_id,receiver_id,amount,timestamp
TXN_001,ACC_00123,ACC_00456,1500.00,2024-01-15T10:30:00Z
TXN_002,ACC_00456,ACC_00789,1450.00,2024-01-15T11:45:00Z
```

**Field Requirements:**
- `transaction_id`: Unique identifier (string)
- `sender_id`: Sender account ID (string)
- `receiver_id`: Receiver account ID (string)
- `amount`: Transaction amount (number)
- `timestamp`: ISO 8601 format (string)

### 2. View Analysis Results

After upload, the system displays:
- **Stats Panel:** Total transactions, accounts, fraud rings, risk volume
- **Network Graph:** Interactive D3.js visualization of transaction flows
- **Fraud Distribution Chart:** Pie chart showing pattern distribution
- **Fraud Ring Table:** Detailed table with all detected rings

### 3. Download Reports

**JSON Format:**
```json
{
  "suspicious_accounts": [
    {
      "account_id": "ACC_00123",
      "suspicion_score": 87.5,
      "detected_patterns": ["cycle_length_3", "high_velocity"],
      "ring_id": "RING_001"
    }
  ],
  "fraud_rings": [
    {
      "ring_id": "RING_001",
      "member_accounts": ["ACC_00123", "ACC_00456"],
      "pattern_type": "cycle",
      "risk_score": 95.3
    }
  ],
  "summary": {
    "total_accounts_analyzed": 500,
    "suspicious_accounts_flagged": 15,
    "fraud_rings_detected": 4,
    "processing_time_seconds": 2.3
  }
}
```

**CSV Format:**
- Ring ID, Pattern Type, Member Count, Risk Score, Member Account IDs

### 4. Filter Results

Use filter buttons to view specific pattern types:
- **All** - Show all detected rings
- **Circular** - Circular routing patterns only
- **Layered** - Shell network patterns only
- **Smurfing** - Structuring patterns only

---

## ⚠️ Known Limitations

### Performance Constraints
- **Large Datasets:** Analysis time increases significantly with >100,000 transactions
- **Memory Usage:** Graph structures require O(V + E) memory
- **Browser Rendering:** Network graphs with >1,000 nodes may lag

### Algorithm Limitations
- **False Positives:** Legitimate business patterns may trigger alerts
- **Cycle Depth:** Limited to 8 hops to prevent exponential complexity
- **Shell Definition:** Fixed threshold (≤5 transactions) may miss sophisticated shells
- **Temporal Window:** 72-hour window may miss slower smurfing operations

### Data Requirements
- **CSV Format Only:** No support for JSON, XML, or database connections
- **Timestamp Format:** Requires ISO 8601 format
- **No Real-time:** Batch processing only, no streaming analysis

### Detection Gaps
- **Cross-border Patterns:** No currency conversion or jurisdiction analysis
- **Behavioral Analysis:** No machine learning or anomaly detection
- **Historical Context:** No comparison with historical patterns
- **Entity Resolution:** No account deduplication or entity linking

---

## 👥 Team Members

| Name | Role | Contribution |
|------|------|-------------|
| [Your Name] | Lead Developer | System architecture, algorithm implementation |
| [Team Member 2] | Frontend Developer | UI/UX design, component development |
| [Team Member 3] | Data Scientist | Scoring methodology, algorithm optimization |
| [Team Member 4] | QA Engineer | Testing, documentation |

---

## 📄 License

This project is licensed under the MIT License.

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📞 Support

For questions or issues, please open an issue on GitHub or contact the team.

---

**Built with ❤️ using Next.js and TypeScript**
