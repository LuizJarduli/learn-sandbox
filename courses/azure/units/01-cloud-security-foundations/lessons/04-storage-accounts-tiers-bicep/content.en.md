# Storage Accounts, Redundancy & Bicep Basics

## 1. Why This Matters on a Real Team

Misconfigured Azure Storage Accounts sit at the top of real-world cloud security audits: anonymous public blob containers leak sensitive customer files, legacy `TLS1_0` or plain HTTP exposes data in transit, and cheap single-datacenter `LRS` storage goes offline when a single Azure Availability Zone experiences power or cooling failure. Now that you know the four Bicep building blocks (`param`, `var`, `resource`, `output`) from the previous lesson, let's use Bicep to codify production-grade **redundancy** and **transport/access hardening** directly inside the `properties` block.

---

## 2. Concept & Architecture Walkthrough

### Picking the Right Storage Redundancy (`sku.name`)

Every `Microsoft.Storage/storageAccounts` resource requires a `sku.name` that controls **how many copies** of your data Azure stores and **which outage blast radius** it survives:

```text
Standard_LRS  (3 copies, 1 datacenter)          -> Survives rack/disk failure
Standard_ZRS  (3 copies across AZ1, AZ2, AZ3)   -> Survives full datacenter / zone outage
Standard_GRS  (LRS + async copy to paired region)  -> Survives full regional disaster
Standard_GZRS (ZRS + async copy to paired region)  -> Survives both zone AND regional disasters
```

| SKU (`sku.name`) | Replication Strategy | Survives Outage Of | Typical Team Choice |
|---|---|---|---|
| **`Standard_LRS`** | 3 synchronous copies in **1 datacenter** | Disk or server rack | Dev/test environments, disposable caches |
| **`Standard_ZRS`** | 3 synchronous copies across **3 Availability Zones** in 1 region | An entire datacenter / AZ | **Default for production workloads** needing high availability without cross-region lag |
| **`Standard_GRS`** | LRS in primary + async copy in a paired region | Full Azure region | Compliance backups & DR where regional failover matters |
| **`Standard_GZRS`** | ZRS in primary + async copy in a paired region | Both AZ failure AND regional failure | Mission-critical financial/regulated storage |

### Hardening the Storage Account `properties` Block in Bicep

In Lesson `03b`, you wrote a minimal Storage Account with `name`, `location`, `kind`, and `sku`. Production Storage templates always declare an explicit **`properties: { ... }`** block so you never rely on permissive defaults:

```bicep
param location string = resourceGroup().location

resource invoiceStorage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stprodinvoices01'
  location: location
  kind: 'StorageV2'
  sku: {
    name: 'Standard_ZRS' // Synchronous across 3 Availability Zones
  }
  properties: {
    minimumTlsVersion: 'TLS1_2'     // Rejects obsolete TLS 1.0 / 1.1 clients
    supportsHttpsTrafficOnly: true  // Blocks plain HTTP; enforces HTTPS in transit
    allowBlobPublicAccess: false    // Account-wide kill switch against public containers
  }
}
```

Here is what each hardening property enforces at the Azure Resource Manager level:
- **`sku: { name: 'Standard_ZRS' }`**: Upgrades durability from a single datacenter (`Standard_LRS`) to three physically separate Availability Zones with synchronous writes.
- **`minimumTlsVersion: 'TLS1_2'`**: Blocks weak legacy TLS 1.0 and 1.1 ciphers that fail PCI-DSS, SOC 2, and modern compliance scans.
- **`supportsHttpsTrafficOnly: true`**: Rejects unencrypted `http://` requests outright so traffic is always encrypted over HTTPS.
- **`allowBlobPublicAccess: false`**: Disables anonymous unauthenticated blob reads across the **entire account**—even if a teammate accidentally creates a container with public read access, Azure blocks anonymous requests immediately.

---

## 3. Senior Watch-Out (Production Gotcha)

> **Relying on "Private Container Settings" Instead of `allowBlobPublicAccess: false`**
> Leaving `allowBlobPublicAccess: true` at the Storage Account level means one stray CLI command or Portal click on a single container exposes its blobs to the open internet. Always lock the kill switch at the account level in Bicep.
>
> ```bicep
> // ❌ Avoid: single-datacenter LRS + insecure transport + anonymous blob risk
> sku: { name: 'Standard_LRS' }
> properties: {
>   minimumTlsVersion: 'TLS1_0'
>   supportsHttpsTrafficOnly: false
>   allowBlobPublicAccess: true
> }
>
> // ✅ Prefer: zone-redundant ZRS + TLS 1.2 + HTTPS-only + no anonymous blobs
> sku: { name: 'Standard_ZRS' }
> properties: {
>   minimumTlsVersion: 'TLS1_2'
>   supportsHttpsTrafficOnly: true
>   allowBlobPublicAccess: false
> }
> ```

---

## 4. Guided Tour of the Starter Workspace (`main.bicep`)

Open `main.bicep` in the right-hand editor:
- You already have `param location`, `param storageName`, and a `Microsoft.Storage/storageAccounts@2023-05-01` resource named `storage` (`kind: 'StorageV2'`).
- Right now, the starter template represents a **legacy, insecure dev configuration**: `Standard_LRS`, `minimumTlsVersion: 'TLS1_0'`, `supportsHttpsTrafficOnly: false`, and `allowBlobPublicAccess: true`.
- Clicking **Run Bicep Checks** compiles your template with the real `az bicep build` compiler offline and verifies **4 security and redundancy assertions**.

---

## 5. Your Guided Mission (`main.bicep`)

Harden the `storage` resource in `main.bicep` for production:

1. Change `sku.name` from `'Standard_LRS'` to **`'Standard_ZRS'`** for 3-AZ redundancy.
2. Update `minimumTlsVersion` from `'TLS1_0'` to **`'TLS1_2'`**.
3. Set **`supportsHttpsTrafficOnly: true`** to require HTTPS on every request.
4. Set **`allowBlobPublicAccess: false`** to block anonymous public blob access at the account level.
5. Click **Run Bicep Checks** to confirm your hardened template compiles cleanly and passes all 4 checks!
