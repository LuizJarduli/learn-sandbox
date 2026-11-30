# Options Pattern, Structured Logging & Middleware

## Why This Matters on a Real Team

Reading `process.env.RATE_LIMIT` directly inside business logic scatters untyped strings across the codebase and fails silently at runtime when an environment variable is misconfigured as `0` or empty. In the same way, logging interpolated strings like `console.log(\`Limit hit for ${clientId}\`)` dumps flat text that Datadog, Seq, or Application Insights cannot query by field. ASP.NET Core solves both problems with strongly typed **`IOptions<T>`** (validated at startup), structured **`ILogger<T>` message templates**, and composable **`RequestDelegate` middleware** that enforces cross-cutting policies before endpoints run.

## Syntax & Concept Walkthrough

Here is how familiar Node.js/Express configuration, logging, and middleware patterns translate to ASP.NET Core:

| Express / Fastify + Pino / Zod | ASP.NET Core | Why It Helps |
|---|---|---|
| `zod.parse(process.env)` config object | `IOptions<RateLimitSettings>` (`options.Value`) | Strongly typed POCO; easy to validate at startup and mock via `Options.Create(...)` |
| `logger.warn({ clientId, count }, "msg")` | `_logger.LogWarning("... {ClientId}: {Count}", clientId, count)` | Preserves named key-value pairs in log state for structured querying |
| `(req, res, next) => { ... next(); }` | Middleware with `RequestDelegate _next` + `InvokeAsync(HttpContext)` | Clean, DI-aware HTTP pipeline wrapper |
| Passing raw `process.env` everywhere | Injecting `IConfiguration` directly | **Avoid in domain services**—bind to `IOptions<T>` instead |

Below is how options binding, structured logging, and a `RequestDelegate` middleware connect together in a real API:

```csharp
// 1. Bind & validate options at startup in Program.cs
builder.Services
    .AddOptions<RateLimitSettings>()
    .Bind(builder.Configuration.GetSection("RateLimit"))
    .Validate(RateLimitPolicy.ValidateSettings, "Rate limit values must be >= 1.")
    .ValidateOnStart(); // Fails fast on boot instead of at 3 AM under load

// 2. Consume IOptions<T> and ILogger<T> in a policy or service
public sealed class QuotaGuard(IOptions<RateLimitSettings> options, ILogger<QuotaGuard> logger)
{
    private readonly RateLimitSettings _settings = options.Value;

    public bool Check(string tenantId, int count)
    {
        if (count >= _settings.MaxRequestsPerMinute)
        {
            // Named placeholders ({TenantId}, {Count}, {Limit}) are matched positionally
            // and stored as structured KeyValuePair<string, object?> properties!
            logger.LogWarning(
                "Quota exceeded for {TenantId}: {Count}/{Limit}",
                tenantId, count, _settings.MaxRequestsPerMinute);
            return false;
        }
        return true;
    }
}

// 3. Enforce the policy in ASP.NET Core Middleware using RequestDelegate
public sealed class RateLimitMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, RateLimitPolicy policy)
    {
        var clientId = context.Request.Headers["X-Client-Id"].ToString();
        if (!policy.Evaluate(clientId, currentRequests: 1))
        {
            context.Response.StatusCode = StatusCodes.Status429TooManyRequests;
            return; // Short-circuit pipeline; never calls next(context)
        }
        await next(context); // Hand off to the next middleware or endpoint
    }
}
```

Note that in unit tests you do **not** need a full DI host to construct `IOptions<T>`—ASP.NET Core provides `Options.Create(new RateLimitSettings { ... })` to wrap any settings object directly.

## Senior Watch-Out (Production Gotcha)

> **PR Review Red Flag #1: String interpolation (`$"..."`) inside `ILogger` calls**
> Passing an interpolated string to `ILogger` flattens your fields into plain text before the logger even sees them. You lose structured search (`ClientId == "client-a"`), blow up message-template cardinality in observability dashboards, and allocate strings even when the log level is disabled.
>
> ```csharp
> // ❌ Avoid: interpolated string — no "AccountId" key in structured log state!
> _logger.LogWarning($"Login throttle hit for {accountId}: {attempts}/{maxAttempts}");
>
> // ✅ Prefer: message template with named placeholders matched by positional args
> _logger.LogWarning(
>     "Login throttle hit for {AccountId}: {Attempts}/{MaxAttempts}",
>     accountId,
>     attempts,
>     maxAttempts);
> ```

## Guided Tour of the Starter Workspace

Check the two files on the right pane before editing:

- **`RateLimitPolicy.cs`** (editable):
  - `RateLimitSettings` defines `MaxRequestsPerMinute` and `WindowSeconds` (both default to `60`).
  - `RateLimitPolicy` already injects `IOptions<RateLimitSettings>` (unwrapped into `_settings`) and `ILogger<RateLimitPolicy>` (stored in `_logger`).
  - `ValidateSettings(RateLimitSettings settings)` and `Evaluate(string clientId, int currentRequests)` are currently stubbed to return `true`.
- **`RateLimitPolicyTests.cs`** (read-only xUnit suite):
  - Uses a custom `RecordingLogger<T>` that captures `(LogLevel Level, string Message, IReadOnlyList<KeyValuePair<string, object?>> State)`.
  - `ValidateSettings_RejectsZeroOrNegativeLimits` asserts `false` when either `MaxRequestsPerMinute` or `WindowSeconds` is `<= 0`, and `true` when both are positive.
  - `Evaluate_AllowsBelowLimitAndLogsStructuredWarningWhenExceeded` creates a policy with `MaxRequestsPerMinute = 5` via `Options.Create(...)`, verifies `4` returns `true` with no logs, and verifies `5` returns `false` with a single `LogLevel.Warning` entry whose structured `State` contains `Key == "ClientId"` and `Value == "client-a"`.

## Your Guided Mission

Complete `RateLimitPolicy` in `RateLimitPolicy.cs`:

1. Update `ValidateSettings(RateLimitSettings settings)` so it returns `true` only when **both** `settings.MaxRequestsPerMinute >= 1` and `settings.WindowSeconds >= 1`.
2. In `Evaluate(string clientId, int currentRequests)`, check whether `currentRequests >= _settings.MaxRequestsPerMinute`.
3. When the limit is reached or exceeded, call `_logger.LogWarning(...)` using a **message template** (no `$` prefix!) that includes the exact placeholder `{ClientId}` (along with the request count and limit), and return `false`.
4. When `currentRequests` is strictly below `_settings.MaxRequestsPerMinute`, return `true` without writing any log entry.
5. Run the tests and confirm both validation and structured-logging assertions pass.
