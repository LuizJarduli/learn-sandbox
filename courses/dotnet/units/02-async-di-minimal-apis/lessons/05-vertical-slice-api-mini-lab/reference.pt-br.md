# Referência: Minimal APIs em Fatia Vertical & Testes de DI

**Namespaces:** `Microsoft.Extensions.DependencyInjection`, `Microsoft.Extensions.Options`, `Microsoft.AspNetCore.Http`, `Microsoft.AspNetCore.Http.HttpResults`, `System.Collections.Concurrent`

## Mapa de Camadas da Fatia Vertical

| Camada da Fatia | Lifetime / Tipo | Responsabilidade |
|---|---|---|
| **Registro da Fatia** | `public static IServiceCollection AddXxxSlice(this IServiceCollection services, ...)` | Configura `IOptions<T>` e registra lifetimes de store e serviço |
| **Store em Memória** | `Singleton` (`ConcurrentDictionary<TKey, TValue>`) | Estado thread-safe compartilhado entre escopos de requisição |
| **Serviço de Aplicação** | `Scoped` (`IXxxService` → `XxxService`) | Aplica regras de negócio, `CancellationToken` e limites de `IOptions<T>` |
| **Handler do Endpoint** | `public static async Task<Results<...>>` | Valida DTOs, chama o serviço e mapeia exceções para `TypedResults` |
| **Teste de Integração da Fatia** | `ServiceCollection` + `BuildServiceProvider(validateScopes: true)` | Verifica lifetimes, isolamento de escopo e resultados HTTP sem Kestrel |

## APIs Principais Entre as Costuras da Fatia

| API | Assinatura / Uso | Propósito |
|---|---|---|
| `services.Configure<T>` | `services.Configure<TOptions>(o => o.Limit = max)` | Registra um delegate `IConfigureOptions<T>` lido por `IOptions<T>` |
| `ConcurrentDictionary<K, V>` | Dicionário thread-safe (`_items[key] = val;`) | Leituras/escritas concorrentes seguras em um store `Singleton` |
| `ArgumentException` | `throw new ArgumentException("msg", nameof(arg))` | Protege contratos do serviço contra argumentos vazios/inválidos |
| `InvalidOperationException` | `throw new InvalidOperationException("msg")` | Sinaliza conflito de estado/cota de domínio (mapeado para `409 Conflict`) |
| `TypedResults.Conflict` | `TypedResults.Conflict<string>(ex.Message)` | Produz `409 Conflict` com mensagem de erro no corpo |
| `BuildServiceProvider(true)` | `services.BuildServiceProvider(validateScopes: true)` | Lança erro imediato se um `Singleton` capturar dependência `Scoped` |

## Padrões Prontos para Uso

### 1. Registro de DI da Fatia e Serviço Thread-Safe com `IOptions<T>`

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

### 2. Mapeamento no Endpoint Async e Verificação de Escopo de DI em Memória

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

// Teste da fatia no xUnit:
await using var provider = new ServiceCollection()
    .AddReservationSlice(maxActive: 1)
    .BuildServiceProvider(validateScopes: true);

await using var scope1 = provider.CreateAsyncScope();
await using var scope2 = provider.CreateAsyncScope();
Assert.NotSame(
    scope1.ServiceProvider.GetRequiredService<IReservationService>(),
    scope2.ServiceProvider.GetRequiredService<IReservationService>());
```

## Pegadinhas Comuns em Produção

- **Inverter lifetimes `Singleton` e `Scoped`:** Registrar o serviço como `Singleton` quebra o isolamento por requisição (e vira captive dependency assim que entrar um `DbContext` `Scoped`); registrar o store em memória como `Scoped` apaga os dados a cada request.
- **Capturar `Exception` genérica no endpoint:** Engolir `Exception` mascara bugs reais (`NullReferenceException`, `OperationCanceledException`) como respostas `409` ou `400`. Capture apenas exceções de domínio específicas como `InvalidOperationException`.
- **Perder o `CancellationToken` entre endpoint e store:** Sempre repasse `ct` do parâmetro da Minimal API pelo serviço até cada chamada assíncrona do store/banco.
- **Omitir `validateScopes: true` em testes de DI:** Sem `validateScopes: true`, captive dependencies passam silenciosamente nos testes unitários e só quebram em `Development` ou produção.
