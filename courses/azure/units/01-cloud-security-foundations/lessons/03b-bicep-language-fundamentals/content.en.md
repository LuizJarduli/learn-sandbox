# Bicep Language Fundamentals: Params, Vars, Resources & Outputs

Before we ask you to harden production Azure Storage Accounts or wire Managed Identities in Infrastructure-as-Code, let's walk through **the Bicep language itself** from zero. In real engineering teams, clicking around the Azure Portal ("ClickOps") works once and fails every time you need dev, staging, and prod to match. **Bicep** is Azure's clean, statically typed DSL that compiles down to ARM JSON (`az bicep build`) so infrastructure goes through Git PR review just like application code.

---

## 1. The Four Building Blocks of Every `.bicep` File

Almost every Bicep file you will ever read is made of just four keywords: **`param`**, **`var`**, **`resource`**, and **`output`**.

```bicep
// 1. PARAM — Input supplied at deploy time (with optional default & decorators)
@description('Deployment environment name.')
@allowed([
  'dev'
  'prod'
])
param environmentName string = 'dev'

param location string = resourceGroup().location

// 2. VAR — Derived local value (computed once, never passed in by callers)
var appName = 'app-${environmentName}-orders'

// 3. RESOURCE — Declarative Azure resource
// Syntax: resource <symbolicName> '<Provider>/<ResourceType>@<ApiVersion>' = { ... }
resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: appName
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
  }
}

// 4. OUTPUT — Value returned after deployment (consumed by CI/CD or parent modules)
output insightsId string = insights.id
```

Notice the syntax rules right away:
- **Single quotes `'...'`** are ALWAYS used for Bicep strings (never double quotes `"..."`!).
- **String interpolation** uses `'prefix-${variableName}-suffix'`.
- **No commas** between object properties on separate lines (just clean newline-separated `key: value` pairs).
- **Comments** use `//` for single-line and `/* ... */` for multi-line.

---

## 2. Symbolic Name vs Azure Resource Name

This trips up almost every Bicep beginner, so let's make it crystal clear:

```bicep
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  //     ^^^^^^^  <-- SYMBOLIC NAME (only exists inside this .bicep file!)
  name: storageName // <-- ACTUAL AZURE NAME (must be globally unique for Storage!)
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
}

// Reference properties on the symbolic name using dot notation:
output storageId string = storage.id
output blobEndpoint string = storage.properties.primaryEndpoints.blob
```

| Concept | Example | Where it's used |
|---|---|---|
| **Symbolic Name** | `storage` | Inside Bicep expressions (`storage.id`, `parent: storage`, `storage.properties...`) |
| **Resource `name`** | `'stdevlearn01'` | The real resource name created in Azure Resource Manager |
| **Type + API Version** | `'Microsoft.Storage/storageAccounts@2023-05-01'` | Tells Bicep & IntelliSense which exact schema properties exist |

---

## 3. Portal ClickOps vs Bicep Mental Model

| Portal Action | Bicep Equivalent | Why Bicep Wins |
|---|---|---|
| Pick region dropdown | `param location string = resourceGroup().location` | Automatically inherits the Resource Group's region |
| Pick environment dropdown | `@allowed(['dev', 'prod']) param environmentName string` | Rejects typos like `'prdo'` at compile/validation time |
| Copy Resource ID from Overview blade | `output storageId string = storage.id` | Passed cleanly into CI pipelines or parent modules |
| Check syntax before touching Azure | `az bicep build --file main.bicep --stdout` | Instant offline compile check — zero Azure login required! |

> **Senior Watch-Out — Hardcoding Names Breaks Multi-Environment Deploys**
> Never hardcode an environment or static name directly inside `resource { name: '...' }` when the template will deploy to both `dev` and `prod`.
>
> ```bicep
> // ❌ Avoid: deploys fail or collide across dev/prod
> resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
>   name: 'sthardcoded01'
> }
>
> // ✅ Prefer: constrain the environment param and derive the name in a `var`
> @allowed(['dev', 'prod'])
> param environmentName string = 'dev'
> var storageName = 'st${environmentName}learn01'
> ```

---

## 4. Guided Tour of the Starter Code

Look at `main.bicep` in the right-hand editor:
- We already scaffolded `param location` and a minimal `Microsoft.Storage/storageAccounts@2023-05-01` block with `sku` and `kind` so you don't have to memorize ARM boilerplate.
- Notice three TODO gaps: `environmentName` has no `@allowed` guardrail, `name` is hardcoded instead of computed via a `var`, and there is no `output` exposing `storage.id`.
- When you click **Run Bicep Checks**, our offline runner runs the real `az bicep build` compiler PLUS 4 structural assertions to confirm your syntax compiles cleanly.

## 5. Your Guided Mission (`main.bicep`)

Complete `main.bicep` using the four Bicep building blocks:

1. Add `@allowed(['dev', 'prod'])` right above `param environmentName string = 'dev'`.
2. Declare a variable `var storageName = 'st${environmentName}learn01'` (lowercase alphanumeric only — Azure Storage names forbid hyphens!).
3. Update the `storage` resource to use `name: storageName`.
4. Add `output storageId string = storage.id` at the bottom of the file.

Click **Run Bicep Checks** to compile your first Bicep template offline!
