# Reference Digest: OpenTelemetry, App Insights & KQL Triage

## 1. Application Insights Tables & Correlation Schema

| Table | Telemetry Signal | Core Triage Columns |
|---|---|---|
| `requests` | Inbound HTTP / triggered executions | `timestamp`, `name`, `resultCode`, `duration`, `success`, `operation_Id`, `itemCount` |
| `dependencies` | Outbound SQL, HTTP, Redis, Service Bus calls | `timestamp`, `type`, `target`, `data`, `duration`, `success`, `resultCode`, `operation_Id`, `operation_ParentId` |
| `exceptions` | Tracked & unhandled exceptions + stack traces | `timestamp`, `type`, `outerMessage`, `problemId`, `details`, `operation_Id` |
| `traces` | Structured `ILogger` logs | `timestamp`, `severityLevel`, `message`, `customDimensions`, `cloud_RoleName`, `operation_Id` |
| `customMetrics` | Pre-aggregated counters, histograms, gauges | `timestamp`, `name`, `value`, `valueCount`, `valueSum`, `customDimensions` |

## 2. OpenTelemetry Distro & Sampling Strategy Matrix

| Decision Area | Recommended Modern Standard | Avoid / Legacy Trap |
|---|---|---|
| **Resource model** | **Workspace-based** Application Insights linked to a Log Analytics workspace | Classic standalone Application Insights (retired) |
| **.NET instrumentation** | `Azure.Monitor.OpenTelemetry.AspNetCore` (`UseAzureMonitor()`) | Legacy `Microsoft.ApplicationInsights.AspNetCore` for greenfield `.NET 10` services |
| **Trace propagation** | W3C `traceparent` header propagated over HTTP & Service Bus `Diagnostic-Id` | Custom correlation headers that break automatic `operation_Id` joins |
| **Volume control** | Pre-aggregated metrics + rate-limited / error-preserving sampling (`SamplingRatio`) | Blind 10% fixed head sampling without `sum(itemCount)` in KQL alerts |

## 3. Copy-Pasteable KQL & `.NET` Triage Snippets

### KQL: Latency Percentiles (`P50`, `P95`, `P99`) & Sampling-Aware Error Volume

```kql
requests
| where timestamp > ago(1h)
| where name startswith "POST /checkout"
| summarize
    totalCalls = sum(itemCount),
    failedCalls = sumif(itemCount, success == false),
    p50Ms = percentiles(duration, 50),
    p95Ms = percentiles(duration, 95),
    p99Ms = percentiles(duration, 99)
  by bin(timestamp, 5m)
| extend errorRatePct = round(100.0 * failedCalls / totalCalls, 2)
```

### KQL: Full Distributed Trace Waterfall by `operation_Id`

```kql
let targetOpId = "<paste-operation_Id>";
union isfuzzy=true requests, dependencies, exceptions, traces
| where operation_Id == targetOpId
| project timestamp, itemType, cloud_RoleName, name, target, resultCode, duration, outerMessage, message
| order by timestamp asc
```

### KQL: Slowest Downstream Dependencies Causing Failures

```kql
dependencies
| where timestamp > ago(30m) and success == false
| summarize failCount = sum(itemCount), avgMs = avg(duration), p95Ms = percentile(duration, 95)
  by type, target, resultCode
| order by failCount desc
```

### `.NET 10`: OpenTelemetry Setup with Sampling & Service Identity

```csharp
// NuGet: Azure.Monitor.OpenTelemetry.AspNetCore
builder.Services.AddOpenTelemetry()
    .ConfigureResource(r => r.AddService(serviceName: "checkout-api", serviceVersion: "1.2.0"))
    .UseAzureMonitor(options =>
    {
        options.SamplingRatio = 0.25f; // Retains 25% of traces; set 1.0f in low-volume services
    });
```

## 4. Production & Incident Triage Gotchas

- **Never use `count()` when sampling is active:** If `SamplingRatio = 0.1f`, `count()` under-reports request and error totals by **10x**. Always aggregate retained telemetry rows with `sum(itemCount)`.
- **Head sampling drops rare edge-case exceptions:** Head sampling decides at span creation before the outcome is known. For critical `0.1%` payment failures, use tail sampling in an OpenTelemetry Collector or emit pre-sampled metrics/counters before sampling runs.
- **Missing `cloud_RoleName` blurs the Service Map:** Set `service.name` via `ConfigureResource` (or `OTEL_SERVICE_NAME`) so API, worker, and gateway nodes appear distinctly in Application Map instead of collapsing into one node.
- **PII & token leakage in spans:** Strip query-string tokens and sensitive payload headers before export; never log bearer tokens or raw card numbers inside `ILogger` scopes.
