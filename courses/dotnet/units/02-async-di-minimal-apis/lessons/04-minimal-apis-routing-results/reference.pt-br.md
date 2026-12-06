# Referência: Minimal APIs, Roteamento & `TypedResults`

**Namespaces:** `Microsoft.AspNetCore.Builder`, `Microsoft.AspNetCore.Http`, `Microsoft.AspNetCore.Http.HttpResults`

## Mapeamento de Rotas e Origens de Parameter Binding

| API / Origem do Parâmetro | Exemplo | Comportamento |
|---|---|---|
| `app.MapGroup("/prefix")` | `var group = app.MapGroup("/products");` | Compartilha prefixo, filtros, tags e auth entre endpoints |
| `MapGet` / `MapPost` / `MapPut` / `MapDelete` | `group.MapGet("/{id}", Handler)` | Mapeia verbo HTTP + template de rota para handler estático/lambda |
| Parâmetro de rota | `string id` com `"/{id}"` (ou `Guid id` com `"/{id:guid}"`) | Vinculado dos segmentos da URL; constraints retornam `404` se falhar |
| Query string | `int page = 1` ou `[FromQuery] string? q` | Binding automático para tipos primitivos ou com `TryParse` |
| Corpo JSON | `CreateProductInput input` em `POST`/`PUT` | Desserializado do JSON da requisição (`400` se JSON inválido) |
| Serviço de DI e tipos especiais | `IProductStore store, CancellationToken ct` | Resolvidos automaticamente do container de DI ou `HttpContext` |

## Métodos de Fábrica `TypedResults` e Unions `Results<...>`

| Chamada de Fábrica | Tipo `IResult` Concreto | Status Code e Payload |
|---|---|---|
| `TypedResults.Ok(value)` | `Ok<T>` | `200 OK` com corpo JSON |
| `TypedResults.Created(uri, value)` | `Created<T>` | `201 Created` + header `Location` + corpo JSON |
| `TypedResults.NoContent()` | `NoContent` | `204 No Content` |
| `TypedResults.ValidationProblem(errors)` | `ValidationProblem` | `400 Bad Request` (`HttpValidationProblemDetails` RFC 9457) |
| `TypedResults.NotFound()` | `NotFound` | `404 Not Found` |
| `TypedResults.Conflict(error)` | `Conflict<T>` | `409 Conflict` com payload opcional |
| `Results<T1, T2, ...>` (até 6 tipos) | Implementa `IResult`, `INestedHttpResult` | Union verificada na compilação; gera metadados OpenAPI automáticos |

## Padrões Prontos para Uso

### 1. Grupo de Rotas + Handler `Results<...>` com Validação Multi-Campo

```csharp
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

public sealed record ProductItem(string Code, string Name, decimal UnitPrice);
public sealed record CreateProductInput(string Code, string Name, decimal UnitPrice);

// Program.cs:
var catalog = app.MapGroup("/products").WithTags("Catalog");
catalog.MapGet("/{code}", CatalogHandlers.GetByCode);
catalog.MapPost("/", CatalogHandlers.Create);

public static class CatalogHandlers
{
    public static Results<Ok<ProductItem>, NotFound, ValidationProblem> GetByCode(
        string code,
        IReadOnlyDictionary<string, ProductItem> store)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["code"] = ["Product code is required."],
            });
        }

        return store.TryGetValue(code, out var item)
            ? TypedResults.Ok(item)
            : TypedResults.NotFound();
    }

    public static Results<Created<ProductItem>, ValidationProblem> Create(
        CreateProductInput input,
        IDictionary<string, ProductItem> store)
    {
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(input.Name))
            errors["name"] = ["Product name is required."];
        if (input.UnitPrice <= 0m)
            errors["unitPrice"] = ["Unit price must be positive."];

        if (errors.Count > 0)
            return TypedResults.ValidationProblem(errors);

        var item = new ProductItem(input.Code.Trim(), input.Name.Trim(), input.UnitPrice);
        store[item.Code] = item;
        return TypedResults.Created($"/products/{item.Code}", item);
    }
}
```

### 2. Inspecionando `Results<...>` Diretamente no xUnit

```csharp
var response = CatalogHandlers.Create(new CreateProductInput("P-1", "SSD", 199.90m), store);
var created = Assert.IsType<Created<ProductItem>>(response.Result);
Assert.Equal("/products/P-1", created.Location);
Assert.Equal(199.90m, created.Value!.UnitPrice);
```

## Pegadinhas Comuns em Produção

- **Usar `Results.*` com retorno `IResult`:** `Results.Ok(...)` devolve um tipo interno e apaga os status codes do OpenAPI. Prefira `TypedResults.*` combinado com `Results<T1, T2, ...>`.
- **Retornar no primeiro campo inválido:** Sair no primeiro `if` obriga o cliente a descobrir erros um por um. Acumule todas as falhas em `Dictionary<string, string[]>` antes de retornar `TypedResults.ValidationProblem(errors)`.
- **Usar `double` ou `float` para valores monetários:** Tipos binários de ponto flutuante sofrem erro de arredondamento (`0.1 + 0.2 != 0.3`). Sempre use `decimal` com sufixo `m` (`0m`, `19.99m`).
- **Esquecer `TryGetValue` na leitura:** Acessar `store[id]` diretamente lança `KeyNotFoundException` (`500`) em vez de retornar `TypedResults.NotFound()`.
