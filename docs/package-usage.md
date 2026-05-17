---
title: Package Usage
sidebar_position: 6
description: How to install and use the ReceiptGraph provider middleware and agent collector packages.
---

# Package Usage

ReceiptGraph ships two npm packages for production integrations:

| Package | Use when | Receipt quality |
| --- | --- | --- |
| `@receipt-graph/provider-middleware` | You control the paid provider route. | Can reach `provider_verified` after chain verification. |
| `@receipt-graph/agent-collector` | You are an agent or client calling providers that may not run ReceiptGraph middleware. | Can reach `agent_observed` after chain verification. |

## Provider Middleware

Install the provider package in the service that owns the paid route:

```bash
npm install @receipt-graph/provider-middleware hono
```

Mount ReceiptGraph before the x402 middleware and business handler:

```ts
import { Hono } from "hono";
import { receiptGraphProvider } from "@receipt-graph/provider-middleware";

const app = new Hono();

app.use(
  "/weather",
  receiptGraphProvider({
    serviceId: "weather-api",
    merchantName: "Weather Service",
    receiptGraphUrl: process.env.RECEIPTGRAPH_URL!,
    apiKey: process.env.RECEIPTGRAPH_API_KEY!,
  }),
  existingX402Middleware,
  weatherHandler,
);
```

Use `receiptGraphProviderArtifacts(...)` when the x402 resource server can call an `onSettled(txHash)` hook. That path records settlement and, by default, immediately asks ReceiptGraph to verify the transfer.

## Agent Collector

Install the agent package in an agent or client process:

```bash
npm install @receipt-graph/agent-collector
```

Wrap the `fetch` used by the x402 payment client:

```ts
import { receiptGraphAgentCollector } from "@receipt-graph/agent-collector";

const collector = receiptGraphAgentCollector(fetch, {
  agentId: process.env.AGENT_ID!,
  sessionId: process.env.SESSION_ID!,
  receiptGraphUrl: process.env.RECEIPTGRAPH_URL!,
  apiKey: process.env.RECEIPTGRAPH_API_KEY,
});

const paidFetch = wrapWithX402(collector.fetch, paymentOptions);
const response = await paidFetch("https://example.com/paid-resource");

await collector.settle(txHash, receiptId);
```

If the payment client never exposes `txHash`, use `receiptGraphAgentFetch(...)` or skip `settle(...)`; ReceiptGraph will keep the agent-observed payment and delivery evidence for later reconciliation.

## Which Package Should I Use?

Use `@receipt-graph/provider-middleware` whenever you control the provider. Provider evidence is stronger because it records what the service saw and returned.

Use `@receipt-graph/agent-collector` when you do not control the provider or when you want client-side corroboration. Agent evidence is useful and verifiable, but it remains client-observed unless provider middleware also contributes matching delivery evidence.

Both packages emit the same ReceiptGraph lifecycle events and share receipt identity hashing through `@receipt-graph/provider-middleware`.
