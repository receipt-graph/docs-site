---
title: Components
sidebar_position: 4
description: Provider-side, agent-side, and backend components used by ReceiptGraph.
---

# Components

ReceiptGraph is intentionally composable. Providers can install `@receipt-graph/provider-middleware` for full-fidelity receipts. Agents can install `@receipt-graph/agent-collector` for compatibility with existing providers. The ReceiptGraph service accepts evidence from both.

For package install commands and starter snippets, see [Package Usage](./package-usage.md).

## Provider-Side Components

| Component | Required? | Purpose |
| --- | --- | --- |
| Existing paid route | Required | The business handler that returns the paid result. ReceiptGraph does not replace it. |
| x402 middleware/resource server | Required for x402 provider path | Owns x402 payment verification and settlement. |
| `receiptGraphProvider(...)` from `@receipt-graph/provider-middleware` | Required for provider observations | Hono middleware that observes challenge, paid retry, and delivery. |
| `receiptGraphProviderArtifacts(...)` from `@receipt-graph/provider-middleware` | Required when recording settlement | Returns both middleware and `onSettled(txHash)` for the x402 settlement hook. |
| `paymentAccept` config | Optional but important | Static x402 accept metadata used to correlate paid retries that do not carry a fresh challenge. |
| `onSettled(txHash)` | Optional but required for synchronous settlement | Posts settlement to ReceiptGraph and optionally triggers verification. |
| `verifySettlement` | Optional, defaults to `true` | Asks ReceiptGraph to verify settlement after `txHash` is available. Set `false` to defer verification. |
| `emitMode` | Optional, defaults to `best_effort` | Controls whether ReceiptGraph write failures block the paid route. |
| `onError` | Optional | Receives observation or emit failures for logs/metrics. |

Provider install order matters:

```text
ReceiptGraph provider middleware
  -> x402 payment middleware
  -> business handler
```

This lets ReceiptGraph see the unpaid `402`, the paid retry, the settlement callback, and the final response.

## Agent-Side Components

| Component | Required? | Purpose |
| --- | --- | --- |
| `receiptGraphAgentCollector(fetch, config)` from `@receipt-graph/agent-collector` | Required for generic x402 agent observations | Returns a wrapped `fetch` and a `settle(txHash, receiptId)` helper. |
| `receiptGraphAgentFetch(fetch, config)` from `@receipt-graph/agent-collector` | Optional simpler wrapper | Use when settlement is unavailable or will be handled elsewhere. |
| Payment client / `kpass` | Required for paid calls | Obtains payment authorization and executes the paid request. |
| `settle(txHash, receiptId)` | Optional based on client capability | Attaches transaction hash and optionally verifies settlement. |
| `AgentReceiptGraphClient` | Optional lower-level client | Used by Tempo and PayGate adapters when the generic x402 collector does not match the challenge shape. |
| `verifySettlement` | Optional, defaults to `true` for generic x402 | Disable when the settlement network is not supported by the local verifier. |
| `onError` | Optional | Receives failed agent emits without blocking the paid response in `best_effort` mode. |

Agent identity is privacy-preserving. The collector stores `SHA-256(agentId)` and `SHA-256(sessionId)`, not the raw values.

## ReceiptGraph Service Components

| Component | Purpose |
| --- | --- |
| ReceiptGraph service | Accepts lifecycle events and exposes receipt, service, graph, and reputation data. |
| Receipt store | Stores receipts, services, events, verification attempts, agent sessions, and reputation snapshots. |
| Kitescan verifier | Confirms that a transaction paid the expected asset, recipient, and amount. |
| Reconciler | Retries delayed verification, expires stale receipts, and repairs incomplete flows. |
| Dashboard | Optional read-only receipt ledger, receipt detail, service profile, and graph view. |

## Optionality In Practice

The more components participate, the stronger the resulting receipt:

| Installed components | What ReceiptGraph can know |
| --- | --- |
| Provider middleware only, no settlement hook | Payment challenge, provider payment header hash, provider delivery. Trust waits for chain evidence. |
| Provider middleware plus settlement hook | Full provider path: challenge, paid retry, settlement, verification, and delivery. |
| Agent collector only, no `txHash` | Client-observed payment and delivery. Useful for reconciliation but not positively trusted yet. |
| Agent collector plus `txHash` | Agent-observed delivery plus chain verification. Can become `agent_observed`. |
| Provider middleware plus agent collector | Both sides can contribute. Matching response hashes after chain verification can become `corroborated`. |
| Tempo or PayGate adapter | Agent-observed catalog receipts. Trust depends on whether settlement verification is enabled for that network. |
