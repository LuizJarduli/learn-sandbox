# Reference Sheet: Azure Storage Accounts, Redundancy & Security Properties

Official `Microsoft.Storage/storageAccounts@2023-05-01` reference for redundancy SKUs, account kinds, transport/access hardening, and child container declarations in Bicep.

---

## 1. Redundancy SKUs (`sku.name`)

Every Storage Account stores multiple synchronous/asynchronous copies determined by `sku.name`:

| SKU (`sku.name`) | Copies & Placement | Survives Failure Of | Read Access in Secondary | Typical Workload |
|---|---|---|---|---|
| **`Standard_LRS`** | 3 synchronous copies in **1 datacenter** | Disk / server rack | N/A | Dev/test, ephemeral artifacts |
| **`Standard_ZRS`** | 3 synchronous copies across **3 Availability Zones** | Entire Availability Zone | N/A | Production workloads needing zone HA |
| **`Standard_GRS`** | LRS in primary + async copy in paired region | Full Azure region | No (only on failover) | Regional DR & compliance backups |
| **`Standard_RAGRS`** | Same as `GRS` with secondary read endpoint | Full Azure region | **Yes** (`-secondary` endpoint) | Read-heavy apps tolerating async lag |
| **`Standard_GZRS`** | ZRS in primary + async copy in paired region | Zone **and** full region | No (only on failover) | Mission-critical regulated data |
| **`Premium_LRS` / `Premium_ZRS`** | SSD-backed storage (with `BlockBlobStorage`/`FileStorage`) | Rack (`LRS`) / Zone (`ZRS`) | N/A | Ultra-low-latency IOPS workloads |

---

## 2. Account `kind` & Naming Rules

| Property | Allowed Values / Rules | Notes |
|---|---|---|
| **`name`** | **3–24 chars**, lowercase letters & digits only (`^[a-z0-9]{3,24}$`) | Globally unique across all of Azure; **no hyphens (`-`)** |
| **`kind`** | `'StorageV2'` (recommended default), `'BlockBlobStorage'`, `'FileStorage'` | `StorageV2` supports Blobs, Files, Queues, Tables, and access tiers |
| **`accessTier`** | `'Hot'` \| `'Cool'` \| `'Cold'` | Applies to `StorageV2` blob data (Hot = frequent, Cool >= 30 days) |

---

## 3. Security & Transport Hardening Properties (`properties`)

| Property | Secure Default | Effect at Azure Resource Manager / Data Plane |
|---|---|---|
| **`minimumTlsVersion`** | `'TLS1_2'` | Rejects `TLS 1.0` and `TLS 1.1` handshakes (valid: `'TLS1_0'`, `'TLS1_1'`, `'TLS1_2'`) |
| **`supportsHttpsTrafficOnly`** | `true` | Blocks unencrypted `http://` requests; enforces HTTPS-only transport |
| **`allowBlobPublicAccess`** | `false` | Account-wide kill switch blocking anonymous container/blob reads |
| **`allowSharedKeyAccess`** | `false` | Disables Shared Key & key-signed SAS; requires Entra ID RBAC |
| **`defaultToOAuthAuthentication`** | `true` | Defaults Azure Portal/tooling data access to Entra ID instead of account keys |
| **`publicNetworkAccess`** | `'Disabled'` | Blocks all public internet access (use with Private Endpoints) |
| **`networkAcls.defaultAction`** | `'Deny'` | Denies public access by default unless allowlisted by VNet/IP rules |

---

## 4. Copy-Pasteable Bicep Example (Parameterized Archive + Blob Container)

```bicep
param location string = resourceGroup().location

@allowed([
  'Standard_LRS'
  'Standard_ZRS'
  'Standard_GRS'
  'Standard_GZRS'
])
param replicationSku string = 'Standard_GZRS'

var archiveName = 'staudit${uniqueString(resourceGroup().id)}'

resource auditArchive 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: take(toLower(archiveName), 24)
  location: location
  kind: 'StorageV2'
  sku: {
    name: replicationSku
  }
  properties: {
    accessTier: 'Cool'
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    defaultToOAuthAuthentication: true
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: auditArchive
  name: 'default'
}

resource auditLogsContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'audit-logs'
  properties: {
    publicAccess: 'None'
  }
}
```

---

## 5. Security Defaults & Production Gotchas

- **Account-level `allowBlobPublicAccess: false` overrides container settings:** Even if someone configures `publicAccess: 'Blob'` on a container, Azure blocks anonymous requests when the account switch is `false`.
- **Upgrading `LRS` -> `ZRS` live requires care:** While `LRS` <-> `GRS` converts online, migrating from `LRS` to `ZRS` can require a live migration request or recreation in some regions—choose `ZRS` up front for production.
- **Avoid `TLS1_0` / `TLS1_1`:** Legacy TLS versions are deprecated across Azure Storage and fail security compliance baselines.
