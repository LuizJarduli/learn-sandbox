# Mini-Lab: Container App + Service Bus + App Insights em Bicep

Integre **Compute**, **Mensageria**, **Observabilidade** e **Identidade** em uma topologia Bicep cloud-native (`main.bicep`):

1. **Observabilidade Workspace-based:** Vincule `appInsights` ao `logAnalytics` via `WorkspaceResourceId: logAnalytics.id` e injete `APPLICATIONINSIGHTS_CONNECTION_STRING` no Container App.
2. **Managed Identity no Compute:** Ative `identity: { type: 'SystemAssigned' }` no `ordersApi` (`Microsoft.App/containerApps`).
3. **Service Bus sem Segredos:** Remova a connection string `SharedAccessKey=`, passe `SERVICEBUS_FQDN` (`'${sbNamespace.name}.servicebus.windows.net'`) e atribua **Azure Service Bus Data Sender** (`69a216fc-b8fb-44d8-bc22-1f3c2cd27a39`) com escopo em `sbNamespace`.
