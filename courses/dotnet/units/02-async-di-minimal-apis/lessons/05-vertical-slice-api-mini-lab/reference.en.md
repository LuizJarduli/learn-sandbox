# Reference: Vertical-Slice Minimal APIs & DI Integration Tests

**Namespaces:** `Microsoft.Extensions.DependencyInjection`, `Microsoft.Extensions.Options`, `Microsoft.AspNetCore.Http`, `Microsoft.AspNetCore.Http.HttpResults`, `System.Collections.Concurrent`

## Vertical-Slice Layer Map

| Slice Layer | Lifetime / Type | Responsibility |
|---|---|---|
| **Slice Registration** | `public static IServiceCollection AddXxxSlice(this IServiceCollection services, ...)` | Binds `IOptions<T>` and registers store + service lifetimes |
| **In-Memory Store** | `Singleton` (`ConcurrentDictionary<TKey, TValue>`) | Thread-safe shared state across request scopes |
| **Application Service** | `Scoped` (`IXxxService` → `XxxService`) | Enforces business rules, `CancellationToken`, and `IOptions<T>` limits |
| **Endpoint Handler** | `public static async Task<Results<...>>` | Validates request DTOs, invokes service, maps exceptions to `TypedResults` |
| **Slice Integration Test** | `ServiceCollection` + `BuildServiceProvider(validateScopes: true)` | Verifies DI lifetimes, scope isolation, and HTTP results without Kestrel |

## Key APIs Across the Slice Seam

| API | Signature / Usage | Purpose |
|---|---|---|
| `services.Configure<T>` | `services.Configure<TOptions>(o => o.Limit = max)` | Registers an `IConfigureOptions<T>` delegate consumed by `IOptions<T>` |
| `ConcurrentDictionary<K, V>` | Thread-safe dictionary (`_items[key] = val;`) | Safe concurrent reads/writes inside a `Singleton` in-memory store |
| `ArgumentException` | `throw new ArgumentException("msg", nameof(arg))` | Guards public service contracts against blank or invalid arguments |
| `InvalidOperationException` | `throw new InvalidOperationException("msg")` | Signals domain state/quota conflict (mapped to `409 Conflict` at edge) |
| `TypedResults.Conflict` | `TypedResults.Conflict<string>(ex.Message)` | Produces `409 Conflict` with error message body |
| `BuildServiceProvider(true)` | `services.BuildServiceProvider(validateScopes: true)` | Throws immediately if a `Singleton` captures a `Scoped` dependency |

## Copy-Pasteable Patterns

### 1. Slice DI Registration & Thread-Safe `IOptions<T>` Service

```csharp
using System.Collections.Concurrent;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

public sealed class ReservationOptions { public int MaxActive { get; set; } = 5; }
public sealed record Reservation(string Code, string Guest, bool Cancelled = false);

public static class ReservationSliceExtensions
{
    public static IServiceCollection AddReservationSlice(this IServiceCollection services, int maxActive)
    {
        services.Configure<ReservationOptions>(o => o.MaxActive = maxActive);
        services.AddSingleton<InMemoryReservationStore>();
        services.AddScoped<IReservationService, ReservationService>();
        return services;
    }
}

public sealed class ReservationService(
    InMemoryReservationStore store,
    IOptions<ReservationOptions> options) : IReservationService
{
    private readonly ReservationOptions _options = options.Value;

    public async Task<Reservation> ReserveAsync(string guest, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        if (string.IsNullOrWhiteSpace(guest))
            throw new ArgumentException("Guest name is required.", nameof(guest));

        if (await store.CountActiveAsync(ct) >= _options.MaxActive)
            throw new InvalidOperationException($"Active limit ({_options.MaxActive}) reached.");

        var item = new Reservation(Guid.NewGuid().ToString("N")[..8], guest.Trim());
        await store.SaveAsync(item, ct);
        return item;
    }
}
```

### 2. Async Endpoint Mapping & In-Memory DI Scope Verification

```csharp
public static async Task<Results<Created<Reservation>, ValidationProblem, Conflict<string>>> PostReservation(
    CreateReservationRequest input, IReservationService service, CancellationToken ct)
{
    if (string.IsNullOrWhiteSpace(input.Guest))
        return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["guest"] = ["Required."] });

    try
    {
        var created = await service.ReserveAsync(input.Guest, ct);
        return TypedResults.Created($"/reservations/{created.Code}", created);
    }
    catch (InvalidOperationException ex)
    {
        return TypedResults.Conflict(ex.Message);
    }
}

// xUnit slice test:
await using var provider = new ServiceCollection()
    .AddReservationSlice(maxActive: 1)
    .BuildServiceProvider(validateScopes: true);

await using var scope1 = provider.CreateAsyncScope();
await using var scope2 = provider.CreateAsyncScope();
Assert.NotSame(
    scope1.ServiceProvider.GetRequiredService<IReservationService>(),
    scope2.ServiceProvider.GetRequiredService<IReservationService>());
```

## Common Production Gotchas

- **Swapping `Singleton` and `Scoped` lifetimes:** Making the service `Singleton` breaks per-request isolation (and causes a captive dependency once a `Scoped` `DbContext` is added); making an in-memory store `Scoped` wipes state on every request.
- **Catching broad `Exception` in endpoints:** Swallowing `Exception` hides real bugs (`NullReferenceException`, `OperationCanceledException`) behind misleading `409` or `400` responses. Catch only specific domain exceptions like `InvalidOperationException`.
- **Dropping `CancellationToken` between endpoint and store:** Always pass `ct` from the Minimal API parameter through the service down to every async store/database method.
- **Disabling `validateScopes` in DI tests:** Without `validateScopes: true`, captive dependency bugs pass unit tests silently and only crash in `Development` or production.
