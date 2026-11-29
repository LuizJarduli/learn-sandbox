# Mini-Lab: Least-Privilege Storage + Managed Identity in Bicep

Combine **Entra ID Managed Identity**, **RBAC least privilege**, and **Storage hardening** into a production-ready Bicep template (`main.bicep`).

## Requirements
1. Disable static Storage access keys completely: `allowSharedKeyAccess: false` (alongside `minimumTlsVersion: 'TLS1_2'` and `allowBlobPublicAccess: false`).
2. Keep the `Microsoft.ManagedIdentity/userAssignedIdentities` resource (`appIdentity`).
3. Fix the `roleAssignment` (`Microsoft.Authorization/roleAssignments@2022-04-01`):
   - Set `scope: storage` (not resource-group wide).
   - Replace the overly broad `Contributor` role GUID (`b24988ac-6180-42a0-ab88-20f7382dd24c`) with **Storage Blob Data Reader** (`2a2b9908-6ea1-4ae2-8e65-a410df84e7d1`).
   - Bind `principalId: appIdentity.properties.principalId` and `principalType: 'ServicePrincipal'`.
