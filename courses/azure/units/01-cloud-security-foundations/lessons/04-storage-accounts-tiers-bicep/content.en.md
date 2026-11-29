# Storage Accounts, Redundancy & Bicep Basics

**Bicep** is Azure's typed, concise declarative Infrastructure-as-Code language that compiles down to ARM JSON (`az bicep build`).

When provisioning an **Azure Storage Account (`Microsoft.Storage/storageAccounts`)**, choose redundancy to match your blast-radius tolerance:
- **`Standard_LRS`**: 3 synchronous copies inside a single datacenter (cheapest; good for dev/disposable caches).
- **`Standard_ZRS`**: 3 synchronous copies spread across **3 Availability Zones** in the region (survives a full datacenter outage).
- **`Standard_GRS` / `GZRS`**: adds asynchronous replication to a paired secondary region.

## Your Task (`main.bicep`)
Harden the starter Storage Account resource:
1. Upgrade SKU from `Standard_LRS` to **`Standard_ZRS`**.
2. Set `minimumTlsVersion: 'TLS1_2'`.
3. Set `supportsHttpsTrafficOnly: true`.
4. Set `allowBlobPublicAccess: false` so anonymous public container URLs are blocked at the account level.
