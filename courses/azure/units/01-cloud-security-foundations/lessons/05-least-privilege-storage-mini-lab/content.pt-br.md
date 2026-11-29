# Mini-Lab: Storage de Menor Privilégio + Managed Identity em Bicep

Combine **Entra ID Managed Identity**, **RBAC de menor privilégio** e **hardening de Storage** em um template Bicep pronto para produção (`main.bicep`).

## Requisitos
1. Desative completamente as chaves estáticas do Storage: `allowSharedKeyAccess: false` (junto com `minimumTlsVersion: 'TLS1_2'` e `allowBlobPublicAccess: false`).
2. Mantenha o recurso `Microsoft.ManagedIdentity/userAssignedIdentities` (`appIdentity`).
3. Corrija o `roleAssignment` (`Microsoft.Authorization/roleAssignments@2022-04-01`):
   - Defina `scope: storage` (em vez de amplo no Resource Group).
   - Troque o GUID de `Contributor` (`b24988ac-6180-42a0-ab88-20f7382dd24c`) por **Storage Blob Data Reader** (`2a2b9908-6ea1-4ae2-8e65-a410df84e7d1`).
   - Vincule `principalId: appIdentity.properties.principalId` e `principalType: 'ServicePrincipal'`.
