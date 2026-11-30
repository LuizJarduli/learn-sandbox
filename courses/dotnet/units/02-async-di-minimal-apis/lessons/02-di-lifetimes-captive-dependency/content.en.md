# DI Lifetimes & Captive Dependencies

## Why This Matters on a Real Team

In Express or Fastify, you usually wire module-level singletons and attach per-request state to `req` by hand. ASP.NET Core ships a first-class **Dependency Injection (DI)** container that constructs and disposes every service for you. Choosing the wrong lifetime creates one of the most notorious production incidents in `.NET`: a **captive dependency**, where a per-request object like an EF Core `DbContext` gets trapped inside a process-wide `Singleton`. Because `DbContext` is not thread-safe and caches tracked entities, concurrent requests collide with cryptic `InvalidOperationException` crashes, stale reads, or cross-tenant data leaks.

## Syntax & Concept Walkthrough

Every service registered on `IServiceCollection` has one of three lifetimes:

| Node.js / TS Equivalent | ASP.NET Core Registration | Created When | Ideal For |
|---|---|---|---|
| Module-level singleton (`export const cache = ...`) | `services.AddSingleton<T>()` | Once per app process | `IOptions<T>`, `ILogger<T>`, `HttpClientFactory`, thread-safe caches |
| Attached to `req` / `AsyncLocalStorage` per request | `services.AddScoped<T>()` | Once per HTTP request (or explicit DI scope) | EF Core `DbContext`, user/correlation context, Unit of Work |
| `new Helper()` at every call site | `services.AddTransient<T>()` | Every time it is injected | Lightweight, stateless validators and mappers |

Here is how services are registered in `Program.cs` and how a `Singleton` background worker safely opens a `Scoped` unit of work:

```csharp
// Registering lifetimes on IServiceCollection
builder.Services.AddSingleton<OrderMetricsCache>();               // 1 instance for the whole app
builder.Services.AddScoped<AppDbContext>();                       // 1 instance per HTTP request
builder.Services.AddScoped<IOutboxRepository, OutboxRepository>(); // shares the request's DbContext
builder.Services.AddTransient<OrderValidator>();                  // fresh instance per injection

// BackgroundService is ALWAYS a Singleton — it lives outside HTTP requests!
public sealed class OutboxWorker(IServiceScopeFactory scopeFactory) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            // Open an isolated DI scope per tick so Scoped services are created & disposed cleanly
            await using var scope = scopeFactory.CreateAsyncScope();
            var repo = scope.ServiceProvider.GetRequiredService<IOutboxRepository>();

            await repo.DispatchPendingAsync(stoppingToken);
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}
```

Two rules make DI lifetime reasoning effortless:
1. **Lifetime direction rule:** A service may safely depend on services with an **equal or longer** lifetime (`Scoped` → `Scoped` or `Singleton`; `Transient` → anything), but **never** a shorter-lived `Scoped` dependency inside a `Singleton`.
2. **Scope validation in Development:** ASP.NET Core enables `ValidateScopes = true` automatically in `Development` (and in tests via `BuildServiceProvider(validateScopes: true)`), which throws immediately on startup if a `Singleton` tries to inject a `Scoped` service.

## Senior Watch-Out (Production Gotcha)

> **PR Review Red Flag #1: Injecting a `Scoped` service into a `Singleton` (Captive Dependency)**
> Never inject `AppDbContext` or a `Scoped` repository directly into a `Singleton` cache or a `BackgroundService` constructor—and never "fix" the startup error by changing `DbContext` to `Singleton` (it is **not** thread-safe!).
>
> ```csharp
> // ❌ Avoid: AppDbContext (Scoped) becomes trapped inside the Singleton forever
> public sealed class OrderMetricsCache(AppDbContext db) { /* concurrency bug! */ }
>
> // ✅ Prefer: align lifetimes (make the consumer Scoped) OR open a scope per operation
> public sealed class OrderMetricsCache(IServiceScopeFactory scopeFactory)
> {
>     public async Task RefreshAsync(CancellationToken ct)
>     {
>         await using var scope = scopeFactory.CreateAsyncScope();
>         var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
>         // query safely; db is disposed when `scope` ends
>     }
> }
> ```

## Guided Tour of the Scenario Check

This lesson is a **production architecture diagnosis**—no code files are needed. On the right pane you will find three real-world DI scenarios:

- **Scenario 1 (`q1-captive-dbcontext`)**: A `Singleton` `OrderMetricsCache` takes a `Scoped` `AppDbContext` in its constructor. Diagnose the runtime and startup impact.
- **Scenario 2 (`q2-background-worker`)**: An `OutboxWorker : BackgroundService` (`Singleton`) needs a fresh `Scoped` `IOutboxRepository` on every polling tick. Pick the idiomatic `.NET` solution.
- **Scenario 3 (`q3-lifetime-match`)**: Choose the right lifetime for an HTTP request correlation/user-context accessor shared within one request but isolated across requests.

## Your Guided Mission

Work through the three scenarios in the interactive panel using the lifetime rules above:

1. For each scenario, identify the **consumer's lifetime** first (remember: `BackgroundService` is a `Singleton`, while HTTP endpoints execute inside a per-request scope).
2. Compare the consumer's lifetime against the **dependency's lifetime** and ask: *Could this object outlive its intended scope or be touched by two threads at once?*
3. Eliminate tempting shortcuts that break thread safety (like making `DbContext` a `Singleton`) or rely on myths (the DI container never silently refreshes constructor arguments).
4. Submit your answers and read the explanation for each scenario to lock in the mental model before Lesson 03.
