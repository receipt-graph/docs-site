---
title: Receipt Workflow
sidebar_position: 1
description: High-level ReceiptGraph workflow from paid request to verified receipt and reputation input.
---

# Receipt Workflow

ReceiptGraph turns a paid agent call into a receipt that can be inspected later. The receipt answers four questions:

- Who was expected to be paid?
- What resource was purchased?
- Did money move on-chain?
- Did the service return a result?

The happy path is:

```text
agent request
  -> provider payment challenge
  -> ReceiptGraph pending receipt
  -> paid retry / payment evidence
  -> settlement transaction hash
  -> chain verification
  -> delivery evidence
  -> service reputation inputs
```

```mermaid
flowchart LR
  user[User]
  agent[Agent]
  provider[Provider]
  protocol[Payment protocol]
  passport[Kite Passport / payment client]
  receiptGraph[ReceiptGraph service]
  verifier[Kitescan verifier]
  chain[(Chain / Kitescan)]
  reputation[Service reputation]

  user -->|approves spending session| passport
  agent -->|requests paid resource| provider
  provider -->|payment challenge| protocol
  protocol -->|payment requirements| receiptGraph
  agent -->|payment authorization| passport
  passport -->|paid retry / payment evidence| provider
  provider -->|payment_seen + delivery evidence| receiptGraph
  protocol -->|txHash after settlement| receiptGraph
  receiptGraph -->|verify expected asset, recipient, amount| verifier
  verifier -->|transaction + token transfers| chain
  chain -->|settlement proof| verifier
  verifier -->|verified or failed| receiptGraph
  receiptGraph -->|trusted receipt inputs| reputation
```

## Canonical x402 Provider Flow

This is the highest-fidelity path because the provider participates directly.

1. The agent calls a paid provider endpoint.
2. The provider returns `402 Payment Required` with a standard x402 `PAYMENT-REQUIRED` header.
3. `@receipt-graph/provider-middleware` decodes the payment requirements and creates a `pending` ReceiptGraph row.
4. The agent retries the same request with `payment-signature`.
5. `@receipt-graph/provider-middleware` hashes the payment header and records `payment_seen`.
6. The x402 resource server settles payment and calls the provider settlement hook with `txHash`.
7. ReceiptGraph records settlement and verifies the token transfer with Kitescan.
8. `@receipt-graph/provider-middleware` records the final HTTP status, latency, and response body hash as delivery evidence.
9. ReceiptGraph derives the receipt trust level and updates service reputation inputs.

The clean state transition is:

```text
pending
  -> payment_seen
  -> settlement_submitted
  -> settled
  -> verified
  -> delivered
```

## Agent-Observed Flow

The agent-observed path works when the provider has not installed ReceiptGraph middleware. The agent wraps its HTTP client with `@receipt-graph/agent-collector` and records what it can see through its own TLS-terminated request/response path.

1. The wrapped agent fetch sees the initial payment challenge.
2. It creates a `pending` receipt with `source: "agent"`.
3. The paid retry records a hash of the outbound payment header or payment evidence.
4. The paid response records agent-observed delivery status, latency, and response hash.
5. If the payment client exposes a `txHash`, the collector records settlement and asks ReceiptGraph to verify it.
6. If no `txHash` is available, the receipt keeps enough payment metadata for later reconciliation.

Agent-observed receipts are useful, but they do not become `provider_verified` unless the provider also contributes delivery evidence.

## Catalog Protocol Flow

Some Kite catalog services do not use the exact x402 header shape that the generic collector observes. The demo clients handle those as agent-observed adapters:

- Tempo services expose a `WWW-Authenticate: Payment` challenge.
- PayGate services expose a `401 payer_auth_required` challenge.
- `kpass agent:session execute` performs the payment and may return a paid response plus payment evidence.
- The agent-side client converts that evidence into the same ReceiptGraph lifecycle events.

These paths use the ReceiptGraph schema and trust model, but settlement verification is disabled by default unless the verifier supports the advertised network.

## Failure And Recovery States

ReceiptGraph keeps intermediate and terminal states explicit:

| Status | Meaning |
| --- | --- |
| `pending` | A payment challenge was observed and a deterministic receipt id was created. |
| `payment_seen` | A paid retry or payment evidence was observed. |
| `settlement_submitted` | A provider/facilitator/reconciler path submitted settlement evidence. |
| `settled` | A transaction hash is attached to the receipt. |
| `verified` | Chain verification matched the expected asset, recipient, and amount. |
| `delivered` | The paid service returned a successful response. |
| `verification_failed` | Chain verification reached a terminal mismatch or failed transaction. |
| `delivery_failed` | The paid service returned a non-2xx response after payment. |
| `expired` | A pending receipt aged out without enough evidence. |
| `duplicate` | Idempotency detected a duplicate terminal receipt identity. |

Delivery can arrive before settlement in agent-observed flows. ReceiptGraph keeps the useful delivery evidence and lets Kitescan or the reconciler enrich the receipt later.

## Privacy Boundary

ReceiptGraph does not store raw prompts, raw payment authorization headers, or raw provider responses by default. It stores hashes and safe metadata:

- `requestHash` from method and canonical URL.
- `paymentHeaderHash` from payment evidence.
- `requestBodyHash` and response body hashes when available.
- `agentIdHash` and `sessionIdHash`.
- Public payment terms such as network, asset, amount, recipient, merchant name, and resource URL.

This lets the system correlate and audit payments without turning ReceiptGraph into a payload log.
