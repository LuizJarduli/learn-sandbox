# Reference Sheet: Management Groups, Subscriptions & Resource Groups

Official Azure Resource Manager (ARM) governance reference for scope hierarchy, policy inheritance, and Resource Locks.

---

## 1. ARM Four-Level Scope Hierarchy

Every Azure capability—**Azure Policy**, **RBAC**, and **Resource Locks**—flows strictly downward from parent scope to child scope:

```text
Tenant Root Group (/)
└── Management Group        /providers/Microsoft.Management/managementGroups/<mg-id>
    └── Subscription        /subscriptions/<subscription-id>
        └── Resource Group  /subscriptions/<sub-id>/resourceGroups/<rg-name>
            └── Resource    /subscriptions/<sub-id>/resourceGroups/<rg-name>/providers/<provider>/<type>/<name>
```

| Scope Level | Purpose & Boundary | Typical Governance Artifacts | Key Limits |
|---|---|---|---|
| **Management Group** | Org-wide hierarchy above Subscriptions | **Azure Policy** initiatives, audit `Reader` RBAC | Up to **6 levels** deep (excluding Root); 10,000 MGs per tenant |
| **Subscription** | Billing, API rate limits, quota & blast-radius wall | Environment isolation (`prod` vs `nonprod`), budget alerts | Hard boundary for quotas and VNet peering billing |
| **Resource Group** | Container for **lifecycle-coupled** resources | Workload stack (`API` + `App Insights` + dedicated `Storage`) | Deleting the RG **permanently deletes** all child resources |
| **Resource** | Individual PaaS/IaaS instance | Data-plane RBAC (`Storage Blob Data Reader`), fine-grained locks | Inherits all parent policies, RBAC, and locks |

### Resource Group Placement Checklist
- **Same RG:** Resources that deploy, evolve, and retire together (e.g., an Orders API + its dedicated Key Vault).
- **Separate RG:** Shared platform infrastructure (Hub VNet, central Log Analytics workspace, shared container registry).

---

## 2. Azure Policy & Scope Commands (CLI & Bicep)

Assign compliance guardrails at the **Management Group** scope so existing and future Subscriptions inherit them automatically:

```bash
# 1. Create a Management Group hierarchy
az account management-group create --name "mg-platform" --display-name "Platform"
az account management-group create --name "mg-prod" --parent "mg-platform"

# 2. Assign a built-in Azure Policy at the Management Group scope
az policy assignment create \
  --name "allowed-locations-policy" \
  --display-name "Restrict Allowed Locations" \
  --scope "/providers/Microsoft.Management/managementGroups/mg-platform" \
  --policy "e56962a6-4747-49cd-b67b-bf8b01975c4c" \
  --params '{"listOfAllowedLocations":{"value":["eastus2","brazilsouth"]}}'
```

```bicep
// Bicep: declare targetScope when deploying outside a Resource Group
targetScope = 'managementGroup'

resource policyAssignment 'Microsoft.Authorization/policyAssignments@2023-04-01' = {
  name: 'deny-public-blob-access'
  properties: {
    displayName: 'Storage accounts should disallow public blob access'
    policyDefinitionId: '/providers/Microsoft.Authorization/policyDefinitions/4fa4b6c0-31ca-4c0d-b10d-24b96f62a751'
  }
}
```

---

## 3. Resource Locks (`Microsoft.Authorization/locks`)

Locks block destructive operations across **all** principals—including `Owner`—until an authorized admin (`Owner` or `User Access Administrator`) deletes the lock.

| Lock Level (`properties.level`) | `GET` (Read) | `PUT`/`PATCH` (Update / Scale) | `POST` Control Plane (`listKeys`, `restart`) | `DELETE` |
|---|---|---|---|---|
| **`CanNotDelete`** | Allowed | Allowed | Allowed | **Blocked** |
| **`ReadOnly`** | Allowed | **Blocked** | **Blocked** (breaks `listKeys`, scaling, app settings) | **Blocked** |

```bash
# Safe production delete-protection lock via Azure CLI
az lock create \
  --name "lock-prevent-delete" \
  --lock-type CanNotDelete \
  --resource-group "rg-payments-prod" \
  --notes "Protect stateful production resources from accidental deletion."
```

```bicep
// Bicep: attach a CanNotDelete lock directly inside a Resource Group deployment
resource rgDeleteLock 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'prevent-rg-deletion'
  properties: {
    level: 'CanNotDelete'
    notes: 'Blocks accidental RG deletion while permitting scaling and deployments.'
  }
}
```

---

## 4. Security Defaults & Production Gotchas

- **Never put `ReadOnly` on active workloads:** `ReadOnly` rejects ARM `POST` actions such as Storage `listKeys`, App Service `restart`, deployment slot swaps, and autoscale changes. Reserve `ReadOnly` for immutable archive/compliance Resource Groups.
- **Locks inherit downward:** Placing a lock on a Resource Group locks every resource inside it—even newly deployed ones.
- **No explicit deny in standard RBAC:** Azure RBAC is additive; to restrict actions globally even for `Owner`, use **Azure Policy (`Deny`)** or **Resource Locks**, not RBAC.
