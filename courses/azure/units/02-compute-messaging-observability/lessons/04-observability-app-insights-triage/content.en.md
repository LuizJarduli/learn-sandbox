# Application Insights, OpenTelemetry & Incident Triage

## 1. Why This Matters on a Real Team

When P99 latency on `POST /orders` spikes from `120ms` to `4.2s` during a Friday peak and HTTP 500s start paging the on-call engineer, scrolling through plain container logs across ten replicas is a losing game. Real production teams rely on **distributed tracing via OpenTelemetry** backed by **Workspace-based Application Insights (Log Analytics)** so a single W3C trace ID (`operation_Id`) links the inbound HTTP request, every SQL and Service Bus call, and the exact uncaught exception across services. Mastering KQL joins and sampling trade-offs is what separates guessing during an outage from pinpointing the failing dependency in under 60 seconds.

## 2. Concept, Architecture & KQL Walkthrough

When you instrument `.NET` services with **`Azure.Monitor.OpenTelemetry.AspNetCore`**, the SDK automatically propagates the W3C `traceparent` header over HTTP and Service Bus messages, stamping every span across services with the same `operation_Id`:

```text
  Client ──(W3C traceparent)──► Orders API (Container App)
                                  │  • requests table (POST /orders, 500, 4200ms)
                                  ├──► SQL / Payment API (dependencies, same operation_Id)
                                  └──► Service Bus ──(traceparent)──► Worker (exceptions, same operation_Id)
                                                                            │
                                  Azure.Monitor.OpenTelemetry.AspNetCore ◄──┘
                                                 │
                                                 ▼
                             Workspace-based Application Insights
                                      (Log Analytics Workspace)
```

### Core Application Insights Tables for Incident Triage

| Table | What it records | Key triage columns |
|---|---|---|
| `requests` | Inbound HTTP requests & queue triggers | `timestamp`, `name`, `resultCode`, `duration`, `operation_Id`, `itemCount` |
| `dependencies` | Outbound SQL, HTTP, Redis, and Service Bus calls | `target`, `type`, `duration`, `success`, `resultCode`, `operation_Id` |
| `exceptions` | Unhandled and tracked exceptions with stack traces | `type`, `outerMessage`, `problemId`, `operation_Id` |
| `traces` | Structured application log entries (`ILogger`) | `severityLevel`, `message`, `customDimensions`, `operation_Id` |

### Real KQL Triage Queries

**1. Correlate failing HTTP 500s with the exact broken downstream dependency and exception:**

```kql
let failingOps =
    requests
    | where timestamp > ago(30m)
    | where name has "POST /orders" and resultCode == "500"
    | project operation_Id, reqDuration = duration, reqTime = timestamp;

failingOps
| join kind=inner (
    dependencies
    | where timestamp > ago(30m) and success == false
    | project operation_Id, depType = type, depTarget = target, depDuration = duration, depCode = resultCode
) on operation_Id
| join kind=leftouter (
    exceptions
    | where timestamp > ago(30m)
    | project operation_Id, exceptionType = type, outerMessage
) on operation_Id
| project reqTime, operation_Id, reqDuration, depType, depTarget, depCode, depDuration, exceptionType, outerMessage
| order by reqTime desc
```

**2. Modern `.NET 10` OpenTelemetry setup (Classic non-workspace App Insights is retired):**

```csharp
// NuGet: Azure.Monitor.OpenTelemetry.AspNetCore
builder.Services
    .AddOpenTelemetry()
    .UseAzureMonitor(); // Reads APPLICATIONINSIGHTS_CONNECTION_STRING automatically
```

### Understanding Telemetry Sampling Trade-Offs

At `20 GB/day`, raw ingestion into Log Analytics gets expensive fast, so teams enable **sampling**. However, **fixed-rate head sampling** (e.g., keeping 10% of traces) decides *at the start of a request* whether to drop the entire trace—before anyone knows whether the request will throw a rare `0.1%` payment exception!

- **Consequence 1:** Rare edge-case errors can disappear from `exceptions` and `requests` unless you preserve errors (or use tail sampling / error-aware rules).
- **Consequence 2:** Pre-aggregated metrics (`customMetrics` / standard OTel metrics) remain accurate, but raw log tables only store the retained fraction—so each stored row carries an `itemCount` multiplier (e.g., `10` at 10% sampling).

## 3. Senior Watch-Out: Blind Fixed-Rate Sampling & Naive `count()` Queries

> **Incident Trap:** Enabling 10% fixed-rate head sampling without updating KQL queries or preserving error metrics causes two dangerous blind spots during an outage: dashboards using `| count()` under-report real traffic and 500s by **10x**, and rare `0.1%` checkout failures get randomly dropped before you can inspect their stack trace.
>
> ```kql
> // ❌ Avoid: raw count() ignores sampling weight (under-reports by 10x at 10% sampling)
> requests
> | where timestamp > ago(1h) and resultCode == "500"
> | summarize failedRequests = count() by bin(timestamp, 5m)
>
> // ✅ Prefer: sum(itemCount) respects sampling rate + pair with pre-aggregated error metrics
> requests
> | where timestamp > ago(1h) and resultCode == "500"
> | summarize estimatedFailures = sum(itemCount) by bin(timestamp, 5m)
> ```

## 4. Guided Tour of the Scenarios

In the right pane, you will triage **three production observability scenarios**:

1. **Scenario 1 — Pinpointing a P99 Latency & HTTP 500 Spike:** Examines a KQL join between `requests` and `dependencies` to identify which correlation key links distributed calls across SQL, Service Bus, and external APIs.
2. **Scenario 2 — 10% Fixed-Rate Head Sampling Caveats:** Tests what happens to exact counts and rare `0.1%` failures when cutting a `20 GB/day` ingestion bill with head sampling.
3. **Scenario 3 — Modern `.NET 10` Telemetry Stack on Container Apps:** Tests which OpenTelemetry package and Application Insights resource architecture is Microsoft's supported standard today.

## 5. Your Guided Mission

1. Inspect the KQL snippet in Scenario 1 and trace how W3C `traceparent` links `requests`, `dependencies`, and `exceptions` through `operation_Id`.
2. Evaluate how head sampling makes its keep/drop decision *before* the request finishes, and what that means for rare errors and `itemCount`.
3. Choose the modern OpenTelemetry + Workspace-based Application Insights path for `.NET 10`, submit all three scenarios, and review the explanations.
