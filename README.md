# 🛡️ FraudGuard v2.0

<div align="center">
  
  ### Next-generation financial crime detection system utilizing graph theory to identify circular routing, shell networks, and smurfing patterns in real-time.
  
  [![Live Demo](https://img.shields.io/badge/Live%20Demo-Visit%20Site-blue?style=for-the-badge)](https://fraudgaurd20.vercel.app/)
  
</div>

---

## 🎥 Live Demo URL

**[https://fraudgaurd20.vercel.app/](https://fraudgaurd20.vercel.app/)**

---

## 🛠️ Tech Stack

<table>
<tr>
<td width="50%">

### Frontend
- **Next.js** `15.4.9` - React framework with App Router
- **React** `19.2.1` - UI library
- **TypeScript** `5.9.3` - Type-safe development
- **Tailwind CSS** `4.1.11` - Utility-first styling
- **Recharts** `3.7.0` - Data visualization (pie charts)
- **D3.js** `7.9.0` - Network graph visualization
- **Lucide React** - Icon library

</td>
<td width="50%">

### Data Processing
- **PapaParse** `5.5.3` - CSV parsing and export
- **Custom Graph Algorithms** - DFS, BFS, cycle detection

### Development Tools
- **ESLint** - Code linting
- **PostCSS** - CSS processing

</td>
</tr>
</table>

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

### 1️⃣ Circular Routing Detection (Cycle Detection)

**Algorithm:** Depth-First Search (DFS) with path tracking

#### Approach:
- Iterate through all nodes as potential cycle starting points
- Perform DFS with depth limit (3-8 hops)
- Track visited nodes in current path using a stack
- Detect when a path returns to the starting node
- Normalize cycle signatures to avoid duplicates

#### Complexity Analysis:

| Metric | Complexity | Description |
|--------|-----------|-------------|
| **Time** | `O(V × (V + E))` | V = vertices, E = edges |
| | • Outer loop: `O(V)` | For each starting node |
| | • Inner DFS: `O(V + E)` | Per node traversal |
| **Space** | `O(V)` | Recursion stack and visited set |

#### Code Implementation:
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

### 2️⃣ Layered Shell Network Detection

**Algorithm:** Path finding with shell account filtering

#### Approach:
- Identify "shell" accounts (low transaction volume ≤ 5)
- Use iterative DFS to find paths through shell accounts
- Require minimum 4 nodes (3 hops) with intermediate nodes being shells
- Track visited paths to avoid duplicates

#### Complexity Analysis:

| Metric | Complexity | Description |
|--------|-----------|-------------|
| **Time** | `O(V × E × L)` | L = max path length (8) |
| | • For each node: `O(V)` | Iterate all vertices |
| | • Explore neighbors: `O(E)` | Check all edges |
| | • Path length: `O(L)` | Maximum depth |
| **Space** | `O(V × L)` | Storing paths |

#### Characteristics:
- ✓ Intermediate accounts have ≤ 5 total transactions
- ✓ Path length: 4-8 nodes
- ✓ Start and end can be non-shell accounts

---

### 3️⃣ Smurfing Detection (Structuring)

**Algorithm:** Sliding window temporal analysis

#### Approach:
- Use 72-hour sliding window
- Track unique senders (fan-in) or receivers (fan-out) per hub
- Flag when ≥ 5 unique counterparties within window
- Separate detection for fan-in and fan-out patterns

#### Complexity Analysis:

| Metric | Complexity | Description |
|--------|-----------|-------------|
| **Time** | `O(T × log T)` | T = transactions |
| | • Sorting: `O(T log T)` | Initial sort by timestamp |
| | • Sliding window: `O(T)` | Amortized O(1) per transaction |
| **Space** | `O(U)` | U = unique accounts in window |

#### Parameters:
- 🕐 **Window size:** 72 hours (259,200,000 ms)
- 🎯 **Threshold:** 5 unique counterparties
- 🔄 **Patterns:** Both fan-in and fan-out detection

---

## 📊 Suspicion Score Methodology

### 👤 Account-Level Scoring

Accounts receive suspicion scores (0-100) based on detected patterns:

| Pattern Type | Base Score | Additional Factors |
|-------------|:----------:|-------------------|
| 🔴 Cycle Detection | **+25** | Per unique cycle |
| 🟠 Layered Shell | **+25** | Per shell network |
| 🟡 Smurfing (Fan-in) | **+25** | Per smurfing group |
| 🟡 Smurfing (Fan-out) | **+25** | Per smurfing group |
| ⚡ High Velocity | **+15** | If >20 transactions |

#### Formula:
```
suspicion_score = min(100, Σ pattern_scores)
```

> **Note:** Accounts sorted by `suspicion_score` in descending order

---

### 🎯 Ring-Level Risk Scoring

Fraud rings receive risk scores (0-100) based on multiple factors:

#### Base Score by Pattern Type
| Pattern | Base Score |
|---------|:----------:|
| 🔴 Circular Routing | **40 points** |
| 🟠 Layered Shell | **35 points** |
| 🟡 Smurfing | **30 points** |

#### Size Factor (up to 30 points)
```
size_score = min(30, member_count × 2)
```

#### Volume Factor (up to 20 points)
| Total Volume | Score |
|-------------|:-----:|
| > $100,000 | **+20** |
| > $50,000 | **+15** |
| > $10,000 | **+10** |
| > $1,000 | **+5** |

#### Final Formula:
```
risk_score = min(100, base_score + size_score + volume_score)
```

#### Risk Levels:
- 🔴 **High Risk:** 75-100 (Red)
- 🟠 **Medium Risk:** 50-74 (Orange)
- 🟡 **Low Risk:** 0-49 (Yellow)

---

## 📥 Installation & Setup

### Prerequisites
- **Node.js** 20.x or higher
- **npm** or **yarn**

### Quick Start

#### 1️⃣ Clone Repository
```bash
git clone https://github.com/sujal-y/FraudGuard.git
cd FraudGuard
```

#### 2️⃣ Install Dependencies
```bash
npm install
```

#### 3️⃣ Run Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

#### 4️⃣ Build for Production
```bash
npm run build
npm start
```

---

## 📖 Usage Instructions

### 1️⃣ Upload Transaction Data

**Required CSV Format:**
```csv
transaction_id,sender_id,receiver_id,amount,timestamp
TXN_001,ACC_00123,ACC_00456,1500.00,2024-01-15T10:30:00Z
TXN_002,ACC_00456,ACC_00789,1450.00,2024-01-15T11:45:00Z
```

**Field Requirements:**

| Field | Type | Description |
|-------|------|-------------|
| `transaction_id` | String | Unique identifier |
| `sender_id` | String | Sender account ID |
| `receiver_id` | String | Receiver account ID |
| `amount` | Number | Transaction amount |
| `timestamp` | String | ISO 8601 format |

---

### 2️⃣ View Analysis Results

After upload, the system displays:

- 📊 **Stats Panel:** Total transactions, accounts, fraud rings, risk volume
- 🕸️ **Network Graph:** Interactive D3.js visualization of transaction flows
- 📈 **Fraud Distribution Chart:** Pie chart showing pattern distribution
- 📋 **Fraud Ring Table:** Detailed table with all detected rings

---

### 3️⃣ Download Reports

#### JSON Format:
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

#### CSV Format:
Ring ID, Pattern Type, Member Count, Risk Score, Member Account IDs

---

### 4️⃣ Filter Results

Use filter buttons to view specific pattern types:

| Filter | Description |
|--------|-------------|
| **All** | Show all detected rings |
| **Circular** | Circular routing patterns only |
| **Layered** | Shell network patterns only |
| **Smurfing** | Structuring patterns only |

---

## ⚠️ Known Limitations

### ⚡ Performance Constraints
- **Large Datasets:** Analysis time increases significantly with >100,000 transactions
- **Memory Usage:** Graph structures require O(V + E) memory
- **Browser Rendering:** Network graphs with >1,000 nodes may lag

### 🔍 Algorithm Limitations
- **False Positives:** Legitimate business patterns may trigger alerts
- **Cycle Depth:** Limited to 8 hops to prevent exponential complexity
- **Shell Definition:** Fixed threshold (≤5 transactions) may miss sophisticated shells
- **Temporal Window:** 72-hour window may miss slower smurfing operations

### 📁 Data Requirements
- **CSV Format Only:** No support for JSON, XML, or database connections
- **Timestamp Format:** Requires ISO 8601 format
- **No Real-time:** Batch processing only, no streaming analysis

### 🚫 Detection Gaps
- **Cross-border Patterns:** No currency conversion or jurisdiction analysis
- **Behavioral Analysis:** No machine learning or anomaly detection
- **Historical Context:** No comparison with historical patterns
- **Entity Resolution:** No account deduplication or entity linking

---

## 👥 Team NULL Pointers

> Built at **RIFT '26 Hackathon** (2,200+ offline participants) — Bank Fraud Detection Track.

<div align="center">
| Name | 
|:----:|
| **Sujal Y** |
| **Aravind Dishad** |
| **Bhargav Pyla** |
| **Nihaal Surendra Raju**| 

</div>

---

<div align="center">



[![Next.js](https://img.shields.io/badge/Next.js-15.4.9-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2.1-blue?style=flat-square&logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.1.11-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)

</div>
