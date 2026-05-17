---
title: Participants
sidebar_position: 2
description: Participants in ReceiptGraph and what each one is responsible for.
---

# Participants

ReceiptGraph is a coordination layer. It does not replace the payment protocol, the provider, or the chain explorer. It records evidence from each participant and assigns trust based on which participants contributed.

| Participant | Responsibility | Evidence contributed |
| --- | --- | --- |
| User | Owns the wallet, approves Passport sessions, sets spending limits, and funds the agent. | Session approvals and wallet funding happen outside ReceiptGraph. |
| Agent | Requests paid resources and executes payments through Passport or another x402-compatible client. | Agent id hash, session id hash, requested URL, payment evidence hash, client-observed delivery. |
| Kite Passport / `kpass` | Manages agent registration, spending sessions, and paid execution for catalog services. | Payment signature, paid response envelope, optional `txHash`, payment requirement metadata. |
| Provider | Hosts a paid resource and returns a payment challenge before serving paid output. | Resource URL, merchant name, price, payment recipient, asset, scheme, final response status. |
| Provider middleware (`@receipt-graph/provider-middleware`) | Observes provider-side x402 lifecycle without changing business logic. | Pending receipt, provider `payment_seen`, settlement callback, provider delivery hash and latency. |
| Agent collector (`@receipt-graph/agent-collector`) | Wraps the agent HTTP client for providers that have not installed middleware. | Agent-side pending receipt, payment evidence, delivery hash and latency, optional settlement. |
| Payment protocol layer | Defines the challenge and payment execution mechanics. | x402, Tempo, or PayGate challenge fields and payment evidence. |
| x402 resource server / facilitator | Verifies payment authorization and settles payment for the provider path. | Settlement success and transaction hash through the x402 `onAfterSettle` hook. |
| ReceiptGraph service | Persists receipts, lifecycle events, services, verification attempts, and reputation snapshots. | Canonical receipt state, trust level, integrity fields, reputation inputs. |
| Kitescan / chain explorer | Independent witness that the transfer happened on-chain. | Transaction status, token transfers, payer, recipient, asset, amount, block, timestamp. |
| Reconciler | Repairs incomplete flows and retries verification when indexing is delayed. | Expiration, retry, verification failure, and late-settlement events. |
| Dashboard | Read-only inspection surface for receipts, services, and graph views. | No new evidence; it visualizes ReceiptGraph projections. |

## Source Ownership

ReceiptGraph stores each lifecycle event with a source:

| Source | Used for |
| --- | --- |
| `provider` | Provider middleware observations. |
| `agent` | Agent collector and catalog adapter observations. |
| `facilitator` | Settlement evidence from payment infrastructure when available. |
| `kitescan` | Chain verification evidence. |
| `reconciler` | Background repair, retry, expiration, and recovery. |

The trust model depends on sources. A receipt touched by a provider is not automatically provider-verified; it needs provider payment evidence, provider delivery evidence, and chain verification.

## Responsibility Boundaries

ReceiptGraph deliberately avoids taking over responsibilities that belong elsewhere:

- It does not authorize payments. Passport or the payment client does.
- It does not settle x402 payments. The x402 resource server and facilitator do.
- It does not judge subjective output quality. Reputation v1 scores payment and delivery reliability only.
- It does not store sensitive raw payloads by default. It records hashes and public payment facts.
- It does not upgrade agent-observed claims into provider claims. Provider trust requires provider participation.
