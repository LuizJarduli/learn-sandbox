# Reference Sheet: VNet, Subnets, NSG & Private Endpoints

Official Azure networking reference for subnet CIDR planning, Network Security Group (NSG) evaluation, Private Endpoints, and Private DNS Zones (`privatelink.*`).

---

## 1. Subnet CIDR Sizing & Azure 5-IP Reservation

Azure reserves **5 IP addresses** in every subnet (`.0` network, `.1` default gateway, `.2`/`.3` Azure DNS mapping, last IP broadcast):

| CIDR Mask | Total IPs | Usable IPs (`total - 5`) | Typical Production Use |
|---|---|---|---|
| **`/29`** | 8 | **3** | Minimum Azure subnet size (avoid for apps) |
| **`/28`** | 16 | **11** | Tiny utility subnet (exhausts fast) |
| **`/27`** | 32 | **27** | **Private Endpoints (`pe-subnet`)**, small internal services |
| **`/26`** | 64 | **59** | App Service VNet Integration (`Microsoft.Web/serverFarms`) |
| **`/24`** | 256 | **251** | Standard backend/VM tier |
| **`/23`** | 512 | **507** | **Container Apps Environment** (dedicated delegated subnet) |

> **Rule:** Subnets with active resources **cannot** be resized in place, and **delegated subnets** (`Microsoft.App/environments`, `Microsoft.Web/serverFarms`) are exclusive to one service type.

---

## 2. NSG (`Microsoft.Network/networkSecurityGroups`) Rule Reference

NSGs act as stateful Layer-4 firewalls on subnets or NICs. Rules evaluate in **ascending `priority` order (`100` -> `4096`)** and **halt on the first match**.

| Property | Valid Values / Notes | Default Built-In Rules |
|---|---|---|
| `priority` | `100` to `4096` (lower number wins first) | `65000`: AllowVnetInBound, `65001`: AllowAzureLoadBalancerInBound |
| `direction` | `'Inbound'` \| `'Outbound'` | `65500`: DenyAllInBound / DenyAllOutBound |
| `access` | `'Allow'` \| `'Deny'` | Overridden by any matching lower-priority custom rule |
| `protocol` | `'Tcp'` \| `'Udp'` \| `'Icmp'` \| `'*'` | Stateful: return traffic for allowed flows is auto-permitted |
| `sourceAddressPrefix` | CIDR, IP, or Service Tag (`'VirtualNetwork'`, `'Internet'`, `'Storage'`, `'*'`) | Supports `sourceAddressPrefixes: [...]` for multiple CIDRs |

---

## 3. Private Endpoints & Private DNS Zones (`privatelink.*`)

A **Private Endpoint** injects a private NIC into your VNet so PaaS services can disable public access (`publicNetworkAccess: 'Disabled'`). A linked **Private DNS Zone** resolves the public FQDN to that private IP inside the VNet:

| Azure PaaS Service | Sub-Resource (`groupIds`) | Required Private DNS Zone |
|---|---|---|
| **Storage Blob** | `['blob']` | `privatelink.blob.core.windows.net` |
| **Azure SQL Database** | `['sqlServer']` | `privatelink.database.windows.net` |
| **Key Vault** | `['vault']` | `privatelink.vaultcore.azure.net` |
| **Service Bus / Event Hubs** | `['namespace']` | `privatelink.servicebus.windows.net` |

```bicep
// Bicep: Private Endpoint + Private DNS Zone Group for Key Vault
resource keyVaultPe 'Microsoft.Network/privateEndpoints@2023-11-01' = {
  name: 'pe-kv-orders-prod'
  location: resourceGroup().location
  properties: {
    subnet: { id: peSubnet.id }
    privateLinkServiceConnections: [
      {
        name: 'kv-private-link'
        properties: {
          privateLinkServiceId: keyVault.id
          groupIds: [ 'vault' ]
        }
      }
    ]
  }
}

resource kvDnsZoneGroup 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2023-11-01' = {
  parent: keyVaultPe
  name: 'default'
  properties: {
    privateDnsZoneConfigs: [
      {
        name: 'privatelink-vaultcore'
        properties: { privateDnsZoneId: kvPrivateDnsZone.id }
      }
    ]
  }
}
```

---

## 4. Security Defaults & Production Gotchas

- **Place specific `Allow` rules at lower priority numbers than broad `Deny` rules:** Putting `100: Deny` above `200: Allow` drops traffic at `100` immediately.
- **Link Private DNS Zones to every VNet that resolves them:** Create a `Microsoft.Network/privateDnsZones/virtualNetworkLinks` resource with `registrationEnabled: false` for each hub/spoke VNet.
- **Turn off public access on PaaS after Private Endpoint setup:** Set `publicNetworkAccess: 'Disabled'` on Storage/SQL/Key Vault so traffic cannot bypass the VNet.
- **NSGs on Private Endpoint subnets:** By default, NSGs do not filter Private Endpoint traffic unless `privateEndpointNetworkPolicies: 'Enabled'` is set on the subnet.
