---
title: Supported Protocols
sidebar_position: 3
description: How ReceiptGraph handles x402, Tempo, and PayGate payment flows.
---

# Supported Protocols

ReceiptGraph normalizes several paid-call protocols into the same receipt lifecycle. The protocol determines where payment requirements come from, which component can observe them, and whether on-chain verification is currently supported.

## Support Matrix

| Protocol | Challenge surface | Current integration | Settlement verification | Trust ceiling without provider middleware |
| --- | --- | --- | --- | --- |
| x402 | `402 Payment Required` with `PAYMENT-REQUIRED` header. Paid retry uses `payment-signature`. | `@receipt-graph/provider-middleware` and `@receipt-graph/agent-collector`. | Supported for Kite testnet transactions through Kitescan token-transfer verification. | `agent_observed` after chain verification. |
| Tempo | `WWW-Authenticate: Payment` with `method=tempo` and an encoded request. | Agent-observed catalog adapter in the demo client. | Disabled by default until the local verifier supports the advertised Tempo network. | Usually no positive trust level until settlement verification is enabled. |
| PayGate | `401 payer_auth_required` body with an `auth_challenge`; paid execution via `kpass`. | Agent-observed catalog adapter in the demo client. | Disabled by default until the verifier supports the PayGate settlement chain. | Usually no positive trust level until settlement verification is enabled. |

## x402

x402 is the canonical ReceiptGraph path in this repository.

The provider returns a standard x402 challenge:

```text
HTTP/1.1 402 Payment Required
PAYMENT-REQUIRED: <encoded x402 v2 payment requirements>
```

The decoded requirements provide the receipt identity inputs:

- `x402Version`
- `resource.url`
- `resource.serviceName`
- `accepts[].scheme`
- `accepts[].network`
- `accepts[].amount`
- `accepts[].asset`
- `accepts[].payTo`

The paid retry carries:

```text
payment-signature: <payment authorization>
```

ReceiptGraph hashes the raw header value and never stores the authorization itself.

Provider-side x402 integration through `@receipt-graph/provider-middleware` can reach `provider_verified` because the provider observes all three critical facts: the payment requirement, the paid retry, and the delivered response. Agent-side x402 through `@receipt-graph/agent-collector` can reach `agent_observed` because the client can observe the same HTTP flow but cannot prove what the provider saw internally.

## Tempo

Tempo catalog services can advertise payment through:

```text
WWW-Authenticate: Payment ...
```

The demo adapter decodes the embedded Tempo payment request, derives the ReceiptGraph fields, and records a `pending` receipt with:

- `scheme: "tempo"`
- `x402Version: 0`
- network from the Tempo chain id, defaulting to `eip155:42431` when needed
- asset, amount, and recipient from the encoded challenge

Because the generic x402 collector expects `PAYMENT-REQUIRED`, Tempo is handled by an agent-side adapter rather than the generic collector path.

## PayGate

PayGate catalog services first return a payer-auth challenge:

```text
HTTP/1.1 401 Unauthorized
{
  "status": "payer_auth_required",
  "auth_challenge": { ... }
}
```

The demo PayGate client lets `kpass agent:session execute` complete the PayGate flow. ReceiptGraph records the receipt from the paid execution result:

- `scheme: "paygate"`
- `x402Version: 0`
- request URL as both `resource` and `requestedUrl`
- network, asset, amount, and recipient from `kpass` output plus configured fallbacks
- `publisher_id` as an identity fallback when a recipient wallet is not exposed

The default demo configuration targets BNB Smart Chain and USD1 for the DeltaB PayGate weather service. Settlement verification is disabled by default because the Kitescan verifier is not the authority for that chain.

## One Receipt Shape

All protocol paths emit the same ReceiptGraph lifecycle events: pending, payment seen, settlement, delivery, and settlement verification.

The difference is not the receipt model. The difference is which participant can observe which evidence and whether ReceiptGraph has a chain verifier for the settlement network.
