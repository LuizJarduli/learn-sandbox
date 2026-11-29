# VNet, Subnets, NSG & Private Endpoints

Pense em uma **Azure Virtual Network (VNet)** como seu datacenter isolado na nuvem:

- **Subnets & Delegation:** Subnets dividem o CIDR da VNet (`10.0.0.0/16`) em camadas (`app-subnet`, `data-subnet`, `pe-subnet`). O Azure reserva **5 IPs** por subnet, e serviços PaaS delegados (Container Apps, App Service VNet integration) exigem subnet dedicada.
- **NSGs (Network Security Groups):** Regras Layer-4 stateful avaliadas pelo **menor número de `Priority` primeiro**.
- **Private Endpoints + Private DNS:** Expõem serviços PaaS (Storage, SQL, Service Bus) em um IP privado dentro da VNet sem passar pela internet pública.

Diagnostique os três cenários de rede.
