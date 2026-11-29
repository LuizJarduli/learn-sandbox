# Entra ID, RBAC & Managed Identity

Na engenharia moderna no Azure, **connection strings e chaves estáticas em variáveis de ambiente são um anti-padrão** sempre que há autenticação via Entra ID.

- **Control Plane vs. Data Plane:** `Contributor` permite criar/deletar recursos (Control Plane), **não** ler blobs ou mensagens via Entra ID (Data Plane). O acesso a dados exige roles específicas como `Storage Blob Data Reader` ou `Azure Service Bus Data Sender`.
- **System-Assigned MI:** Ligada 1:1 ao ciclo de vida de um único recurso.
- **User-Assigned MI:** Recurso independente (`Microsoft.ManagedIdentity/userAssignedIdentities`) — reutilizável e fácil de pré-autorizar no Bicep.

Resolva os três cenários de identidade e RBAC.
