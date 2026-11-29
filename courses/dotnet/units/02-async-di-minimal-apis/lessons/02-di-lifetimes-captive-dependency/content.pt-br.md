# Lifetimes de DI & Captive Dependencies

O `.NET` traz um container nativo de **Dependency Injection (DI)**. Escolher o lifetime correto evita bugs sutis de concorrência e memória:

| Lifetime | Criado quando | Casos de uso comuns |
|---|---|---|
| **`Singleton`** | Uma vez por processo | Configuração (`IOptions<T>`), `HttpClientFactory`, caches stateless, `ILogger` |
| **`Scoped`** | Uma vez por requisição HTTP (ou `CreateAsyncScope()`) | EF Core `DbContext`, contexto do usuário, Unit of Work |
| **`Transient`** | A cada injeção em construtor | Mappers leves stateless, validadores |

## Regra de Ouro: Sem Captive Dependencies

Nunca injete um serviço de vida **curta** (`Scoped`) em um serviço de vida **longa** (`Singleton`). Se um `Singleton` precisa de um serviço `Scoped`, injete `IServiceScopeFactory` e abra um escopo por operação.

Diagnostique os três cenários de DI abaixo.
