# VNet, Subnets, NSG & Private Endpoints

Think of an **Azure Virtual Network (VNet)** as your isolated cloud datacenter network:

- **Subnets & Delegation:** Subnets carve a VNet CIDR (`10.0.0.0/16`) into tiers (`app-subnet`, `data-subnet`, `pe-subnet`). Azure always reserves **5 IPs** per subnet, and delegated PaaS hosts (Container Apps, App Service VNet integration) require their own dedicated subnet.
- **NSGs (Network Security Groups):** Stateful Layer-4 allow/deny rules evaluated strictly by **lowest `Priority` number first**.
- **Private Endpoints + Private DNS:** Exposes a PaaS resource (Storage, SQL, Service Bus) via a private IP inside your VNet so traffic never traverses the public internet.

Diagnose the three networking scenarios.
