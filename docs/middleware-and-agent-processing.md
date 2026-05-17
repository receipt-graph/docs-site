---
title: Processing Details
sidebar_position: 5
description: How provider middleware and agent collectors process information based on installed components.
---

# Processing Details

ReceiptGraph processing is evidence-driven. The same paid call can produce different receipt projections depending on which components are installed and which protocol is used.

## Provider Middleware Processing

`@receipt-graph/provider-middleware` wraps the route stack. It observes without taking over x402 authorization.

### Unpaid Challenge

When the downstream x402 middleware returns `402`, ReceiptGraph:

1. Reads the `PAYMENT-REQUIRED` header.
2. Decodes the x402 payment requirements.
3. Selects the accept row used for this route.
4. Computes:
   - canonical requested URL
   - `requestHash`
   - minute-bucket timestamp
   - deterministic `receiptId`
5. Emits a pending receipt with `source: "provider"`.
6. Adds `X-Receipt-Id` to the response when the pending emit succeeds.

### Paid Retry

When the request includes `payment-signature`, ReceiptGraph:

1. Uses configured `paymentAccept` metadata to recompute the same `receiptId`.
2. Stores `receiptId` and expected settlement fields in request-local storage.
3. Hashes the raw payment header as `paymentHeaderHash`.
4. Emits provider payment-seen evidence for the receipt.

`paymentAccept` is optional in config, but paid retries usually need it. The paid retry does not include the earlier `PAYMENT-REQUIRED` header, so the middleware needs a static copy of the accept metadata to correlate the retry to the pending receipt.

### Settlement

When `receiptGraphProviderArtifacts(...)` is used, the provider passes `onSettled(txHash)` into the x402 resource server settlement hook.

If `verifySettlement` is true, `onSettled`:

1. Emits settlement evidence for the receipt.
2. Asks ReceiptGraph to verify settlement with:
   - expected recipient
   - expected asset
   - expected amount
   - transaction hash

If `verifySettlement` is false, ReceiptGraph records settlement and lets the reconciler or another process verify later.

### Delivery

After the business handler returns, the middleware:

1. Measures latency from route entry.
2. Clones and hashes the response body when possible.
3. Emits delivery evidence for the receipt.
4. Treats 2xx as `delivered` and non-2xx as `delivery_failed`.
5. Rebuilds the response with `X-Receipt-Id` so reading the clone does not consume the original body stream.

## Agent Collector Processing

`@receipt-graph/agent-collector` provides the generic wrapped `fetch`. It observes the x402 client perspective.

### First Request

For an unpaid x402 response, the collector:

1. Computes a correlation key from method plus canonical URL.
2. Computes `requestHash` and minute timestamp bucket.
3. Reads `PAYMENT-REQUIRED` from the response.
4. Builds the same deterministic `receiptId` as the provider path.
5. Posts `pending` with `source: "agent"`.
6. Stores expected settlement fields in memory for a later `settle(...)` call.

### Paid Retry

When the wrapped fetch sees an outbound `payment-signature`, the collector:

1. Looks up the pending call by method and URL.
2. Posts `payment_seen` with the raw payment header hash.
3. Sends the paid request.
4. Hashes the response body as observed by the client.
5. Posts `delivery` with HTTP status and latency.

The delivery hash is not provider-signed. It is evidence about what the agent received, not evidence about what the provider internally served.

### Settlement

If the payment client exposes a transaction hash, the agent calls:

```ts
await collector.settle(txHash, receiptId);
```

The collector emits settlement and, when expected payment fields are still available, asks ReceiptGraph to verify settlement.

If the transaction hash never becomes available, the receipt still contains:

- recipient
- asset
- amount
- network
- requested URL
- payment evidence hash
- agent and session hashes

Those fields are enough for a future reconciler to search for a matching transfer.

## Tempo Processing

Tempo does not use the x402 `PAYMENT-REQUIRED` header. The demo adapter handles it explicitly:

1. Probe the service and expect `402`.
2. Parse `WWW-Authenticate: Payment`.
3. Decode the embedded Tempo payment request.
4. Create a pending receipt with `scheme: "tempo"` and `x402Version: 0`.
5. Use Passport to execute payment.
6. Record payment and delivery evidence from the paid response or payment signature path.
7. Skip settlement verification unless enabled for the Tempo network.

## PayGate Processing

PayGate starts with a `401 payer_auth_required` response. The adapter flow is:

1. Probe the service and parse the PayGate auth challenge.
2. Use `kpass agent:session execute` to run the paid call.
3. Extract network, asset, amount, recipient, transaction, and paid response metadata from the `kpass` envelope where available.
4. Fill missing fields from configured fallbacks.
5. Create a pending receipt with `scheme: "paygate"` and `x402Version: 0`.
6. Hash payment evidence and post `payment_seen`.
7. Hash the paid response and post `delivery`.
8. Emit settlement if `kpass` returned `txHash`; verify only when the local verifier supports that chain.

## How Components Change The Projection

| Available information | Receipt behavior |
| --- | --- |
| Challenge only | Creates `pending`; no payment or delivery claims yet. |
| Payment evidence only | Moves to `payment_seen`; no chain proof yet. |
| Delivery before settlement | Records delivery, usually without a positive trust level until Kitescan verifies payment. |
| Settlement without delivery | Can verify chain payment and become `chain_only`. |
| Provider payment plus provider delivery plus chain proof | Can become `provider_verified`. |
| Agent payment plus agent delivery plus chain proof | Can become `agent_observed`. |
| Provider and agent delivery hashes match plus chain proof | Can become `corroborated`. |
| Conflicting source data | Sets `dataConflict`; normal participants can no longer advance the receipt. |
