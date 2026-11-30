# VNet, Subnets, NSG & Private Endpoints

## 1. Why This Matters on a Real Team

By default, Azure PaaS services like **Azure SQL Database** and **Storage Accounts** expose public endpoints reachable from the internet—meaning a leaked credential or misconfigured firewall rule can expose company data worldwide. Real production teams wrap workloads inside a segmented **Virtual Network (VNet)**, enforce strict **NSG (Network Security Group)** rules, and attach **Private Endpoints** with **Private DNS Zones** so sensitive database and storage traffic never touches the public internet.

---

## 2. Concept & Architecture Walkthrough

### End-to-End Private Traffic Path

Here is how a Container App reaches a locked-down Azure SQL Database or Storage Account purely over Azure's private backbone:

```text
VNet: vnet-orders-prod (10.0.0.0/16)
+---------------------------------------------------------------------------------+
|                                                                                 |
|  app-subnet (10.0.0.0/23 - delegated)      pe-subnet (10.0.2.0/27)              |
|  +-----------------------------+           +-------------------------------+    |
|  | Container App Environment   | --HTTPS-> | Private Endpoint NIC          |    |
|  | (resolves via Private DNS)  |   [NSG]   | Private IP: 10.0.2.4          |    |
|  +--------------+--------------+           +---------------+---------------+    |
|                 |                                          |                    |
+-----------------|------------------------------------------|--------------------+
                  | 1. DNS lookup:                           | 2. Private Link
                  v    storders.blob.core.windows.net        v    backbone (no internet)
+------------------------------------+      +-------------------------------------+
| Private DNS Zone (linked to VNet)  |      | Azure Storage / Azure SQL           |
| privatelink.blob.core.windows.net  |      | publicNetworkAccess: Disabled       |
| -> A record: 10.0.2.4              |      | (rejects all public internet traffic)|
+------------------------------------+      +-------------------------------------+
```

### 1. Subnets, CIDR Sizing & the Azure 5-IP Rule

Subnets carve your VNet's CIDR address space (e.g., `10.0.0.0/16`) into isolated tiers (`app-subnet`, `data-subnet`, `pe-subnet`). Three production rules prevent painful outages later:

- **Azure always reserves 5 IP addresses in every subnet** (first 4 and last 1: network, gateway, two Azure DNS IPs, broadcast). A tiny `/28` has 16 total IPs -> only **11 usable IPs**!
- **Exclusive Subnet Delegation:** Services like **Container Apps Environments** (often requiring `/23` or `/27` depending on workload profile) and **App Service VNet Integration** require a dedicated, delegated subnet—you cannot mix them with Private Endpoints or VMs in the same subnet.
- **No In-Place Resizing While Occupied:** Once resources live inside a subnet, you cannot expand its CIDR mask without tearing them down or migrating—causing downtime. Always size with room to grow (`/27` for Private Endpoints, `/23` for Container Apps).

### 2. NSG (Network Security Group) Rule Evaluation

An **NSG** is a stateful Layer-4 firewall attached to a Subnet or NIC. Its evaluation model is deceptively simple—and a classic outage trap:

- Rules have a **`Priority`** from `100` to `4096`.
- Azure evaluates rules in **ascending order** (`100` before `200`, `200` before `300`).
- Evaluation **stops immediately on the first match**. An `Allow` rule at priority `200` is **never even reached** if a matching `Deny` rule sits at priority `100`.
- Built-in **Service Tags** like `VirtualNetwork`, `Internet`, and `Storage` let you write clean rules without hardcoding IP ranges.

### 3. Private Endpoints + Private DNS Zones (`privatelink.*`)

A **Private Endpoint** projects a PaaS service (Azure SQL, Storage, Key Vault, Service Bus) as a private network interface (NIC) with a private IP inside your VNet so you can safely set `publicNetworkAccess: 'Disabled'` on the PaaS resource.

However, a Private Endpoint alone is only half the wire-up: your app still connects to `storders.blob.core.windows.net`. A linked **Private DNS Zone** (`privatelink.blob.core.windows.net` or `privatelink.database.windows.net`) overrides DNS resolution inside the VNet so that hostname resolves to `10.0.2.4` instead of the public IP.

```bicep
// Example: lock down Storage to private-only access in Bicep
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stordersprod01'
  location: location
  kind: 'StorageV2'
  sku: { name: 'Standard_ZRS' }
  properties: {
    publicNetworkAccess: 'Disabled' // Traffic MUST arrive via a Private Endpoint
  }
}
```

---

## 3. Senior Watch-Out (Production Gotcha)

> **Putting a Broad `Deny` Rule Ahead of a Specific `Allow` Rule in an NSG**
> NSGs do **not** merge rules or let `Allow` override `Deny`. If you put a broad `Deny` at priority `100` and a specific `Allow` at priority `200`, your traffic gets dropped at `100` every time.
>
> ```text
> ❌ Avoid (blocks VirtualNetwork HTTPS because 100 matches first and stops!):
>   Priority 100 | Deny  | TCP 443 | Source: Any
>   Priority 200 | Allow | TCP 443 | Source: VirtualNetwork
>
> ✅ Prefer (specific Allow at lower priority number, broader Deny after):
>   Priority 100 | Allow | TCP 443 | Source: VirtualNetwork
>   Priority 200 | Deny  | TCP 443 | Source: Any
> ```

---

## 4. Guided Tour of the Networking Scenarios

On the right, you will diagnose **3 cloud networking scenarios** drawn from real enterprise reviews:
1. **Private PaaS Access Under Compliance:** Connecting a VNet-hosted Container App to Azure SQL and Storage when public internet access is forbidden.
2. **NSG Priority Conflict:** Predicting what happens to HTTPS traffic when rule `100: Deny` sits above rule `200: Allow`.
3. **Subnet Segmentation & CIDR Planning:** Explaining why dedicated, generously sized subnets beat stuffing every resource into one `/28`.

---

## 5. Your Guided Mission

Work through the three scenarios step by step:

1. For **Question 1**, pair `publicNetworkAccess: Disabled` with both components needed for private hostname routing (**Private Endpoints** + **Private DNS Zones**).
2. For **Question 2**, trace NSG evaluation strictly from lowest priority number to highest and stop at the first matching rule.
3. For **Question 3**, combine the **5 reserved IPs**, **exclusive subnet delegation**, and **resizing downtime** constraints.
4. Submit your answers and inspect each explanation—next up, we put infrastructure into code with **Bicep**!
