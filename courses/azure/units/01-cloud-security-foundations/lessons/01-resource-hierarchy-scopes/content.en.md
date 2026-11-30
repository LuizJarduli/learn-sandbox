# Management Groups, Subscriptions & Resource Groups

## 1. Why This Matters on a Real Team

In a real cloud organization, Azure governance is all about **controlling blast radius**. If every team shares one Subscription with broad `Owner` permissions, a single misconfigured script can delete production databases, or one developer testing a prototype can spin up an unapproved public Storage Account in a forbidden region. Getting the four-level Azure scope hierarchy right lets platform engineers enforce security guardrails once at the top while letting product teams move fast safely inside isolated boundaries.

---

## 2. Concept & Architecture Walkthrough

Every resource in Azure lives inside a strict four-level scope tree. Policies, RBAC role assignments, and Resource Locks **always inherit downward** from parent scopes to every child below them:

```text
Tenant Root Group
  └── Management Group: mg-engineering       <-- Assign org-wide Azure Policy here!
        ├── Management Group: mg-prod            (inherits mg-engineering policies)
        │     └── Subscription: sub-orders-prod  <-- Billing, quota & blast-radius boundary
        │           └── Resource Group: rg-orders-api-prod  <-- Shared lifecycle container
        │                 ├── App Service: app-orders-prod
        │                 ├── Storage Account: stordersprod01
        │                 └── Key Vault: kv-orders-prod
        └── Management Group: mg-nonprod         (also inherits mg-engineering policies!)
              └── Subscription: sub-orders-dev
                    └── Resource Group: rg-orders-api-dev
```

### The Four Scope Levels at a Glance

| Scope Level | What It Represents | Best Used For |
|---|---|---|
| **Management Group** | Enterprise grouping above Subscriptions (nestable up to 6 levels) | Org-wide **Azure Policy** guardrails (e.g., `Allowed locations`, deny public Storage blobs) and centralized audit RBAC |
| **Subscription** | Billing agreement, Azure quota boundary, and hard blast-radius wall | Separating `prod` vs `dev/staging` environments or independent business domains |
| **Resource Group** | Logical container for resources that share the **exact same lifecycle** | Deploying, updating, and deleting an application stack together (API + its dedicated App Insights/Storage) |
| **Resource** | Concrete service instance (`Storage Account`, `Key Vault`, `Container App`) | Fine-grained data-plane RBAC and service-specific locks |

### Rule #1: Lifecycle Coupling Defines a Resource Group

Never group resources by service type (like `rg-all-databases`) or pricing tier. Deleting a Resource Group permanently deletes **everything inside it**. Ask one question before putting two resources in the same Resource Group: *"Do these deploy, evolve, and retire together?"* An Orders API and its dedicated App Insights belong together; a shared enterprise Hub VNet belongs in its own networking Resource Group so deleting an app never takes down company networking.

### Rule #2: Azure Policy Inherits Downward

Assigning Azure Policy at a **Management Group** guarantees that every existing AND future Subscription underneath it automatically inherits those compliance rules—no human has to remember to reapply policies to each new Resource Group.

```bash
# Enforce "Allowed locations" once at the Management Group scope
az policy assignment create \
  --name "enforce-allowed-regions" \
  --scope "/providers/Microsoft.Management/managementGroups/mg-engineering" \
  --policy "e56962a6-4747-49cd-b67b-bf8b01975c4c" \
  --params '{"listOfAllowedLocations":{"value":["eastus2","brazilsouth"]}}'
```

### Rule #3: Resource Locks (`CanNotDelete` vs `ReadOnly`)

Resource Locks protect critical infrastructure from accidental changes—even by `Owner` accounts—until the lock is explicitly removed. However, the two lock levels behave very differently in production:

| Lock Type | Allowed Operations | Blocked Operations | Production Impact |
|---|---|---|---|
| **`CanNotDelete`** | `GET` (read), `PUT`/`PATCH` (update, scale, deploy config), `POST` (`listKeys`) | `DELETE` | Safe for live production RGs that still need deployments and autoscaling |
| **`ReadOnly`** | `GET` (read) only | `DELETE`, `PUT`/`PATCH`, **and `POST` control-plane actions** | **Breaks** App Service scaling, app-setting updates, and `listKeys` on Storage Accounts! |

---

## 3. Senior Watch-Out (Production Gotcha)

> **Never Slap a `ReadOnly` Lock on a Live Production Resource Group**
> Because Azure Resource Manager treats `listKeys`, scaling operations, and configuration updates as non-`GET` control-plane writes (`POST`/`PUT`), putting a `ReadOnly` lock on a Resource Group containing a live Storage Account or App Service will immediately break deployments, autoscaling, and key retrieval.
>
> ```bash
> # ❌ Avoid: breaks Storage listKeys, App Service scaling, and config updates
> az lock create --name "protect-prod" --lock-type ReadOnly \
>   --resource-group rg-orders-api-prod
>
> # ✅ Prefer: prevents accidental deletion while allowing normal ops & scaling
> az lock create --name "protect-prod" --lock-type CanNotDelete \
>   --resource-group rg-orders-api-prod
> ```

---

## 4. Guided Tour of the Governance Scenarios

On the right, you have **3 real-world governance scenarios** modeled after production incidents and `AZ-900`/`AZ-104` design traps:
1. **Multi-Subscription Policy Scope:** Where to assign org-wide `Allowed locations` and public-blob restrictions so both prod and non-prod Subscriptions inherit them automatically.
2. **Production Lock Side Effect:** What actually breaks when an operator applies a `ReadOnly` lock to a Resource Group holding a Storage Account and an App Service.
3. **Resource Group Boundaries:** The architectural rule that decides whether two Azure resources belong inside the same Resource Group.

---

## 5. Your Guided Mission

Work through the three scenarios using the scope-tree mental model:

1. For **Question 1**, trace downward inheritance to pick the scope that covers every current and future Subscription automatically.
2. For **Question 2**, recall how ARM evaluates `ReadOnly` locks against `POST`/`PUT` control-plane actions like `listKeys` and scaling.
3. For **Question 3**, apply the **lifecycle coupling** rule to decide Resource Group membership.
4. Submit your answers and review each explanation to lock in the governance fundamentals.
