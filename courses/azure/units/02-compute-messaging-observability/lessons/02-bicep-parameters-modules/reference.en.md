# Reference Digest: Bicep Parameters, Modules & Secret Safety

## 1. Bicep Parameter Decorators Reference

| Decorator | Applies To | Behavior & Validation | Production Use Case |
|---|---|---|---|
| `@allowed([ ... ])` | `string`, `int`, `array`, `object` | Fails ARM preflight if value is outside the list | Restrict environments (`'dev'`, `'prod'`) and approved SKU tiers |
| `@secure()` | `string`, `object` | Masks value in ARM Deployment History, Portal, and CLI | API keys, certificates, connection passwords (never add defaults) |
| `@description('...')` | `param`, `var`, `output`, `module` | Attaches metadata to ARM JSON and IDE hover tooltips | Self-documenting contracts for consumers and `.bicepparam` authors |
| `@minLength(n)` / `@maxLength(n)` | `string`, `array` | Enforces character or element count bounds at preflight | Storage account names (`3`–`24` chars), non-empty prefixes |
| `@minValue(n)` / `@maxValue(n)` | `int` | Enforces inclusive numeric range | Replica counts (`1`–`30`), retention days (`7`–`90`) |
| `@sealed()` | Custom `type` objects | Rejects undeclared properties on object parameters | Strict config objects passed across shared team modules |

## 2. Module Composition & `.bicepparam` Schema

| Construct | Syntax Pattern | Key Rules |
|---|---|---|
| **Module declaration** | `module <alias> './modules/<file>.bicep' = { ... }` | Requires `name` (unique ARM deployment name) and `params` matching child inputs |
| **Module scope** | `scope: resourceGroup('rg-shared')` | Optional; defaults to parent deployment scope (resource group, subscription, etc.) |
| **Output consumption** | `<alias>.outputs.<outputName>` | Bicep infers deployment order automatically; no manual `dependsOn` needed |
| **Parameter file** | `using './main.bicep'` in `prod.bicepparam` | Supports `param foo = 'bar'` and `readEnvironmentVariable('...')` |
| **Key Vault secret** | `kv.getSecret('secret-name')` | Passes secret directly into a `@secure()` module parameter without exposing plaintext |

## 3. Copy-Pasteable Generic Bicep Templates

### Orchestrator (`main.bicep`) with `@allowed`, `@secure()`, and Module Composition

```bicep
@description('Target deployment environment.')
@allowed(['dev', 'staging', 'prod'])
param envTier string = 'dev'

@description('Third-party signing secret injected from CI/CD or Key Vault.')
@secure()
param signingSecret string

param location string = resourceGroup().location

module cache './modules/redis.bicep' = {
  name: 'deploy-redis-${envTier}'
  params: {
    location: location
    envTier: envTier
    cacheName: 'redis-platform-${envTier}'
  }
}

output cacheHostName string = cache.outputs.hostName
// Safe presence check instead of echoing a @secure() value
output hasSigningSecret bool = !empty(signingSecret)
```

### Parameter File (`prod.bicepparam`) with Key Vault Reference

```bicep
using './main.bicep'

param envTier = 'prod'
// In real pipelines, pair with a Key Vault reference or CI secret variable
param signingSecret = readEnvironmentVariable('PLATFORM_SIGNING_SECRET')
```

### Child Module (`modules/redis.bicep`) Contract

```bicep
@allowed(['dev', 'staging', 'prod'])
param envTier string
param location string
param cacheName string

resource redis 'Microsoft.Cache/redis@2023-08-01' = {
  name: cacheName
  location: location
  properties: {
    sku: { name: envTier == 'prod' ? 'Standard' : 'Basic', family: 'C', capacity: envTier == 'prod' ? 1 : 0 }
    minimumTlsVersion: '1.2'
  }
}

output hostName string = redis.properties.hostName
```

## 4. Linter Rules & Deployment Safety Gotchas

- **`secure-parameter-default`:** Never put a hardcoded string default on a `@secure()` parameter; anyone reading the Git repo sees the fallback secret, and deployments silently use it if CI forgets to pass a value.
- **`outputs-should-not-contain-secrets`:** ARM stores every `output` in plaintext inside Deployment History (readable by any `Reader` role). Never output a `@secure()` parameter or `listKeys()` result; expose `!empty(...)` or a Key Vault secret URI instead.
- **Deployment `name` collisions & 64-char limit:** Every `module` generates a nested ARM deployment. Include `${envTier}` or `uniqueString(...)` in `name` to prevent overwriting concurrent deployments, and keep `name` <= 64 characters.
- **Preflight dry-run before apply:** Validate syntax and preview ARM diffs without mutating Azure using `az bicep build --file main.bicep` and `az deployment group what-if -g <rg> -f main.bicep -p prod.bicepparam`.
