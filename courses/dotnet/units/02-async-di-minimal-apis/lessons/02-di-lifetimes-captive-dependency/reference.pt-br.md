# Referência: Lifetimes de DI, Escopos & Captive Dependencies

**Namespaces:** `Microsoft.Extensions.DependencyInjection`, `Microsoft.Extensions.Hosting`

## APIs de Registro na `IServiceCollection`

| Método | Lifetime (`ServiceLifetime`) | Escopo e Descarte (`Dispose`) | Casos de Uso Típicos |
|---|---|---|---|
| `AddSingleton<TService, TImpl>()` | `Singleton` | Criado 1 vez no `ServiceProvider` raiz; descartado no shutdown | Caches thread-safe, `IOptions<T>`, `ILogger<T>`, `BackgroundService` |
| `AddScoped<TService, TImpl>()` | `Scoped` | Criado 1 vez por request HTTP ou `IServiceScope`; descartado ao fim do escopo | EF Core `DbContext`, Unit of Work, contexto de usuário/tenant |
| `AddTransient<TService, TImpl>()` | `Transient` | Criado a cada injeção/resolução; descartado pelo escopo que o resolveu | Validadores, mapeadores e handlers leves sem estado |
| `TryAddScoped<TService, TImpl>()` | `Scoped` | Registra apenas se `TService` ainda não tiver registro | Extension methods reutilizáveis de bibliotecas/features |
| `AddKeyedScoped<TService, TImpl>(key)` | `Scoped` | Resolvido via `[FromKeyedServices(key)]` ou `GetRequiredKeyedService` | Múltiplas implementações nomeadas de uma interface (.NET 8+) |

## Matriz de Compatibilidade de Lifetimes (Checagem de Captive Dependency)

| Lifetime do Consumidor | Depende de `Singleton` | Depende de `Scoped` | Depende de `Transient` |
|---|---|---|---|
| **`Transient`** | Seguro | Seguro (vive enquanto durar o escopo) | Seguro |
| **`Scoped`** | Seguro | Seguro (compartilha o escopo da requisição) | Seguro |
| **`Singleton`** | Seguro | **BUG DE CAPTIVE DEPENDENCY** | Atenção (vira efetivamente `Singleton`) |

> **Regra Geral:** Um serviço só deve injetar dependências com lifetime **igual ou mais longo**. Injetar um serviço `Scoped` dentro de um `Singleton` (como um `BackgroundService` ou cache `Singleton`) aprisiona esse objeto entre threads para sempre.

## Padrões Prontos para Uso

### 1. Resolvendo Serviços `Scoped` com Segurança em um `BackgroundService` (`Singleton`)

```csharp
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

public sealed class BillingSyncWorker(IServiceScopeFactory scopeFactory) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            // CreateAsyncScope suporta serviços IDisposable e IAsyncDisposable
            await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
            var processor = scope.ServiceProvider.GetRequiredService<IInvoiceProcessor>();

            await processor.ProcessDueAsync(db, stoppingToken);
        }
    }
}
```

### 2. Detectando Captive Dependencies no Startup e em Testes Unitários

```csharp
var services = new ServiceCollection();
services.AddScoped<BillingDbContext>();
services.AddSingleton<TenantMetricsService>(); // Falharia se o ctor recebesse BillingDbContext

// O ASP.NET Core ativa ValidateScopes = true automaticamente em Development;
// ative ValidateScopes e ValidateOnBuild nos testes para falhar rápido:
using ServiceProvider provider = services.BuildServiceProvider(new ServiceProviderOptions
{
    ValidateScopes = true,
    ValidateOnBuild = true,
});

using IServiceScope scope = provider.CreateScope();
var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
```

## Pegadinhas Comuns em Produção

- **Mudar `DbContext` para `Singleton` para calar a validação:** O `DbContext` do EF Core **não** é thread-safe e mantém cache de entidades rastreadas; compartilhá-lo entre requisições causa `InvalidOperationException` e corrupção de dados.
- **Resolver serviços `Scoped` pelo `IServiceProvider` raiz:** Chamar `app.Services.GetRequiredService<MyScopedService>()` fora de um escopo dispara exceção (com `ValidateScopes`) ou vaza a instância até o shutdown. Use sempre `IServiceScopeFactory.CreateAsyncScope()`.
- **Esquecer `await using` / `using` nos escopos:** Deixar um escopo aberto sem descarte vaza conexões de banco e recursos `IDisposable`.
- **Injetar `Transient` `IDisposable` em um `Singleton`:** Embora `ValidateScopes` não bloqueie `Singleton` → `Transient`, o container raiz retém referências a todo `Transient` descartável resolvido pelo `Singleton` até o processo encerrar.
