# Application Insights, OpenTelemetry & Incident Triage

When an API slows down or returns 500s in production, you need **distributed trace correlation**, not guesswork:

- **W3C `traceparent` (`operation_Id`):** OpenTelemetry (`Azure.Monitor.OpenTelemetry.AspNetCore`) propagates trace context across HTTP requests and Service Bus messages automatically.
- **KQL Triage:** Query `requests | join kind=inner dependencies on operation_Id` in Log Analytics to see which downstream SQL query or HTTP dependency failed inside the same request.
- **Sampling & Cost:** Always use **Workspace-based** Application Insights and balance sampling with pre-aggregated metrics so rare production errors remain observable.

Answer the three observability scenarios.
