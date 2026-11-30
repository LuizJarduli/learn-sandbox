# Lifetimes de DI & Captive Dependencies

## Por Que Isso Importa em um Time Real

No Express ou Fastify, você costuma criar singletons no nível de módulo e pendurar dados da requisição em `req` manualmente. O ASP.NET Core já traz um container nativo de **Dependency Injection (DI)** que instancia e descarta (`Dispose`) cada serviço para você. Escolher o lifetime errado gera um dos incidentes mais traiçoeiros de produção em `.NET`: a **captive dependency**, quando um objeto por requisição (como o `DbContext` do EF Core) fica preso dentro de um `Singleton` global. Como o `DbContext` não é thread-safe e mantém entidades em cache, requisições simultâneas colidem causando `InvalidOperationException`, leituras obsoletas ou vazamento de dados entre clientes.

## Guia de Sintaxe e Conceitos

Todo serviço registrado na `IServiceCollection` segue um destes três lifetimes:

| Equivalente em Node.js / TS | Registro no ASP.NET Core | Quando é Criado | Uso Ideal |
|---|---|---|---|
| Singleton de módulo (`export const cache = ...`) | `services.AddSingleton<T>()` | Uma vez por processo da aplicação | `IOptions<T>`, `ILogger<T>`, `HttpClientFactory`, caches thread-safe |
| Anexado a `req` / `AsyncLocalStorage` | `services.AddScoped<T>()` | Uma vez por requisição HTTP (ou escopo explícito) | EF Core `DbContext`, contexto de usuário/correlação, Unit of Work |
| `new Helper()` a cada uso | `services.AddTransient<T>()` | A cada injeção no construtor | Validadores e mapeadores leves sem estado |

Veja como registrar lifetimes no `Program.cs` e como um `BackgroundService` (`Singleton`) abre um escopo `Scoped` com segurança:

```csharp
// Registrando lifetimes na IServiceCollection
builder.Services.AddSingleton<OrderMetricsCache>();                // 1 instância para toda a app
builder.Services.AddScoped<AppDbContext>();                        // 1 instância por request HTTP
builder.Services.AddScoped<IOutboxRepository, OutboxRepository>(); // compartilha o DbContext do request
builder.Services.AddTransient<OrderValidator>();                   // nova instância a cada injeção

// BackgroundService é SEMPRE Singleton — ele roda fora de requisições HTTP!
public sealed class OutboxWorker(IServiceScopeFactory scopeFactory) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            // Abre um escopo de DI isolado por ciclo e descarta tudo ao sair do bloco
            await using var scope = scopeFactory.CreateAsyncScope();
            var repo = scope.ServiceProvider.GetRequiredService<IOutboxRepository>();

            await repo.DispatchPendingAsync(stoppingToken);
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}
```

Duas regras deixam o raciocínio de lifetimes simples:
1. **Regra de direção:** Um serviço pode depender de outro com lifetime **igual ou mais longo** (`Scoped` → `Scoped` ou `Singleton`; `Transient` → qualquer um), mas um `Singleton` **nunca** deve receber um `Scoped` diretamente no construtor.
2. **Validação de escopo em Development:** O ASP.NET Core ativa `ValidateScopes = true` automaticamente em `Development` (e em testes via `BuildServiceProvider(validateScopes: true)`), disparando erro já na inicialização se detectar uma captive dependency.

## Alerta Sênior (Pegadinha de Produção)

> **Sinal Vermelho #1 em Code Review: Injetar serviço `Scoped` dentro de `Singleton` (Captive Dependency)**
> Nunca injete `AppDbContext` ou um repositório `Scoped` direto no construtor de um cache `Singleton` ou de um `BackgroundService` — e jamais tente "resolver" o erro mudando o `DbContext` para `Singleton` (ele **não** é thread-safe!).
>
> ```csharp
> // ❌ Evite: AppDbContext (Scoped) fica aprisionado no Singleton entre requisições
> public sealed class OrderMetricsCache(AppDbContext db) { /* bug de concorrência! */ }
>
> // ✅ Prefira: alinhe os lifetimes (torne o consumidor Scoped) OU crie um escopo por operação
> public sealed class OrderMetricsCache(IServiceScopeFactory scopeFactory)
> {
>     public async Task RefreshAsync(CancellationToken ct)
>     {
>         await using var scope = scopeFactory.CreateAsyncScope();
>         var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
>         // consulta segura; o db é descartado ao fim do bloco `using`
>     }
> }
> ```

## Tour Guiado pelo Diagnóstico de Cenários

Esta lição é um **diagnóstico de arquitetura em produção** — não há arquivos de código para editar. No painel ao lado, você vai analisar três cenários reais de DI:

- **Cenário 1 (`q1-captive-dbcontext`)**: Um `OrderMetricsCache` (`Singleton`) recebe `AppDbContext` (`Scoped`) no construtor. Avalie o efeito em produção e em Development.
- **Cenário 2 (`q2-background-worker`)**: Um `OutboxWorker : BackgroundService` (`Singleton`) precisa de um `IOutboxRepository` (`Scoped`) novo a cada ciclo de polling. Escolha a correção idiomática em `.NET`.
- **Cenário 3 (`q3-lifetime-match`)**: Escolha o lifetime exato para um contexto de usuário/correlação compartilhado dentro de uma requisição HTTP, mas isolado entre requisições.

## Sua Missão Guiada

Resolva os três cenários no painel interativo aplicando o modelo mental acima:

1. Em cada pergunta, identifique primeiro o **lifetime do consumidor** (lembre: `BackgroundService` é `Singleton`, enquanto endpoints HTTP rodam dentro de um escopo por requisição).
2. Compare com o **lifetime da dependência** e pergunte: *Esse objeto pode sobreviver além do seu escopo ou ser usado por duas threads ao mesmo tempo?*
3. Descarte atalhos perigosos que quebram thread safety (como tornar `DbContext` `Singleton`) ou mitos (o container de DI nunca "renova" automaticamente um parâmetro já injetado no construtor).
4. Envie suas respostas e leia cada explicação para consolidar o padrão antes da Lição 03.
