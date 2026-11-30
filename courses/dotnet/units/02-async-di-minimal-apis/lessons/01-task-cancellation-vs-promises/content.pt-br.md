# `Task<T>` & `CancellationToken` vs Promises

## Por Que Isso Importa em um Time Real

No Node.js, uma `Promise<T>` roda em um único event loop; travar a CPU congela o processo inteiro. No `.NET`, o ASP.NET Core distribui requisições e continuações assíncronas em um **ThreadPool** compartilhado. Quando alguém chama `.Result` ou `.Wait()` em uma `Task` (o famoso **sync-over-async**), uma thread do ThreadPool fica bloqueada sem fazer nada enquanto espera o I/O terminar. Em picos de tráfego, as threads acabam, a latência dispara e endpoints saudáveis começam a dar timeout (**thread pool starvation**). Pior ainda: ignorar `CancellationToken` faz sua API continuar executando queries SQL e chamadas HTTP mesmo depois de o cliente já ter fechado a aba ou o gateway ter estourado o timeout.

## Guia de Sintaxe e Conceitos

Pense em `Task<T>` como a `Promise<T>` do C# e em `CancellationToken` como o `AbortSignal` — com algumas regras de sintaxe próprias do `.NET`:

| JavaScript / TypeScript | C# / .NET | O Que Lembrar |
|---|---|---|
| `async function(): Promise<T>` | `async Task<T>` | `async` libera o `await` e empacota o retorno em `Task<T>` automaticamente |
| `Promise.all(ids.map(fn))` | `await Task.WhenAll(ids.Select(fn))` | Dispara todas as tasks em paralelo e preserva a ordem de entrada |
| `AbortSignal` | `CancellationToken` | Tipo por valor (`struct`); padrão é `CancellationToken.None` (nunca `null`) |
| `signal.throwIfAborted()` | `ct.ThrowIfCancellationRequested()` | Lança `OperationCanceledException` imediatamente se já cancelado |
| `new AbortController()` | `new CancellationTokenSource()` | Controla `.Token` e `.Cancel()`; sempre faça `using` para liberar |
| `Promise.resolve(value)` | `Task.FromResult(value)` | Só é útil em métodos não-`async` retornando um valor já pronto |

Veja como essas peças se encaixam em um helper assíncrono em lote:

```csharp
// Func<string, CancellationToken, Task<string>> equivale em TS a:
// (id: string, signal: AbortSignal) => Promise<string>
public static async Task<IReadOnlyList<string>> LoadUsersAsync(
    IReadOnlyList<string> userIds,
    Func<string, CancellationToken, Task<string>> fetchUser,
    CancellationToken cancellationToken = default) // opcional; padrão é CancellationToken.None
{
    // 1. Falhe rápido antes de iniciar I/O se o chamador já cancelou
    cancellationToken.ThrowIfCancellationRequested();

    // 2. Projete cada ID em uma Task<string> (repassando o token!)
    IEnumerable<Task<string>> pendingTasks =
        userIds.Select(id => fetchUser(id, cancellationToken));

    // 3. Aguarde todas em paralelo; Task.WhenAll retorna string[] na ordem original
    //    (e string[] já implementa IReadOnlyList<string>)
    return await Task.WhenAll(pendingTasks);
}
```

Fique atento a dois detalhes que costumam pegar quem vem de TypeScript:
1. **`ids.Select(...)` é lazy (preguiçoso)** — cada chamada a `loader` só dispara quando `Task.WhenAll(...)` enumera a sequência, iniciando todas as tasks antes de aguardar a conclusão.
2. **Um método `async` não precisa de `Task.FromResult(...)`.** Ao adicionar `async`, basta fazer `return await Task.WhenAll(tasks);` que o compilador cuida do retorno `Task<IReadOnlyList<string>>`.

## Alerta Sênior (Pegadinha de Produção)

> **Sinal Vermelho #1 em Code Review: Sync-over-async (`.Result` / `.Wait()`) e token ignorado**
> Nunca bloqueie uma `Task` com `.Result` ou `.Wait()`, e nunca substitua o `cancellationToken` recebido por `CancellationToken.None`. Cuidado também com `await` dentro de um `foreach` quando você precisa de concorrência — ele não bloqueia a thread, *mas* executa item por item em série em vez de em paralelo.
>
> ```csharp
> // ❌ Evite: prende thread do ThreadPool, roda em série e ignora cancelamento
> foreach (var orderId in orderIds)
> {
>     results.Add(fetchOrderAsync(orderId, CancellationToken.None).Result);
> }
>
> // ✅ Prefira: falha rápida no cancelamento, fan-out paralelo e await ponta a ponta
> ct.ThrowIfCancellationRequested();
> var pending = orderIds.Select(orderId => fetchOrderAsync(orderId, ct));
> return await Task.WhenAll(pending);
> ```

## Tour Guiado pelo Workspace Inicial

Explore os arquivos no painel do workspace para ver o que já está montado:

- **`BatchFetcher.cs`** (editável): Traz `public static class BatchFetcher` com `FetchAllAsync(IReadOnlyList<string> ids, Func<string, CancellationToken, Task<string>> loader, CancellationToken cancellationToken = default)`. Hoje o método **não** é `async`, percorre os itens em série usando `.Result`, passa `CancellationToken.None` e envolve a lista em `Task.FromResult`.
- **`BatchFetcherTests.cs`** (suíte xUnit somente leitura):
  - `FetchAllAsync_RunsConcurrentlyAndPreservesOrder` chama `FetchAllAsync` com `["a", "b", "c"]` e um `Task.Delay` de 35 ms, verificando a ordem exata `["val:a", "val:b", "val:c"]` **e** `maxConcurrent >= 2` (comprovando paralelismo real).
  - `FetchAllAsync_RespectsCancellationToken` cancela um `CancellationTokenSource` antes de chamar `FetchAllAsync` e exige que `OperationCanceledException` seja lançada.

## Sua Missão Guiada

Refatore `BatchFetcher.FetchAllAsync` em `BatchFetcher.cs` mantendo a assinatura pública intacta:

1. Adicione o modificador `async` a `FetchAllAsync` para usar `await` diretamente em vez de `Task.FromResult`.
2. Chame `cancellationToken.ThrowIfCancellationRequested()` logo no início do método para abortar imediatamente se o token já estiver cancelado.
3. Substitua o `foreach` + `.Result` por uma projeção LINQ `.Select(...)` chamando `loader(id, cancellationToken)` — repassando o `cancellationToken` recebido em vez de `CancellationToken.None`.
4. Aguarde todas as tasks em paralelo com `await Task.WhenAll(...)` e retorne o resultado diretamente (a ordem de entrada é preservada automaticamente).
5. Execute os testes e valide que tanto a execução concorrente quanto o cancelamento passam.
