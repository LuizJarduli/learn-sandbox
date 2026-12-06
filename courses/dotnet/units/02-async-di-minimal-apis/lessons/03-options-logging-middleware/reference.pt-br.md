# Referência: `IOptions<T>`, `ILogger<T>` Estruturado & Middleware

**Namespaces:** `Microsoft.Extensions.Options`, `Microsoft.Extensions.Logging`, `Microsoft.AspNetCore.Http`, `Microsoft.AspNetCore.Builder`

## Interfaces e Registro do Options Pattern

| Tipo / Método | Lifetime no DI | Recarrega ao Mudar Config? | Quando Usar |
|---|---|---|---|
| `IOptions<T>` | `Singleton` | Não (lido uma vez no startup) | Configurações padrão injetadas em serviços `Singleton` ou `Scoped` |
| `IOptionsSnapshot<T>` | `Scoped` | Sim (recomputado por request) | Serviços `Scoped` que precisam de reload ao vivo do `appsettings.json` |
| `IOptionsMonitor<T>` | `Singleton` | Sim (via `.CurrentValue` / `.OnChange`) | Serviços `Singleton` que precisam reagir a mudanças em tempo real |
| `Options.Create(instance)` | N/A (helper) | Não | Testes unitários rápidos sem subir um container de DI |

**Cadeia Fluente de Validação no Startup (`OptionsBuilder<T>`):**
- `services.AddOptions<T>().BindConfiguration("SectionName")` — faz binding do POCO a partir de `IConfiguration`
- `.ValidateDataAnnotations()` — valida `[Required]`, `[Range(1, 100)]`, etc.
- `.Validate(fn, "error message")` — executa predicado de validação customizado
- `.ValidateOnStart()` — lança `OptionsValidationException` imediatamente no boot do host

## APIs de `ILogger<T>` Estruturado e Message Templates

| API / Sintaxe | Comportamento | Exemplo |
|---|---|---|
| `logger.LogInformation(template, args...)` | Captura propriedades nomeadas no `State` do log | `logger.LogInformation("Paid {OrderId} in {Ms}ms", id, ms)` |
| `logger.LogWarning(template, args...)` | Loga aviso com binding posicional do template | `logger.LogWarning("Retry {Attempt}/{Max} for {Host}", n, max, host)` |
| `logger.LogError(ex, template, args...)` | Anexa stack trace da `Exception` + propriedades | `logger.LogError(ex, "Webhook failed for {TenantId}", tenant)` |
| `using (logger.BeginScope(...))` | Anexa campos de correlação a todos os logs do bloco | `using (logger.BeginScope(new { CorrelationId = id }))` |
| Operador `{@Obj}` (destructuring) | Serializa propriedades do objeto (sinks JSON/Serilog) | `logger.LogDebug("Payload {@Event}", evt)` |

## Padrões Prontos para Uso

### 1. Options Fortemente Tipadas, Validação no Startup e Teste Unitário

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

// Teste unitário sem host de DI:
var opts = Options.Create(new WebhookSettings { SigningSecret = "dev-secret-123456", MaxClockSkewSeconds = 30 });
```

### 2. Middleware por Convenção (`RequestDelegate`) e Logging Estruturado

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
            return; // Interrompe o pipeline
        }

        await next(context); // Chama o próximo middleware / endpoint
    }
}
```

## Pegadinhas Comuns em Produção

- **Interpolação de string (`$"..."`) no `ILogger`:** `_logger.LogWarning($"User {id} failed")` achata a mensagem em texto puro, destrói as chaves estruturadas no `State` (`{UserId}`) e aloca strings mesmo com o `LogLevel` desabilitado. Use sempre message templates.
- **Desalinhamento de placeholders:** Os placeholders são vinculados **por posição**, não pelo nome da variável; a ordem dos argumentos deve casar exatamente com `{First}`, `{Second}` no template.
- **Injetar `IConfiguration` nos serviços:** Acopla a regra de negócio a chaves em string (`config["Section:Key"]`) e só falha em runtime. Faça binding para `IOptions<T>` com `.ValidateOnStart()`.
- **Escrever na resposta e depois chamar `await next(context)`:** Alterar `StatusCode` ou escrever em `Response.Body` após `next` iniciar o stream dispara `InvalidOperationException` ("Headers are read-only"). Retorne imediatamente ao fazer short-circuit.
