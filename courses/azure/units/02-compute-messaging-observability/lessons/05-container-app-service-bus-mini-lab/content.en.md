# Mini-Lab: Container App + Service Bus + App Insights in Bicep

Bring together **Compute**, **Messaging**, **Observability**, and **Identity** into a clean cloud-native Bicep topology (`main.bicep`):

1. **Workspace-based Observability:** Connect `appInsights` (`Microsoft.Insights/components`) to `logAnalytics` via `WorkspaceResourceId: logAnalytics.id` and inject `APPLICATIONINSIGHTS_CONNECTION_STRING` into the Container App.
2. **Managed Identity on Compute:** Enable `identity: { type: 'SystemAssigned' }` on `ordersApi` (`Microsoft.App/containerApps`).
3. **Secretless Service Bus:** Remove the hardcoded `SharedAccessKey=` connection string, pass `SERVICEBUS_FQDN` (`'${sbNamespace.name}.servicebus.windows.net'`), and add a `roleAssignment` granting **Azure Service Bus Data Sender** (`69a216fc-b8fb-44d8-bc22-1f3c2cd27a39`) scoped to `sbNamespace`.
