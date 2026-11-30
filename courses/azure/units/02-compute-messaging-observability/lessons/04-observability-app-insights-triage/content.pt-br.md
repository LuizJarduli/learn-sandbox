# Application Insights, OpenTelemetry & Triagem de Incidentes

## 1. Por Que Isso Importa em um Time Real

Quando a latência P99 de `POST /orders` salta de `120ms` para `4.2s` no pico de sexta-feira e erros HTTP 500 disparam o plantão, caçar texto solto no stdout de dez réplicas de container é receita para perder minutos preciosos. Times maduros de produção usam **tracing distribuído com OpenTelemetry** integrado ao **Application Insights Workspace-based (Log Analytics)** para que um único identificador W3C (`operation_Id`) conecte a requisição HTTP de entrada, cada chamada ao SQL ou Service Bus e a exceção exata entre serviços. Dominar joins em KQL e os efeitos colaterais de sampling é o que separa chutar causas durante um incidente de apontar a dependência quebrada em menos de 60 segundos.

## 2. Conceito, Arquitetura e Queries KQL na Prática

Ao instrumentar serviços `.NET` com **`Azure.Monitor.OpenTelemetry.AspNetCore`**, o SDK propaga automaticamente o header W3C `traceparent` sobre HTTP e mensagens do Service Bus, carimbando todos os spans com o mesmo `operation_Id`:

```text
  Cliente ──(W3C traceparent)──► Orders API (Container App)
                                   │  • tabela requests (POST /orders, 500, 4200ms)
                                   ├──► SQL / API Pagamento (dependencies, mesmo operation_Id)
                                   └──► Service Bus ──(traceparent)──► Worker (exceptions, mesmo operation_Id)
                                                                             │
                                   Azure.Monitor.OpenTelemetry.AspNetCore ◄──┘
                                                  │
                                                  ▼
                             Application Insights Workspace-based
                                      (Log Analytics Workspace)
```

### Tabelas Essenciais do Application Insights na Triagem

| Tabela | O que registra | Colunas-chave na triagem |
|---|---|---|
| `requests` | Requisições HTTP de entrada e gatilhos de fila | `timestamp`, `name`, `resultCode`, `duration`, `operation_Id`, `itemCount` |
| `dependencies` | Chamadas externas a SQL, HTTP, Redis e Service Bus | `target`, `type`, `duration`, `success`, `resultCode`, `operation_Id` |
| `exceptions` | Exceções não tratadas ou registradas com stack trace | `type`, `outerMessage`, `problemId`, `operation_Id` |
| `traces` | Logs estruturados da aplicação (`ILogger`) | `severityLevel`, `message`, `customDimensions`, `operation_Id` |

### Queries KQL Reais de Triagem

**1. Correlacionar HTTP 500 com a dependência com falha e a exceção capturada:**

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

**2. Configuração moderna em `.NET 10` com OpenTelemetry (o Application Insights clássico foi descontinuado):**

```csharp
// NuGet: Azure.Monitor.OpenTelemetry.AspNetCore
builder.Services
    .AddOpenTelemetry()
    .UseAzureMonitor(); // Lê APPLICATIONINSIGHTS_CONNECTION_STRING automaticamente
```

### Entendendo os Trade-Offs de Sampling

Com `20 GB/dia`, a ingestão bruta no Log Analytics pesa rápido no orçamento, levando o time a ligar **sampling**. Porém, o **head sampling de taxa fixa** (ex.: manter 10% dos traces) decide *no início da requisição* se descarta o trace inteiro — antes de saber se aquela chamada vai disparar um erro raro de `0.1%` no pagamento!

- **Consequência 1:** Falhas raras podem sumir de `exceptions` e `requests`, a menos que você calcule métricas pré-sampling ou use regras que preservam erros/exceções.
- **Consequência 2:** Métricas pré-agregadas continuam exatas, mas cada linha retida nas tabelas de log passa a representar múltiplas ocorrências via coluna `itemCount` (ex.: `10` com sampling de 10%).

## 3. Atenção de Sênior: Sampling Fixo às Cegas e `count()` Ingênuo

> **Armadilha em Incidentes:** Ligar head sampling fixo de 10% sem ajustar suas queries KQL nem preservar métricas de erro cria dois pontos cegos perigosos no plantão: painéis com `| count()` subestimam o volume real de falhas em **10x**, e erros raros de `0.1%` no checkout são descartados aleatoriamente antes de você conseguir ler o stack trace.
>
> ```kql
> // ❌ Evite: count() ignora o fator de sampling (subestima erros em 10x com sampling de 10%)
> requests
> | where timestamp > ago(1h) and resultCode == "500"
> | summarize failedRequests = count() by bin(timestamp, 5m)
>
> // ✅ Prefira: sum(itemCount) compensa o sampling + combine com métricas pré-agregadas
> requests
> | where timestamp > ago(1h) and resultCode == "500"
> | summarize estimatedFailures = sum(itemCount) by bin(timestamp, 5m)
> ```

## 4. Tour Guiado pelos Cenários

No painel à direita, você vai resolver **três cenários reais de observabilidade e triagem**:

1. **Cenário 1 — Investigando Pico de P99 e HTTP 500:** Analisa um join KQL entre `requests` e `dependencies` para identificar a coluna de correlação que liga SQL, Service Bus e APIs externas.
2. **Cenário 2 — Cuidados com Head Sampling Fixo de 10%:** Testa o impacto em contagens exatas e falhas raras de `0.1%` ao reduzir um volume de `20 GB/dia`.
3. **Cenário 3 — Stack de Telemetria Moderna para `.NET 10` em Container Apps:** Avalia qual pacote OpenTelemetry e arquitetura do Application Insights são o padrão recomendado pela Microsoft hoje.

## 5. Sua Missão Guiada

1. Analise o trecho KQL do Cenário 1 e verifique como o header W3C `traceparent` conecta `requests`, `dependencies` e `exceptions` por meio de `operation_Id`.
2. Avalie como o head sampling decide descartar *antes* do fim da requisição e o que isso implica para erros raros e para `itemCount`.
3. Selecione a arquitetura OpenTelemetry + Application Insights Workspace-based para `.NET 10`, envie os três cenários e revise cada explicação.
