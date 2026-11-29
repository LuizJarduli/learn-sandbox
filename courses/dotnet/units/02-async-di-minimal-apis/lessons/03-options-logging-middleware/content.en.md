# Options Pattern, Structured Logging & Middleware

Instead of scattering `process.env.RATE_LIMIT` reads everywhere, ASP.NET Core binds configuration sections into strongly typed classes via **`IOptions<T>`** and validates them on startup.

For observability, **`ILogger<T>`** uses **structured message templates** (`"{ClientId}"`), NOT C# string interpolation (`$"{clientId}"`). Message templates preserve named fields in Application Insights / OpenTelemetry and avoid string allocations when the log level is disabled.

## Your Task (`RateLimitPolicy.cs`)

1. Validate `RateLimitSettings.MaxRequestsPerMinute` (must be `>= 1`; return `false` or throw `ArgumentOutOfRangeException` on invalid config in `ValidateSettings`).
2. In `Evaluate(string clientId, int currentRequests)`:
   - Return `true` when `currentRequests < settings.MaxRequestsPerMinute`.
   - When `currentRequests >= settings.MaxRequestsPerMinute`, emit a `LogWarning` with structured parameters (`clientId`, `currentRequests`, `settings.MaxRequestsPerMinute`) and return `false`.
