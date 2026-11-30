# Mini-Lab: Vertical-Slice Minimal API & DI Tests

## Why This Matters on a Real Team

Production `.NET` APIs rarely fail inside a single isolated function—they fail at the **seams** where DI lifetimes, `IOptions<T>` configuration, async business rules, `CancellationToken` propagation, and HTTP status mapping meet. Organizing a feature as a **vertical slice** (options + DI registration + async service + Minimal API handler) keeps every moving part cohesive and lets you test the entire slice end-to-end through a real `ServiceCollection` with `validateScopes: true` in milliseconds—catching lifetime bugs and wrong HTTP status codes long before deployment.

## Syntax & Concept Walkthrough

This mini-lab combines everything from Unit 02 into one feature slice. Compare each Express/Fastify module building block to its `.NET` vertical-slice equivalent:

| Express / Fastify Feature Module | .NET Vertical Slice | Purpose |
|---|---|---|
| `registerTasksFeature(app, cfg)` helper | `AddTaskSlice(this IServiceCollection services, int max)` | **Extension method** (`this` parameter lets callers write `services.AddTaskSlice(2)`) |
| Feature config object | `services.Configure<TaskOptions>(o => o.MaxOpenTasks = max)` | Registers `IOptions<TaskOptions>` in DI |
| Shared store + per-request service | `AddSingleton<InMemoryTaskRepository>()` + `AddScoped<ITaskService, TaskService>()` | Shares state safely across scopes while keeping service instances per-request |
| `async` route handler catching domain errors | `async Task<Results<Created<TaskItem>, ValidationProblem, Conflict<string>>>` | Maps blank input → `400`, domain rule conflict → `409`, success → `201` |
| Integration test wiring | `services.BuildServiceProvider(validateScopes: true)` + `provider.CreateScope()` | Verifies DI lifetimes and scope isolation without booting Kestrel |

Here is the anatomy of a vertical slice using an extension method, `services.Configure<T>`, and an async `TypedResults` endpoint:

```csharp
// 1. Extension method on IServiceCollection (static class + `this` first parameter)
public static class BookingSliceRegistration
{
    public static IServiceCollection AddBookingSlice(this IServiceCollection services, int maxActive)
    {
        services.Configure<BookingOptions>(opts => opts.MaxActive = maxActive);
        services.AddSingleton<InMemoryBookingRepo>();           // shared in-memory store across scopes
        services.AddScoped<IBookingService, BookingService>();  // new instance per DI scope / request
        return services;                                        // return services for fluent chaining
    }
}

// 2. Async Minimal API handler mapping domain exceptions to HTTP TypedResults
public static async Task<Results<Created<Booking>, ValidationProblem, Conflict<string>>> PostBooking(
    CreateBookingInput input,
    IBookingService service,
    CancellationToken ct)
{
    if (string.IsNullOrWhiteSpace(input.GuestName))
    {
        return TypedResults.ValidationProblem(new Dictionary<string, string[]>
        {
            ["guestName"] = ["Guest name is required."],
        });
    }

    try
    {
        var created = await service.BookAsync(input.GuestName, ct);
        return TypedResults.Created($"/bookings/{created.Id}", created);
    }
    catch (InvalidOperationException ex)
    {
        return TypedResults.Conflict(ex.Message); // HTTP 409 Conflict with message body
    }
}
```

## Senior Watch-Out (Production Gotcha)

> **PR Review Red Flag #1: Swapping `Singleton` and `Scoped` lifetimes inside a vertical slice**
> Registering `ITaskService` as `Singleton` breaks per-request isolation (and immediately turns into a captive dependency the moment a `Scoped` `DbContext` is introduced). Conversely, registering an in-memory repository as `Scoped` creates a brand-new empty dictionary on every scope, silently resetting your open-task counter! Always test DI wiring with `validateScopes: true` and assert `Assert.NotSame(service1, service2)` across scopes.
>
> ```csharp
> // ❌ Avoid: service is Singleton (shared across requests) or repo is Scoped (loses data!)
> services.AddScoped<InMemoryTaskRepository>();
> services.AddSingleton<ITaskService, TaskService>();
>
> // ✅ Prefer: shared thread-safe repo as Singleton, per-request service as Scoped
> services.AddSingleton<InMemoryTaskRepository>();
> services.AddScoped<ITaskService, TaskService>();
> ```

## Guided Tour of the Starter Workspace

You have **three editable files** forming one complete vertical slice, plus the xUnit test suite:

- **`TaskOptions.cs`**: Defines `TaskOptions` (`MaxOpenTasks`) and `TaskSliceRegistration.AddTaskSlice(this IServiceCollection services, int maxOpenTasks)`, currently an empty stub returning `services`.
- **`TaskService.cs`**: Already provides `TaskItem`, a thread-safe `InMemoryTaskRepository` (`CountOpenAsync`, `SaveAsync` using `ConcurrentDictionary`), and `ITaskService`. `TaskService` already receives `InMemoryTaskRepository` and `IOptions<TaskOptions>`, but `CreateAsync(string title, CancellationToken ct)` returns a hardcoded stub.
- **`TaskEndpoints.cs`**: Defines `CreateTaskInput(string Title)` and `TaskEndpoints.PostTask(...)`, currently returning an empty `ValidationProblem` via `Task.FromResult`.
- **`TodoSliceTests.cs`** (read-only xUnit suite):
  - `TaskSlice_WiresDiEnforcesLimitAndReturnsTypedResults` registers `AddTaskSlice(maxOpenTasks: 2)`, builds the container with `validateScopes: true`, checks blank title → `ValidationProblem`, trimmed `"  Wire DI  "` → `Created<TaskItem>` (`"Wire DI"`), opens a second scope verifying `Assert.NotSame(service1, service2)`, creates a second task (`Created<TaskItem>`), and verifies the third task returns `Conflict<string>`.
  - `TaskService_RespectsCancellationToken` cancels a `CancellationTokenSource` and asserts `CreateAsync` throws `OperationCanceledException`.

## Your Guided Mission

Wire all three files of the vertical slice in order:

1. **`TaskOptions.cs`**: Inside `AddTaskSlice`, configure `TaskOptions` with `services.Configure<TaskOptions>(...)` setting `MaxOpenTasks = maxOpenTasks`, register `InMemoryTaskRepository` as `Singleton`, register `ITaskService` → `TaskService` as `Scoped`, and return `services`.
2. **`TaskService.cs`**: Make `CreateAsync` `async`. Call `ct.ThrowIfCancellationRequested()`, throw `ArgumentException` if `title` is blank, `await _repository.CountOpenAsync(ct)`, and throw `InvalidOperationException` if `openCount >= _options.MaxOpenTasks`. Otherwise create a `TaskItem` with a unique ID (e.g., `Guid.NewGuid().ToString("N")[..8]`) and `title.Trim()`, `await _repository.SaveAsync(item, ct)`, and return it.
3. **`TaskEndpoints.cs`**: Make `PostTask` `async`. Return `TypedResults.ValidationProblem(...)` if `input.Title` is blank; otherwise `await service.CreateAsync(input.Title, ct)` inside a `try/catch (InvalidOperationException ex)`, returning `TypedResults.Created($"/tasks/{created.Id}", created)` on success and `TypedResults.Conflict(ex.Message)` on limit overflow.
4. Run the test suite and confirm both `TodoSliceTests` pass with `validateScopes: true`.
