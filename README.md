# erc8004-gate

A plug-and-play Coinbase AgentKit ActionProvider that gates incoming job requests using ERC-8004 reputation scores.

## How It Works

When an agent calls `gate_check`, the provider:
1. Queries the caller's ERC-8004 feedback via `agent0-sdk`
2. Calculates a 0-100 reputation score
3. Returns `APPROVED` if score ≥ threshold, or a `402` JSON response requiring a bond payment

## Installation

```bash
npm install erc8004-gate
```

## Usage

```typescript
import { ERC8004GateActionProvider } from "erc8004-gate";
import { AgentKit } from "@coinbase/agentkit";

const agentkit = await AgentKit.from({
  walletProvider,
  actionProviders: [
    new ERC8004GateActionProvider({
      minScore: 50,        // callers below this score get 402
      paymentAmount: "1",  // USDC bond amount
      paymentToken: "USDC",
    }),
  ],
});
```

## Score Scale

Feedback values from ERC-8004 (-128 to 127) are mapped to 0-100:
- No feedback → score 0 (always triggers 402)
- Revoked feedback is ignored

## 402 Response Format

```json
{
  "status": 402,
  "reason": "ERC-8004 score too low",
  "callerScore": 23,
  "threshold": 50,
  "paymentRequired": {
    "amount": "1",
    "token": "USDC",
    "description": "Post bond to access this service"
  }
}
```
