# Options Pattern, Logging Estruturado & Middleware

Em vez de espalhar leituras de `process.env`, o ASP.NET Core faz bind de seções de configuração em classes fortemente tipadas via **`IOptions<T>`**.

Para observabilidade, **`ILogger<T>`** usa **message templates estruturados** (`"{ClientId}"`), e NÃO interpolação (`$"{clientId}"`). Templates preservam campos indexados no Application Insights / OpenTelemetry.

## Sua Tarefa (`RateLimitPolicy.cs`)

1. Implemente `ValidateSettings(RateLimitSettings settings)` retornando `true` apenas quando `MaxRequestsPerMinute >= 1` e `WindowSeconds >= 1`.
2. Em `Evaluate(string clientId, int currentRequests)`:
   - Retorne `true` quando `currentRequests < _settings.MaxRequestsPerMinute`.
   - Quando exceder ou igualar o limite, registre `LogWarning` estruturado com `{ClientId}`, `{CurrentRequests}` e `{Limit}` e retorne `false`.
