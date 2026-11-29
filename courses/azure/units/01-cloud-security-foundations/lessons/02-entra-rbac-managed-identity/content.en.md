# Entra ID, RBAC & Managed Identity

In modern Azure engineering, **connection strings and API keys in environment variables are an anti-pattern** whenever Entra ID authentication is available.

- **Control Plane vs. Data Plane:** `Contributor` lets you create/delete Azure resources (Control Plane), **not** read blobs or Service Bus messages via Entra ID (Data Plane). Data Plane access requires dedicated roles like `Storage Blob Data Reader` or `Azure Service Bus Data Sender`.
- **System-Assigned MI:** Tied 1:1 to a single resource's lifecycle—deleted automatically when the resource is deleted.
- **User-Assigned MI:** Independent Azure resource (`Microsoft.ManagedIdentity/userAssignedIdentities`)—reusable across services and easy to pre-authorize in Bicep.

Solve the three identity & RBAC scenarios.
