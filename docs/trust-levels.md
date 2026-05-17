---
title: Trust Levels
sidebar_position: 7
description: ReceiptGraph trust levels and how they differ from receipt status.
---

# Trust Levels

Receipt status describes where a receipt is in the lifecycle. Trust level describes how strong the evidence is.

Positive trust normally requires Kitescan chain verification. The exception is `data_conflict`, which can override trust when evidence from sources conflicts.

## Trust Level Table

| Trust level | Meaning | Typical evidence |
| --- | --- | --- |
| `corroborated` | Provider and agent both observed payment and delivery, Kitescan verified settlement, and provider/agent response hashes match. | `provider` + `agent` + `kitescan`, matching response hashes. |
| `provider_verified` | Provider middleware observed payment and delivery, and Kitescan verified settlement. | `provider` payment/delivery events plus `kitescan`. |
| `agent_observed` | Agent observed payment and delivery, and Kitescan verified settlement. | `agent` payment/delivery events plus `kitescan`. |
| `chain_only` | Kitescan verified payment, but ReceiptGraph does not have a complete provider or agent delivery pair. | `kitescan` without complete delivery evidence. |
| `ambiguous_settlement` | Multiple transfers match the expected asset, recipient, and amount, so the verifier cannot safely choose one. | Terminal verification outcome, usually handled as verification failure until disambiguated. |
| `data_conflict` | Sources disagree on material receipt data. | Conflict detected while merging events. |
| `verification_failed` | A terminal chain verification failure is represented in the schema/UI vocabulary. | Production flows primarily use status `verification_failed`; seeded/demo data may also expose this trust value. |

## Derivation Rules

The current trust derivation uses five inputs:

- `contributingSources`
- sources that emitted `payment_seen`
- sources that emitted `delivered`
- `responseHashMatch`
- `dataConflict`

The simplified rule is:

```text
if dataConflict:
  trustLevel = data_conflict
else if Kitescan has not verified settlement:
  trustLevel = null
else if provider and agent both observed payment + delivery and response hashes match:
  trustLevel = corroborated
else if provider observed payment + delivery:
  trustLevel = provider_verified
else if agent observed payment + delivery:
  trustLevel = agent_observed
else:
  trustLevel = chain_only
```

This is intentionally conservative. A provider-created `pending` receipt is not enough for provider trust. An agent-observed response is not enough for provider trust. A transaction hash alone is not enough for delivery trust.

## Trust Versus Status

Status and trust can move at different times:

| Example | Status | Trust |
| --- | --- | --- |
| Agent observed a paid response but no `txHash` yet. | `delivered` | `null` |
| Kitescan verified payment but no delivery was recorded. | `verified` | `chain_only` |
| Provider delivered after Kitescan verified payment. | `delivered` | `provider_verified` |
| Agent and provider both delivered matching response hashes. | `delivered` | `corroborated` |
| Kitescan found the wrong token. | `verification_failed` | not upgraded; seeded/demo data may show `verification_failed` |

## Why Trust Is Source-Based

ReceiptGraph does not assume one observer has a complete picture:

- Kitescan proves that money moved, not why it moved.
- The provider proves what it challenged and what it served.
- The agent proves what it requested and received.
- Passport proves payment execution context, but not provider delivery by itself.

The strongest receipts combine independent evidence instead of relying on one participant's claim.
