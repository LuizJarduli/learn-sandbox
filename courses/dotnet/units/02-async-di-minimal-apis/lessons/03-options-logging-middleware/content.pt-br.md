# Options Pattern, Logging Estruturado & Middleware

## Por Que Isso Importa em um Time Real

Ler `process.env.RATE_LIMIT` direto no meio da regra de negócio espalha strings sem tipagem pelo projeto e só quebra em runtime quando uma variável vem como `0` ou vazia. Da mesma forma, gravar logs com interpolação tipo `console.log(\`Limite atingido para ${clientId}\`)` gera texto solto que Datadog, Seq ou Application Insights não conseguem filtrar por campo. O ASP.NET Core resolve ambos os problemas com **`IOptions<T>`** fortemente tipado (validado na inicialização), **message templates estruturados no `ILogger<T>`** e **`Middleware` com `RequestDelegate`** para aplicar políticas transversais antes dos endpoints.

## Guia de Sintaxe e Conceitos

Veja como os padrões de configuração, logging e middleware de Express/Fastify se traduzem para o ASP.NET Core:

| Express / Fastify + Pino / Zod | ASP.NET Core | Por Que Ajuda |
|---|---|---|
| `zod.parse(process.env)` | `IOptions<RateLimitSettings>` (`options.Value`) | POCO tipado; fácil validar no boot e instanciar em testes com `Options.Create(...)` |
| `logger.warn({ clientId, count }, "msg")` | `_logger.LogWarning("... {ClientId}: {Count}", clientId, count)` | Preserva pares chave-valor estruturados no estado do log |
| `(req, res, next) => { ... next(); }` | Middleware com `RequestDelegate _next` + `InvokeAsync(HttpContext)` | Pipeline HTTP limpo e integrado ao DI |
| Ler `process.env` em qualquer lugar | Injetar `IConfiguration` direto nos serviços | **Evite no domínio** — prefira vincular a `IOptions<T>` |

Veja como opções tipadas, logging estruturado e um middleware com `RequestDelegate` se conectam em uma API real:

```csharp
// 1. Vincule e valide configurações no startup em Program.cs
builder.Services
    .AddOptions<RateLimitSettings>()
    .Bind(builder.Configuration.GetSection("RateLimit"))
    .Validate(RateLimitPolicy.ValidateSettings, "Os limites devem ser >= 1.")
    .ValidateOnStart(); // Falha já no boot, nunca de madrugada em produção

// 2. Consuma IOptions<T> e ILogger<T> no serviço ou política
public sealed class QuotaGuard(IOptions<RateLimitSettings> options, ILogger<QuotaGuard> logger)
{
    private readonly RateLimitSettings _settings = options.Value;

    public bool Check(string tenantId, int count)
    {
        if (count >= _settings.MaxRequestsPerMinute)
        {
            // Placeholders nomeados ({TenantId}, {Count}, {Limit}) casam por posição
            // e viram propriedades KeyValuePair<string, object?> pesquisáveis!
            logger.LogWarning(
                "Quota exceeded for {TenantId}: {Count}/{Limit}",
                tenantId, count, _settings.MaxRequestsPerMinute);
            return false;
        }
        return true;
    }
}

// 3. Aplique a política em um Middleware ASP.NET Core via RequestDelegate
public sealed class RateLimitMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, RateLimitPolicy policy)
    {
        var clientId = context.Request.Headers["X-Client-Id"].ToString();
        if (!policy.Evaluate(clientId, currentRequests: 1))
        {
            context.Response.StatusCode = StatusCodes.Status429TooManyRequests;
            return; // Interrompe o pipeline sem chamar next(context)
        }
        await next(context); // Segue para o próximo middleware ou endpoint
    }
}
```

Nos testes unitários você não precisa subir um container de DI completo para criar `IOptions<T>`: basta usar `Options.Create(new RateLimitSettings { ... })`.

## Alerta Sênior (Pegadinha de Produção)

> **Sinal Vermelho #1 em Code Review: Interpolação de string (`$"..."`) dentro do `ILogger`**
> Passar uma string interpolada ao `ILogger` achata tudo em texto puro antes mesmo de o logger receber a chamada. Você perde a busca estruturada (`ClientId == "client-a"`), explode a cardinalidade de templates nos dashboards de observabilidade e aloca strings mesmo quando o nível de log está desativado.
>
> ```csharp
> // ❌ Evite: string interpolada — nenhuma chave "AccountId" vai para o estado estruturado!
> _logger.LogWarning($"Login throttle hit for {accountId}: {attempts}/{maxAttempts}");
>
> // ✅ Prefira: message template com placeholders nomeados e argumentos posicionais
> _logger.LogWarning(
>     "Login throttle hit for {AccountId}: {Attempts}/{MaxAttempts}",
>     accountId,
>     attempts,
>     maxAttempts);
> ```

## Tour Guiado pelo Workspace Inicial

Inspecione os dois arquivos no painel ao lado antes de codar:

- **`RateLimitPolicy.cs`** (editável):
  - `RateLimitSettings` define `MaxRequestsPerMinute` e `WindowSeconds` (ambos com padrão `60`).
  - `RateLimitPolicy` já recebe `IOptions<RateLimitSettings>` (salvo em `_settings`) e `ILogger<RateLimitPolicy>` (salvo em `_logger`).
  - `ValidateSettings(RateLimitSettings settings)` e `Evaluate(string clientId, int currentRequests)` estão como stubs retornando `true`.
- **`RateLimitPolicyTests.cs`** (suíte xUnit somente leitura):
  - Usa um `RecordingLogger<T>` que grava `(LogLevel Level, string Message, IReadOnlyList<KeyValuePair<string, object?>> State)`.
  - `ValidateSettings_RejectsZeroOrNegativeLimits` valida `false` quando `MaxRequestsPerMinute` ou `WindowSeconds` é `<= 0` e `true` quando ambos são positivos.
  - `Evaluate_AllowsBelowLimitAndLogsStructuredWarningWhenExceeded` instancia a política com `MaxRequestsPerMinute = 5` via `Options.Create(...)`, confere que `4` retorna `true` sem logar nada e que `5` retorna `false` gerando um único `LogLevel.Warning` cujo `State` contém `Key == "ClientId"` e `Value == "client-a"`.

## Sua Missão Guiada

Implemente `RateLimitPolicy` em `RateLimitPolicy.cs`:

1. Atualize `ValidateSettings(RateLimitSettings settings)` para retornar `true` apenas quando **ambos** `settings.MaxRequestsPerMinute >= 1` e `settings.WindowSeconds >= 1`.
2. Em `Evaluate(string clientId, int currentRequests)`, verifique se `currentRequests >= _settings.MaxRequestsPerMinute`.
3. Quando o limite for atingido ou ultrapassado, chame `_logger.LogWarning(...)` com um **message template** (sem o prefixo `$`!) contendo exatamente o placeholder `{ClientId}` (além da contagem e do limite) e retorne `false`.
4. Quando `currentRequests` estiver abaixo de `_settings.MaxRequestsPerMinute`, retorne `true` sem registrar nenhum log.
5. Rode os testes e confirme que tanto a validação de opções quanto o log estruturado passam.
