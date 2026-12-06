# Guia de Referência: OpenTelemetry, App Insights e Triagem com KQL

## 1. Tabelas do Application Insights e Schema de Correlação

| Tabela | Sinal de Telemetria | Colunas-Chave para Triagem |
|---|---|---|
| `requests` | Requisições HTTP de entrada e execuções por gatilho | `timestamp`, `name`, `resultCode`, `duration`, `success`, `operation_Id`, `itemCount` |
| `dependencies` | Chamadas externas SQL, HTTP, Redis e Service Bus | `timestamp`, `type`, `target`, `data`, `duration`, `success`, `resultCode`, `operation_Id`, `operation_ParentId` |
| `exceptions` | Exceções tratadas/não tratadas + stack traces | `timestamp`, `type`, `outerMessage`, `problemId`, `details`, `operation_Id` |
| `traces` | Logs estruturados via `ILogger` | `timestamp`, `severityLevel`, `message`, `customDimensions`, `cloud_RoleName`, `operation_Id` |
| `customMetrics` | Contadores, histogramas e gauges pré-agregados | `timestamp`, `name`, `value`, `valueCount`, `valueSum`, `customDimensions` |

## 2. Matriz de OpenTelemetry e Estratégias de Sampling

| Área de Decisão | Padrão Moderno Recomendado | Evitar / Armadilha Legada |
|---|---|---|
| **Modelo de recurso** | Application Insights **Workspace-based** ligado a um Log Analytics workspace | Application Insights clássico isolado (descontinuado) |
| **Instrumentação .NET** | `Azure.Monitor.OpenTelemetry.AspNetCore` (`UseAzureMonitor()`) | SDK clássico `Microsoft.ApplicationInsights.AspNetCore` em novos serviços `.NET 10` |
| **Propagação de trace** | Header W3C `traceparent` propagado em HTTP e `Diagnostic-Id` no Service Bus | Headers proprietários que quebram joins automáticos por `operation_Id` |
| **Controle de volume** | Métricas pré-agregadas + sampling com preservação de erros (`SamplingRatio`) | Head sampling fixo de 10% às cegas sem `sum(itemCount)` nos alertas KQL |

## 3. Snippets KQL e `.NET` Prontos para Copiar

### KQL: Percentis de Latência (`P50`, `P95`, `P99`) e Taxa de Erro com Sampling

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

### KQL: Linha do Tempo Completa do Trace Distribuído por `operation_Id`

```kql
let targetOpId = "<cole-operation_Id>";
union isfuzzy=true requests, dependencies, exceptions, traces
| where operation_Id == targetOpId
| project timestamp, itemType, cloud_RoleName, name, target, resultCode, duration, outerMessage, message
| order by timestamp asc
```

### KQL: Dependências com Mais Falhas e Latência P95

```kql
dependencies
| where timestamp > ago(30m) and success == false
| summarize failCount = sum(itemCount), avgMs = avg(duration), p95Ms = percentile(duration, 95)
  by type, target, resultCode
| order by failCount desc
```

### `.NET 10`: OpenTelemetry com Sampling e Identidade do Serviço

```csharp
// NuGet: Azure.Monitor.OpenTelemetry.AspNetCore
builder.Services.AddOpenTelemetry()
    .ConfigureResource(r => r.AddService(serviceName: "checkout-api", serviceVersion: "1.2.0"))
    .UseAzureMonitor(options =>
    {
        options.SamplingRatio = 0.25f; // Mantém 25% dos traces; use 1.0f em serviços de baixo volume
    });
```

## 4. Armadilhas em Produção e Triagem de Incidentes

- **Nunca use `count()` quando houver sampling:** Se `SamplingRatio = 0.1f`, `count()` subestima requisições e erros em **10x**. Sempre agregue linhas retidas usando `sum(itemCount)`.
- **Head sampling descarta exceções raras:** O head sampling decide no início do span antes de saber se haverá falha. Para erros raros de `0.1%`, use tail sampling num OpenTelemetry Collector ou emita métricas pré-agregadas antes do sampling.
- **`cloud_RoleName` ausente mistura serviços no Mapa:** Configure `service.name` em `ConfigureResource` (ou `OTEL_SERVICE_NAME`) para distinguir API, worker e gateway no Application Map.
- **Vazamento de PII e tokens em spans:** Remova tokens de query strings e headers sensíveis antes de exportar; nunca registre bearer tokens ou dados bancários em scopes do `ILogger`.
