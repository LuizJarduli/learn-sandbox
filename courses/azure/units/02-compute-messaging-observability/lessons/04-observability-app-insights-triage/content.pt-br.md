# Application Insights, OpenTelemetry & Triagem de Incidentes

Quando uma API fica lenta ou retorna 500 em produção, você precisa de **correlação distribuída**, não de chutes:

- **W3C `traceparent` (`operation_Id`):** O OpenTelemetry (`Azure.Monitor.OpenTelemetry.AspNetCore`) propaga o contexto do trace entre HTTP e Service Bus automaticamente.
- **Triagem em KQL:** Cruze `requests` e `dependencies` por `operation_Id` no Log Analytics para descobrir exatamente qual dependência falhou.
- **Sampling & Custo:** Use Application Insights **Workspace-based** e combine sampling com métricas pré-agregadas para não perder erros raros.

Responda aos três cenários de observabilidade.
