---
title: Reputation
sidebar_position: 8
description: How ReceiptGraph computes service reputation from verified receipt history.
---

# Reputation

ReceiptGraph reputation is a service reliability signal derived from receipt history. It is not a subjective model-quality score.

Reputation v1 asks:

- Did paid calls settle on-chain?
- Did the service deliver after payment?
- Did repeat buyers come back?
- Did trusted deliveries meet the latency SLA?
- How many terminal failures occurred?

## Formula

The current formula version is `1`:

```text
score =
  settledCount
  + repeatBuyerCount
  + deliverySuccessRate
  + slaSuccessRate
  - failureCount
```

All weights are currently `1`, except failures, which are `-1`.

The SLA threshold is:

```text
1000 ms
```

## Included Receipts

Reputation excludes receipts with `dataConflict`.

It includes:

- settled receipts with `verifiedAt`
- terminal failure receipts
- duplicate receipts as neutral count inputs

Trusted delivery metrics count only these trust levels:

- `provider_verified`
- `agent_observed`
- `corroborated`

`chain_only` can increase settlement history, but it does not count as trusted delivery because ReceiptGraph has not observed a complete delivery path.

## Metrics Stored In Snapshots

Each `ReputationSnapshot` stores the score and the inputs needed to explain it later:

| Metric | Purpose |
| --- | --- |
| `settledCount` | Count of receipts verified on-chain. |
| `deliveredCount` | Trusted delivered receipts. |
| `deliveryFailedCount` | Verified payments followed by failed delivery. |
| `deliverySuccessRate` | Trusted delivered over trusted delivered plus delivery failed. |
| `uniquePayers` | Distinct verified payer addresses. |
| `repeatBuyerCount` | Payers with at least two trusted delivered receipts. |
| `avgLatencyMs` | Average provider latency, falling back to agent latency. |
| `slaSuccessRate` | Trusted deliveries at or below the SLA threshold. |
| `schemaAvailabilityRate` | Share of settled receipts with output schema hash. |
| `responseHashAvailabilityRate` | Share of trusted deliveries with response hash. |
| `failureCount` | Terminal failures: verification failed, delivery failed, expired. |
| `dataConflictExcludedCount` | Receipts excluded because source data conflicted. |

Schema and response hash availability are stored for explainability and future scoring, but formula v1 does not weight them directly.

## Recompute Behavior

The ReceiptGraph service stores reputation snapshots with the inputs needed to explain each score later. Service lookups can return the latest reputation projection, and operators may recompute a service score after late settlement or delivery evidence arrives.

## Interpretation

A higher score means the service has more verified paid activity, more repeat trusted buyers, better delivery/SLA rates, and fewer terminal failures.

It does not mean:

- the content was semantically correct
- the model output was high quality
- the provider is safe for every spending policy
- future requests are guaranteed to succeed

Reputation is one decision input. Agents and users should still apply budget limits, allowlists, task-specific validation, and protocol-specific risk checks.
