# Reference Sheet: Bicep Language Fundamentals

Official Azure Bicep syntax reference for parameters, decorators, variables, resources, string interpolation, functions, and outputs.

---

## 1. File Anatomy & Syntax Rules

A `.bicep` file declares infrastructure using top-level statements (`targetScope`, `param`, `var`, `resource`, `module`, `output`):

```bicep
@description('Target deployment tier.')
@allowed([
  'sandbox'
  'staging'
  'production'
])
param tier string = 'sandbox'

param location string = resourceGroup().location

@minValue(30)
@maxValue(730)
param retentionDays int = 90

var workspaceName = 'log-${tier}-platform'

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: workspaceName
  location: location
  properties: {
    retentionInDays: retentionDays
    sku: {
      name: 'PerGB2018'
    }
  }
}

output workspaceId string = workspace.id
output customerId string = workspace.properties.customerId
```

### Core Syntax Rules
- **Strings use single quotes only:** `'hello'` is valid; `"hello"` is a syntax error.
- **String interpolation:** `'prefix-${variableOrExpr}-suffix'` (supports expressions like `'log-${toLower(tier)}'`).
- **No commas between object properties:** Separate `key: value` lines with newlines; arrays (`['a', 'b']`) can also omit commas across newlines.
- **Symbolic name vs. `name`:** In `resource <symbolicName> '<type>@<apiVersion>'`, `<symbolicName>` is local to Bicep (`workspace.id`), while `name:` is the real Azure resource name.

---

## 2. Parameter Decorators & Data Types

Bicep supports types `string`, `int`, `bool`, `object`, and `array`, plus compile-time validation decorators placed directly above `param`:

| Decorator | Applies To | Purpose | Example |
|---|---|---|---|
| `@description('...')` | `param`, `var`, `output` | Adds Portal/IDE documentation | `@description('Primary Azure region')` |
| `@allowed([...])` | `param` (`string`/`int`) | Restricts accepted values at validation time | `@allowed(['eastus2', 'brazilsouth'])` |
| `@minLength(n)` / `@maxLength(n)` | `string`, `array` | Enforces length constraints | `@minLength(3) @maxLength(24)` |
| `@minValue(n)` / `@maxValue(n)` | `int` | Enforces numeric bounds | `@minValue(1) @maxValue(365)` |
| `@secure()` | `string`, `object` | Masks parameter in deployment logs & history | `@secure() param adminSecret string` |

---

## 3. Essential Built-In Functions & CLI Checks

| Expression / Command | Purpose |
|---|---|
| `resourceGroup().location` | Inherits the target Resource Group's Azure region automatically |
| `resourceGroup().id` | Returns `/subscriptions/<sub>/resourceGroups/<rg>` |
| `uniqueString(resourceGroup().id)` | Generates a deterministic 13-char alphanumeric hash for globally unique names |
| `toLower(str)` / `take(str, n)` | Normalizes casing and truncates strings to fit Azure naming limits |
| `condition ? trueVal : falseVal` | Ternary conditional expression (e.g., `tier == 'production' ? 90 : 30`) |
| `az bicep build --file main.bicep --stdout` | Compiles Bicep to ARM JSON offline and checks types/syntax without Azure login |
| `az bicep lint --file main.bicep` | Runs Bicep linter rules for best practices and unused parameters |

---

## 4. Security Defaults & Common Gotchas

- **Never put secrets in `var` or default `param` values:** Compiled ARM templates store defaults in deployment history; use `@secure()` with Key Vault references instead.
- **Avoid hardcoded names in reusable templates:** Derive environment-aware names in `var` using parameters or `uniqueString(...)` so `dev` and `prod` deployments never collide.
- **Watch Azure naming constraints:** Resources such as Storage Accounts allow only **3–24 lowercase alphanumeric characters** (no hyphens `-`).
- **Keep API versions pinned:** Always specify explicit `@YYYY-MM-DD` API versions on `resource` declarations so IntelliSense schemas stay deterministic.
