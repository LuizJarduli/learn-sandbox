# Reference: `IOptions<T>`, Structured `ILogger<T>` & Middleware

**Namespaces:** `Microsoft.Extensions.Options`, `Microsoft.Extensions.Logging`, `Microsoft.AspNetCore.Http`, `Microsoft.AspNetCore.Builder`

## Options Pattern Interfaces & Registration

| Type / Method | DI Lifetime | Reloads on Config Change? | When to Use |
|---|---|---|---|
| `IOptions<T>` | `Singleton` | No (read once at startup) | Standard settings injected into `Singleton` or `Scoped` services |
| `IOptionsSnapshot<T>` | `Scoped` | Yes (recomputed per request) | Request-scoped services needing live `appsettings.json` reload |
| `IOptionsMonitor<T>` | `Singleton` | Yes (via `.CurrentValue` / `.OnChange`) | `Singleton` services needing live reload notifications |
| `Options.Create(instance)` | N/A (helper) | No | Fast unit testing without building a DI container |

**Fluent Startup Validation Chain (`OptionsBuilder<T>`):**
- `services.AddOptions<T>().BindConfiguration("SectionName")` — binds POCO properties from `IConfiguration`
- `.ValidateDataAnnotations()` — validates `[Required]`, `[Range(1, 100)]`, etc.
- `.Validate(fn, "error message")` — runs custom predicate validation
- `.ValidateOnStart()` — throws `OptionsValidationException` immediately on host boot

## Structured `ILogger<T>` APIs & Message Templates

| API / Syntax | Behavior | Example |
|---|---|---|
| `logger.LogInformation(template, args...)` | Captures named properties in log `State` | `logger.LogInformation("Paid {OrderId} in {Ms}ms", id, ms)` |
| `logger.LogWarning(template, args...)` | Logs warning with positional template binding | `logger.LogWarning("Retry {Attempt}/{Max} for {Host}", n, max, host)` |
| `logger.LogError(ex, template, args...)` | Attaches `Exception` stack trace + properties | `logger.LogError(ex, "Webhook failed for {TenantId}", tenant)` |
| `using (logger.BeginScope(...))` | Attaches correlation fields to all logs in block | `using (logger.BeginScope(new { CorrelationId = id }))` |
| `{@Obj}` destructuring operator | Serializes object properties (JSON sinks/Serilog) | `logger.LogDebug("Payload {@Event}", evt)` |

## Copy-Pasteable Patterns

### 1. Strongly Typed Options, Startup Validation & Unit Testing

```csharp
using System.ComponentModel.DataAnnotations;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

public sealed class WebhookSettings
{
    [Required] public string SigningSecret { get; set; } = string.Empty;
    [Range(5, 300)] public int MaxClockSkewSeconds { get; set; } = 60;
}

// Program.cs:
builder.Services
    .AddOptions<WebhookSettings>()
    .BindConfiguration("Webhooks")
    .ValidateDataAnnotations()
    .Validate(s => s.SigningSecret.Length >= 16, "Secret must be at least 16 chars.")
    .ValidateOnStart();

// Unit test without DI host:
var opts = Options.Create(new WebhookSettings { SigningSecret = "dev-secret-123456", MaxClockSkewSeconds = 30 });
```

### 2. Convention-Based Middleware (`RequestDelegate`) & Structured Logging

```csharp
public sealed class ApiKeyMiddleware(RequestDelegate next, ILogger<ApiKeyMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context, IOptions<WebhookSettings> options)
    {
        if (!context.Request.Headers.TryGetValue("X-Api-Key", out var key) || string.IsNullOrWhiteSpace(key))
        {
            logger.LogWarning("Rejected request to {Path}: missing {HeaderName}",
                context.Request.Path.Value, "X-Api-Key");
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return; // Short-circuit pipeline
        }

        await next(context); // Invoke downstream middleware / endpoint
    }
}
```

## Common Production Gotchas

- **String interpolation (`$"..."`) in `ILogger`:** `_logger.LogWarning($"User {id} failed")` flattens the message into plain text, destroys structured `State` keys (`{UserId}`), and allocates strings even when the `LogLevel` is disabled. Always use message templates.
- **Placeholder count mismatch:** Template placeholders are bound **positionally**, not by variable name; argument order must match `{First}`, `{Second}` in the template string.
- **Injecting `IConfiguration` into services:** Couples business logic to raw string keys (`config["Section:Key"]`) and hides missing config until runtime. Bind into `IOptions<T>` with `.ValidateOnStart()`.
- **Writing response then calling `await next(context)`:** Mutating `StatusCode` or writing to `Response.Body` after `next` starts streaming throws `InvalidOperationException` ("Headers are read-only"). Return immediately when short-circuiting.
