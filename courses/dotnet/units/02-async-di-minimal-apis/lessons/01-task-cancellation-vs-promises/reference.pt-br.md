# Referência: `Task<T>`, `Task.WhenAll` & `CancellationToken`

**Namespaces:** `System.Threading`, `System.Threading.Tasks`, `System.Linq`

## APIs Principais de Async e Cancelamento

| Membro | Assinatura / Propósito | Observações |
|---|---|---|
| `Task` | Representa operação assíncrona sem valor de retorno | Use `Task.CompletedTask` em caminhos síncronos rápidos |
| `Task<TResult>` | Representa operação assíncrona que produz `TResult` | Use `Task.FromResult(val)` apenas em métodos não-`async` |
| `Task.WhenAll` | `Task<T[]> WhenAll<T>(IEnumerable<Task<T>> tasks)` | Aguarda todas em paralelo; preserva a ordem de entrada |
| `Task.WhenAny` | `Task<Task<T>> WhenAny<T>(IEnumerable<Task<T>> tasks)` | Conclui quando a primeira task termina (corridas/timeouts) |
| `Task.Delay` | `Task Delay(TimeSpan delay, CancellationToken ct)` | Timer não-bloqueante; lança `TaskCanceledException` ao cancelar |
| `CancellationToken` | Tipo por valor (`struct`); padrão é `CancellationToken.None` | Passe como último parâmetro (`ct = default`) em APIs async |
| `ThrowIfCancellationRequested()` | `void ThrowIfCancellationRequested()` | Lança `OperationCanceledException` imediatamente se cancelado |
| `CancellationTokenSource` | Controla `.Token`, `.Cancel()`, `.CancelAfter(TimeSpan)` | Sempre descarte (`using`); implementa `IDisposable` |

## Mapeamento de JS/TS `Promise<T>` para .NET `Task<T>`

| JavaScript / TypeScript | .NET / C# | Diferença Chave de Comportamento |
|---|---|---|
| `async () => Promise<T>` | `async Task<T>` | O método executa de forma síncrona até o primeiro `await` pendente |
| `Promise.all(items.map(fn))` | `await Task.WhenAll(items.Select(fn))` | `Select` é lazy; `WhenAll` materializa e inicia todas as tasks juntas |
| `Promise.race(...)` | `await Task.WhenAny(...)` | Retorna a `Task` vencedora, que você ainda precisa `await`ar |
| `AbortSignal` | `CancellationToken` | Struct (nunca `null`); cooperativo — precisa ser repassado |
| `signal.throwIfAborted()` | `ct.ThrowIfCancellationRequested()` | Checagem padrão de cancelamento cooperativo |
| `AbortSignal.any([a, b])` | `CancellationTokenSource.CreateLinkedTokenSource(a, b)` | Combina múltiplos tokens (ex.: abort HTTP + timeout) |

## Padrões Prontos para Uso

### 1. Fan-Out Concorrente com `Task.WhenAll` e `CancellationToken`

```csharp
using System.Threading;
using System.Threading.Tasks;

public sealed class PriceQuoteAggregator
{
    public static async Task<IReadOnlyList<decimal>> FetchQuotesAsync(
        IReadOnlyList<string> skuCodes,
        Func<string, CancellationToken, Task<decimal>> quoteProvider,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (skuCodes.Count == 0)
        {
            return [];
        }

        // Projeção lazy; Task.WhenAll enumera e dispara todas as tasks em paralelo
        IEnumerable<Task<decimal>> pending =
            skuCodes.Select(sku => quoteProvider(sku, cancellationToken));

        // Retorna decimal[] na ordem exata de skuCodes
        return await Task.WhenAll(pending);
    }
}
```

### 2. Combinando Cancelamento da Requisição com Timeout por Chamada

```csharp
using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(3));
using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(
    httpContext.RequestAborted,
    timeoutCts.Token);

try
{
    var quotes = await PriceQuoteAggregator.FetchQuotesAsync(
        skus, client.GetQuoteAsync, linkedCts.Token);
}
catch (OperationCanceledException) when (httpContext.RequestAborted.IsCancellationRequested)
{
    // Cliente desconectou — encerre sem gerar pico falso de erros no log
}
```

## Pegadinhas Comuns em Produção

- **Sync-over-async (`.Result` / `.Wait()` / `.GetAwaiter().GetResult()`):** Bloqueia uma worker thread do ThreadPool esperando I/O, causando **thread pool starvation** e timeouts em cascata sob carga. Sempre faça `await` ponta a ponta.
- **`await` sequencial acidental em loop:** Escrever `await FetchAsync(id, ct)` dentro de um `foreach` não trava a thread, mas serializa chamadas de rede independentes em vez de paralelizar com `Task.WhenAll`.
- **Descartar ou substituir `CancellationToken`:** Passar `CancellationToken.None` no lugar do token recebido desperdiça conexões de banco e cota de APIs externas após o cliente desconectar.
- **Métodos `async void`:** Exceções lançadas em `async void` derrubam o processo em vez de falhar uma `Task`. Use `async Task` em todo lugar (exceto event handlers de UI).
- **`OperationCanceledException` vs `TaskCanceledException`:** `TaskCanceledException` herda de `OperationCanceledException`; sempre capture ou valide `OperationCanceledException`.
