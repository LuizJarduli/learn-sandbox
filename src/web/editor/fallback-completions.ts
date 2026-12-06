import type { LspCompletionItem, LspLanguage } from '../../shared/lsp-schema.js';

const CSHARP_ITEMS: LspCompletionItem[] = [
  // Keywords & modifiers
  { label: 'var', kind: 'keyword', detail: 'Implicitly typed local variable' },
  { label: 'public', kind: 'keyword', detail: 'Access modifier' },
  { label: 'private', kind: 'keyword', detail: 'Access modifier' },
  { label: 'internal', kind: 'keyword', detail: 'Assembly access modifier' },
  { label: 'sealed', kind: 'keyword', detail: 'Prevents inheritance' },
  { label: 'record', kind: 'keyword', detail: 'Immutable reference or value record' },
  { label: 'class', kind: 'keyword', detail: 'Reference type declaration' },
  { label: 'struct', kind: 'keyword', detail: 'Value type declaration' },
  { label: 'readonly', kind: 'keyword', detail: 'Read-only field or struct' },
  { label: 'async', kind: 'keyword', detail: 'Asynchronous method modifier' },
  { label: 'await', kind: 'keyword', detail: 'Await Task/ValueTask' },
  { label: 'return', kind: 'keyword', detail: 'Return value from method' },
  { label: 'switch', kind: 'keyword', detail: 'Pattern matching switch' },
  { label: 'throw', kind: 'keyword', detail: 'Throw an exception' },
  { label: 'using', kind: 'keyword', detail: 'Import namespace or dispose scope' },
  { label: 'namespace', kind: 'keyword', detail: 'Declare namespace' },
  { label: 'required', kind: 'keyword', detail: 'Required object-initializer property' },
  { label: 'init', kind: 'keyword', detail: 'Init-only property setter' },
  // Types & .NET 10 BCL
  { label: 'string', kind: 'type', detail: 'System.String' },
  { label: 'int', kind: 'type', detail: 'System.Int32' },
  { label: 'decimal', kind: 'type', detail: 'System.Decimal (money/precision)' },
  { label: 'bool', kind: 'type', detail: 'System.Boolean' },
  { label: 'DateTimeOffset', kind: 'type', detail: 'Timezone-aware UTC timestamp' },
  { label: 'TimeSpan', kind: 'type', detail: 'Duration interval' },
  { label: 'Guid', kind: 'type', detail: 'Globally unique identifier' },
  { label: 'Task', kind: 'class', detail: 'System.Threading.Tasks.Task' },
  { label: 'Task<T>', kind: 'class', detail: 'Async operation returning T', insertText: 'Task<${}>', isSnippet: true },
  { label: 'CancellationToken', kind: 'type', detail: 'Propagates cooperative cancellation' },
  { label: 'IEnumerable<T>', kind: 'interface', detail: 'Deferred forward-only sequence' },
  { label: 'IReadOnlyList<T>', kind: 'interface', detail: 'Read-only indexed collection' },
  { label: 'List<T>', kind: 'class', detail: 'Mutable contiguous list' },
  { label: 'Dictionary<TKey, TValue>', kind: 'class', detail: 'Hash map collection' },
  { label: 'StringComparer.Ordinal', kind: 'property', detail: 'Culture-neutral ordinal comparison' },
  { label: 'StringComparer.OrdinalIgnoreCase', kind: 'property', detail: 'Case-insensitive ordinal comparison' },
  { label: 'StringComparison.Ordinal', kind: 'property', detail: 'Ordinal string comparison' },
  { label: 'ArgumentNullException', kind: 'class', detail: 'Null argument guard exception' },
  { label: 'InvalidOperationException', kind: 'class', detail: 'Invalid state exception' },
  // LINQ methods
  { label: 'Where', kind: 'method', detail: 'IEnumerable<T>.Where(predicate)', insertText: 'Where(${x => x})', isSnippet: true },
  { label: 'Select', kind: 'method', detail: 'IEnumerable<T>.Select(selector)', insertText: 'Select(${x => x})', isSnippet: true },
  { label: 'GroupBy', kind: 'method', detail: 'IEnumerable<T>.GroupBy(keySelector)', insertText: 'GroupBy(${x => x})', isSnippet: true },
  { label: 'OrderBy', kind: 'method', detail: 'Sort ascending by key', insertText: 'OrderBy(${x => x})', isSnippet: true },
  { label: 'OrderByDescending', kind: 'method', detail: 'Sort descending by key', insertText: 'OrderByDescending(${x => x})', isSnippet: true },
  { label: 'ThenBy', kind: 'method', detail: 'Secondary ascending sort', insertText: 'ThenBy(${x => x})', isSnippet: true },
  { label: 'ThenByDescending', kind: 'method', detail: 'Secondary descending sort', insertText: 'ThenByDescending(${x => x})', isSnippet: true },
  { label: 'ToList', kind: 'method', detail: 'Materialize sequence into List<T>', insertText: 'ToList()', isSnippet: false },
  { label: 'ToArray', kind: 'method', detail: 'Materialize sequence into T[]', insertText: 'ToArray()', isSnippet: false },
  { label: 'ToDictionary', kind: 'method', detail: 'Materialize sequence into Dictionary', insertText: 'ToDictionary(${x => x})', isSnippet: true },
  { label: 'FirstOrDefault', kind: 'method', detail: 'First match or default(T)', insertText: 'FirstOrDefault(${})', isSnippet: true },
  { label: 'SingleOrDefault', kind: 'method', detail: 'Unique match or default(T)', insertText: 'SingleOrDefault(${})', isSnippet: true },
  { label: 'Any', kind: 'method', detail: 'True if any element matches', insertText: 'Any(${})', isSnippet: true },
  { label: 'All', kind: 'method', detail: 'True if all elements match', insertText: 'All(${x => x})', isSnippet: true },
  { label: 'Count', kind: 'method', detail: 'Count elements in sequence' },
  { label: 'Sum', kind: 'method', detail: 'Sum numeric values', insertText: 'Sum(${x => x})', isSnippet: true },
  { label: 'Distinct', kind: 'method', detail: 'Remove duplicate elements', insertText: 'Distinct()', isSnippet: false },
  { label: 'SelectMany', kind: 'method', detail: 'Flatten nested sequences', insertText: 'SelectMany(${x => x})', isSnippet: true },
  { label: 'AsNoTracking', kind: 'method', detail: 'EF Core read-only query without change tracking', insertText: 'AsNoTracking()', isSnippet: false },
  // DI & Minimal APIs
  { label: 'AddSingleton', kind: 'method', detail: 'Register singleton service in DI container' },
  { label: 'AddScoped', kind: 'method', detail: 'Register per-request scoped service in DI container' },
  { label: 'AddTransient', kind: 'method', detail: 'Register transient service in DI container' },
  { label: 'IOptions<T>', kind: 'interface', detail: 'Typed configuration options snapshot' },
  { label: 'ILogger<T>', kind: 'interface', detail: 'Structured logging interface' },
  { label: 'LogInformation', kind: 'method', detail: 'Emit structured Info log with message template' },
  { label: 'LogWarning', kind: 'method', detail: 'Emit structured Warning log' },
  { label: 'LogError', kind: 'method', detail: 'Emit structured Error log' },
  { label: 'Results.Ok', kind: 'method', detail: 'Return HTTP 200 OK JSON response', insertText: 'Results.Ok(${value})', isSnippet: true },
  { label: 'Results.Created', kind: 'method', detail: 'Return HTTP 201 Created response', insertText: 'Results.Created(${uri}, ${value})', isSnippet: true },
  { label: 'Results.BadRequest', kind: 'method', detail: 'Return HTTP 400 Bad Request', insertText: 'Results.BadRequest(${error})', isSnippet: true },
  { label: 'Results.NotFound', kind: 'method', detail: 'Return HTTP 404 Not Found', insertText: 'Results.NotFound()', isSnippet: false },
  { label: 'TypedResults.Ok', kind: 'method', detail: 'Strongly-typed HTTP 200 OK response' },
  { label: 'CancellationToken.None', kind: 'property', detail: 'Empty non-cancellable token' },
  { label: 'ThrowIfCancellationRequested', kind: 'method', detail: 'Cancel immediately if token signaled', insertText: 'ThrowIfCancellationRequested()', isSnippet: false },
  { label: 'Task.Delay', kind: 'method', detail: 'Async non-blocking wait', insertText: 'Task.Delay(${100}, ${cancellationToken})', isSnippet: true },
  { label: 'Task.WhenAll', kind: 'method', detail: 'Await all tasks concurrently', insertText: 'Task.WhenAll(${tasks})', isSnippet: true },
  { label: 'ArgumentException.ThrowIfNullOrWhiteSpace', kind: 'method', detail: 'Guard non-empty string parameter' },
  { label: 'ArgumentNullException.ThrowIfNull', kind: 'method', detail: 'Guard non-null parameter' },
];

const BICEP_ITEMS: LspCompletionItem[] = [
  { label: 'targetScope', kind: 'keyword', detail: 'Scope: resourceGroup | subscription | managementGroup | tenant' },
  { label: 'param', kind: 'keyword', detail: 'Input parameter declaration', insertText: 'param ${name} ${string}', isSnippet: true },
  { label: 'var', kind: 'keyword', detail: 'Local variable declaration', insertText: 'var ${name} = ${value}', isSnippet: true },
  { label: 'resource', kind: 'keyword', detail: 'Azure resource declaration', insertText: "resource ${symbolicName} '${Microsoft.Storage/storageAccounts@2023-05-01}' = {\n  name: ${name}\n  location: ${location}\n}", isSnippet: true },
  { label: 'module', kind: 'keyword', detail: 'Child Bicep module deployment' },
  { label: 'output', kind: 'keyword', detail: 'Template output value', insertText: 'output ${name} ${string} = ${value}', isSnippet: true },
  { label: 'existing', kind: 'keyword', detail: 'Reference pre-existing Azure resource' },
  { label: '@description', kind: 'function', detail: 'Parameter/output metadata description', insertText: "@description('${description}')", isSnippet: true },
  { label: '@allowed', kind: 'function', detail: 'Restrict allowed parameter values', insertText: '@allowed([\n  ${value}\n])', isSnippet: true },
  { label: '@secure', kind: 'function', detail: 'Mark secret parameter (never logged)', insertText: '@secure()', isSnippet: false },
  { label: '@minLength', kind: 'function', detail: 'Minimum string/array length', insertText: '@minLength(${3})', isSnippet: true },
  { label: '@maxLength', kind: 'function', detail: 'Maximum string/array length', insertText: '@maxLength(${24})', isSnippet: true },
  { label: 'resourceGroup().location', kind: 'property', detail: 'Current resource group Azure region' },
  { label: 'uniqueString(resourceGroup().id)', kind: 'function', detail: 'Deterministic 13-char suffix for global names' },
  { label: 'Microsoft.Storage/storageAccounts@2023-05-01', kind: 'type', detail: 'Azure Storage Account resource type' },
  { label: 'Microsoft.App/containerApps@2024-03-01', kind: 'type', detail: 'Azure Container Apps resource type' },
  { label: 'Microsoft.App/managedEnvironments@2024-03-01', kind: 'type', detail: 'Container Apps Environment' },
  { label: 'Microsoft.ServiceBus/namespaces@2022-10-01-preview', kind: 'type', detail: 'Azure Service Bus Namespace' },
  { label: 'Microsoft.Insights/components@2020-02-02', kind: 'type', detail: 'Application Insights resource' },
  { label: 'Microsoft.OperationalInsights/workspaces@2023-09-01', kind: 'type', detail: 'Log Analytics Workspace' },
  { label: 'Microsoft.KeyVault/vaults@2023-07-01', kind: 'type', detail: 'Azure Key Vault' },
  { label: 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31', kind: 'type', detail: 'User-assigned Managed Identity' },
  { label: 'Microsoft.Authorization/roleAssignments@2022-04-01', kind: 'type', detail: 'Azure RBAC role assignment' },
  { label: 'supportsHttpsTrafficOnly', kind: 'property', detail: 'Enforce HTTPS-only traffic (true)' },
  { label: 'minimumTlsVersion', kind: 'property', detail: "Minimum TLS version ('TLS1_2')" },
  { label: 'allowBlobPublicAccess', kind: 'property', detail: 'Disable anonymous public blob access (false)' },
  { label: 'allowSharedKeyAccess', kind: 'property', detail: 'Disable shared-key auth in favor of Entra ID (false)' },
  { label: 'publicNetworkAccess', kind: 'property', detail: "'Disabled' or 'Enabled'" },
  { label: 'defaultAction', kind: 'property', detail: "networkAcls defaultAction ('Deny' | 'Allow')" },
  { label: 'identity', kind: 'property', detail: "Managed identity block ({ type: 'SystemAssigned' })" },
  { label: 'SystemAssigned', kind: 'constant', detail: 'System-assigned Managed Identity type' },
  { label: 'UserAssigned', kind: 'constant', detail: 'User-assigned Managed Identity type' },
  { label: 'Standard_LRS', kind: 'constant', detail: 'Locally redundant storage SKU' },
  { label: 'Standard_ZRS', kind: 'constant', detail: 'Zone-redundant storage SKU' },
  { label: 'Standard_GRS', kind: 'constant', detail: 'Geo-redundant storage SKU' },
  { label: 'StorageV2', kind: 'constant', detail: 'General-purpose v2 storage account kind' },
  { label: 'TLS1_2', kind: 'constant', detail: 'TLS 1.2 minimum cipher' },
];

export function extractWorkspaceSymbols(workspaceFiles: Record<string, string>): LspCompletionItem[] {
  const seen = new Set<string>();
  const items: LspCompletionItem[] = [];
  const tokenRegex = /\b[A-Za-z_][A-Za-z0-9_]{2,}\b/g;

  for (const content of Object.values(workspaceFiles)) {
    const matches = content.match(tokenRegex);
    if (!matches) continue;
    for (const token of matches) {
      if (seen.has(token)) continue;
      seen.add(token);
      items.push({
        label: token,
        kind: 'variable',
        detail: 'Workspace symbol',
      });
    }
  }
  return items;
}

export function getFallbackCompletions(
  language: LspLanguage,
  workspaceFiles: Record<string, string>,
  afterDot: boolean,
): LspCompletionItem[] {
  const base = language === 'bicep' ? BICEP_ITEMS : CSHARP_ITEMS;
  if (afterDot && language === 'csharp') {
    const memberKinds = new Set(['method', 'property', 'constant']);
    return [
      ...base.filter((item) => memberKinds.has(item.kind)),
      ...extractWorkspaceSymbols(workspaceFiles),
    ];
  }

  const seen = new Set(base.map((item) => item.label));
  const symbols = extractWorkspaceSymbols(workspaceFiles).filter((item) => !seen.has(item.label));
  return [...base, ...symbols];
}
