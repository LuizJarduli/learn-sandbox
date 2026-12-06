# Reference: DI Lifetimes, Scopes & Captive Dependencies

**Namespaces:** `Microsoft.Extensions.DependencyInjection`, `Microsoft.Extensions.Hosting`

## `IServiceCollection` Registration APIs

| Method | Lifetime (`ServiceLifetime`) | Scope & Disposal | Typical Use Cases |
|---|---|---|---|
| `AddSingleton<TService, TImpl>()` | `Singleton` | Created once per root `ServiceProvider`; disposed on host shutdown | Thread-safe caches, `IOptions<T>`, `ILogger<T>`, `BackgroundService` |
| `AddScoped<TService, TImpl>()` | `Scoped` | Created once per HTTP request or manual `IServiceScope`; disposed when scope ends | EF Core `DbContext`, Unit of Work, per-request tenant/user context |
| `AddTransient<TService, TImpl>()` | `Transient` | Created on every injection/resolution; tracked & disposed by its resolving scope | Lightweight, stateless validators, mappers, strategy handlers |
| `TryAddScoped<TService, TImpl>()` | `Scoped` | Registers only if `TService` is not already registered | Reusable library/feature extension methods |
| `AddKeyedScoped<TService, TImpl>(key)` | `Scoped` | Resolved via `[FromKeyedServices(key)]` or `GetRequiredKeyedService` | Multiple named implementations of one interface (.NET 8+) |

## Lifetime Compatibility Matrix (Captive Dependency Check)

| Consumer Lifetime | Depends on `Singleton` | Depends on `Scoped` | Depends on `Transient` |
|---|---|---|---|
| **`Transient`** | Safe | Safe (lives as long as the scope) | Safe |
| **`Scoped`** | Safe | Safe (shares the same request scope) | Safe |
| **`Singleton`** | Safe | **CAPTIVE DEPENDENCY BUG** | Caution (becomes effectively `Singleton`) |

> **Rule of Thumb:** A service may only inject dependencies with an **equal or longer** lifetime. Injecting a `Scoped` service into a `Singleton` (such as a `BackgroundService` or `Singleton` cache) traps that per-request object across threads forever.

## Copy-Pasteable Patterns

### 1. Resolving `Scoped` Services Safely Inside a `BackgroundService` (`Singleton`)

```csharp
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

public sealed class BillingSyncWorker(IServiceScopeFactory scopeFactory) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            // CreateAsyncScope supports both IDisposable and IAsyncDisposable services
            await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
            var processor = scope.ServiceProvider.GetRequiredService<IInvoiceProcessor>();

            await processor.ProcessDueAsync(db, stoppingToken);
        }
    }
}
```

### 2. Catching Captive Dependencies at Startup and in Unit Tests

```csharp
var services = new ServiceCollection();
services.AddScoped<BillingDbContext>();
services.AddSingleton<TenantMetricsService>(); // Would fail if ctor takes BillingDbContext

// ASP.NET Core enables ValidateScopes = true automatically in Development;
// enable both ValidateScopes and ValidateOnBuild in tests to fail fast on wiring bugs:
using ServiceProvider provider = services.BuildServiceProvider(new ServiceProviderOptions
{
    ValidateScopes = true,
    ValidateOnBuild = true,
});

using IServiceScope scope = provider.CreateScope();
var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
```

## Common Production Gotchas

- **Making `DbContext` a `Singleton` to silence scope validation:** EF Core `DbContext` is **not** thread-safe and caches tracked entities; sharing it across concurrent requests causes `InvalidOperationException` and data corruption.
- **Resolving `Scoped` services from the root `IServiceProvider`:** Calling `app.Services.GetRequiredService<MyScopedService>()` outside a scope either throws (when `ValidateScopes` is enabled) or leaks a captive instance until process shutdown. Always use `IServiceScopeFactory.CreateAsyncScope()`.
- **Forgetting `await using` / `using` on scopes:** Leaving a scope undisposed leaks database connections and `IDisposable` resources.
- **Injecting `IDisposable` `Transient` services into a `Singleton`:** Even though `ValidateScopes` does not block `Singleton` → `Transient`, the root container holds references to every `IDisposable` `Transient` resolved by the `Singleton` until app exit.
