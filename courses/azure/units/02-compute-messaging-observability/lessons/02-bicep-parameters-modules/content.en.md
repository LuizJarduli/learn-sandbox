# Bicep Parameters, Modules & Deployment Safety

## 1. Why This Matters on a Real Team

Monolithic `.bicep` files with loosely typed string parameters and hardcoded defaults are a quiet disaster waiting to happen in CI/CD. A single typo like `-p environment=prd` instead of `prod` can silently fall through a ternary check and provision a low-tier `Basic` Service Bus namespace in production—with no topics, no sessions, and throttled throughput. Worse yet, any secret passed through a regular `param` (or left as a default string literal) gets captured in plaintext inside Git history, Azure Deployment History, and ARM Activity Logs. Senior cloud engineers guard every template boundary with **parameter decorators** (`@allowed`, `@secure`) and compose infrastructure from small, focused **Bicep modules**.

## 2. Concept, Architecture & Syntax Walkthrough

Think of `main.bicep` as the **composition root** that validates inputs, protects secrets, and orchestrates child modules. Each child module owns one cohesive slice of infrastructure and exposes only the outputs downstream resources need:

```text
  CI/CD Pipeline (dev.bicepparam / prod.bicepparam + Key Vault secret)
         │
         ▼
  ┌──────────────────────────────────────────────────────────┐
  │ main.bicep (Orchestrator)                                │
  │  • @allowed(['dev', 'prod']) param environment string    │
  │  • @secure() param webhookToken string  (no default!)    │
  │                                                          │
  │  module messaging './modules/servicebus.bicep' ──────────┼──► Nested ARM Deployment
  └──────────────────────────────────────────────────────────┘         │
         ▲                                                             ▼
         │  output namespaceId  ◄─────────────────── modules/servicebus.bicep
                                                     • SKU: prod ? 'Standard' : 'Basic'
                                                     • minimumTlsVersion: '1.2'
```

### Core Bicep Parameter Decorators

| Decorator | What it enforces | Real-world safety benefit |
|---|---|---|
| `@allowed(['dev', 'prod'])` | Fails deployment preflight immediately if any other value is passed | Blocks typos (`prd`, `production`) and unapproved expensive SKUs before ARM touches Azure |
| `@secure()` | Marks a `string` or `object` parameter as sensitive | ARM redacts the value from Deployment History, Portal UI, and CLI logs automatically |
| `@description('...')` | Documents intent in ARM metadata and IDE hover tooltips | Makes templates self-documenting for teammates and `bicep build` consumers |

### Exact Syntax Breakdown: Decorators + Module Invocation

Notice how decorators sit directly above their `param` declaration, and how `module` calls a relative `.bicep` file with a deployment `name` and `params` block:

```bicep
@allowed(['dev', 'prod'])
param environment string = 'dev'

@secure()
param apiSigningKey string   // No default literal! Supplied at deploy time or via Key Vault.

module auditStorage './modules/storage.bicep' = {
  name: 'deploy-storage-${environment}'
  params: {
    location: resourceGroup().location
    environment: environment
    accountName: 'staudit${environment}01'
  }
}

output storageAccountId string = auditStorage.outputs.accountId
output hasSigningKey bool = !empty(apiSigningKey)
```

Key syntax rules to remember:
- **Module `name`:** Must be a unique ARM deployment name within the resource group (including `${environment}` prevents collisions across environments).
- **Reading module outputs:** Reference `<symbolicName>.outputs.<outputName>`—Bicep automatically infers the deployment dependency order.
- **No secret outputs:** Never return a `@secure()` parameter in an `output` block. Outputs are always stored in plaintext in ARM deployment history (and flagged by Bicep's `outputs-should-not-contain-secrets` linter rule). If you only need a sanity signal, emit a non-sensitive boolean like `!empty(paramName)`.

## 3. Senior Watch-Out: Plaintext Secrets & Leaked Outputs in ARM History

> **PR-Review Blocker:** Two mistakes will get a Bicep PR rejected immediately on a mature team: (1) putting a fallback password literal on a parameter, and (2) forgetting `@secure()` or leaking the secret back through an `output`. Even if you delete the secret in a later commit, ARM deployment history keeps past plaintext parameter values and outputs readable to anyone with `Reader` access.
>
> ```bicep
> // ❌ Avoid: hardcoded default + no @secure() + secret-derived output
> param webhookToken string = 'SuperSecret123!'
> output leakedToken string = webhookToken
>
> // ✅ Prefer: @secure() with no hardcoded default + safe non-sensitive output
> @secure()
> param webhookToken string
> output hasToken bool = !empty(webhookToken)
> ```

## 4. Guided Tour of the Starter Workspace

Look at the two editable files on the right pane:

- **`main.bicep`** *(entry file)*: Currently declares `location`, an unconstrained `environment` parameter, and a `webhookToken` parameter with a hardcoded `'SuperSecret123!'` default—and it does not call the Service Bus module yet.
- **`modules/servicebus.bicep`**: Already provides a clean reusable Service Bus module. It accepts `location`, `environment` (constrained with `@allowed(['dev', 'prod'])`), and `namespaceName`, selects `'Standard'` in `prod` or `'Basic'` in `dev`, enforces `minimumTlsVersion: '1.2'`, and exports `output namespaceId string`.

## 5. Your Guided Mission

1. Open `main.bicep` and add `@allowed(['dev', 'prod'])` immediately above `param environment string = 'dev'`.
2. Add `@secure()` above `param webhookToken string` and **delete** the hardcoded `= 'SuperSecret123!'` default literal completely.
3. Add a `module` block invoking `'./modules/servicebus.bicep'` (for example `module messaging './modules/servicebus.bicep' = { ... }`) with a deployment `name` and `params` passing `location`, `environment`, and `namespaceName: 'sb-orders-${environment}'`.
4. Update the `output` declarations so `main.bicep` surfaces `messaging.outputs.namespaceId` cleanly (and replaces `length(webhookToken)` with a safe check like `output hasToken bool = !empty(webhookToken)`).
5. Run the validation check to confirm all four deployment-safety assertions pass.
