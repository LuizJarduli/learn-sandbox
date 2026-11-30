# Minimal APIs, TypedResults & Validação

## Por Que Isso Importa em um Time Real

No Express, handlers chamam `res.status(404).json(...)` de forma imperativa, então o TypeScript não garante quais status HTTP um endpoint pode realmente retornar — e a documentação OpenAPI logo fica defasada. As **Minimal APIs** do ASP.NET Core combinam handlers enxutos com **`TypedResults`** e unions de retorno como `Results<Ok<OrderDto>, NotFound, ValidationProblem>`. Essa assinatura garante checagem em tempo de compilação de todos os desfechos HTTP, gera metadados OpenAPI/Swagger automaticamente e permite testar handlers direto em memória com xUnit, sem subir servidor web.

## Guia de Sintaxe e Conceitos

Compare rotas e respostas tipadas entre Express/Fastify e ASP.NET Core Minimal APIs:

| Express / Fastify | ASP.NET Core Minimal APIs | Desfecho HTTP |
|---|---|---|
| `app.get('/orders/:id', fn)` | `app.MapGet("/orders/{id}", OrderHandlers.GetById)` | Mapeamento de rota com binding automático |
| `res.status(200).json(dto)` | `TypedResults.Ok(dto)` (`Ok<OrderDto>`) | `200 OK` com corpo JSON |
| `res.status(201).location(url).json(dto)` | `TypedResults.Created(url, dto)` (`Created<OrderDto>`) | `201 Created` + header `Location` + JSON |
| `res.status(404).end()` | `TypedResults.NotFound()` (`NotFound`) | `404 Not Found` |
| `res.status(400).json({ errors })` | `TypedResults.ValidationProblem(errors)` (`ValidationProblem`) | `400 Bad Request` no padrão RFC 9457 ProblemDetails |
| Union TS `Ok \| NotFound \| BadReq` | `Results<Ok<OrderDto>, NotFound, ValidationProblem>` | Union tipada; inspecione `.Result` nos testes |

Veja como um grupo de Minimal APIs conecta handlers estáticos e como `Results<...>` + `TypedResults` funcionam em C#:

```csharp
// Registro de rotas em Program.cs
var orders = app.MapGroup("/orders");
orders.MapGet("/{id}", OrderHandlers.GetById);
orders.MapPost("/", OrderHandlers.Create);

// Handler retornando uma union fechada de resultados HTTP
public static Results<Ok<ProductDto>, NotFound, ValidationProblem> GetProduct(
    string code,
    IReadOnlyDictionary<string, ProductDto> catalog)
{
    if (string.IsNullOrWhiteSpace(code))
    {
        // Dictionary<string, string[]> mapeia nome do campo -> array de mensagens
        // Expressão de coleção do C# 12 ["..."] cria string[] de forma enxuta
        var errors = new Dictionary<string, string[]>
        {
            ["code"] = ["Product code is required."],
        };
        return TypedResults.ValidationProblem(errors); // conversão implícita para Results<...>
    }

    // TryGetValue evita KeyNotFoundException quando a chave não existe
    return catalog.TryGetValue(code, out var product)
        ? TypedResults.Ok(product)
        : TypedResults.NotFound();
}
```

Três detalhes de C# importantes para este exercício:
1. **Conversão implícita na union:** Você nunca instancia `Results<T1, T2, T3>` manualmente — basta fazer `return TypedResults.Ok(order);`, `TypedResults.NotFound();` ou `TypedResults.ValidationProblem(errors);` e o compilador valida se o tipo está declarado no retorno.
2. **Testando `Results<...>`:** No xUnit, a union expõe a propriedade `.Result` com o `IResult` concreto retornado (`Ok<OrderDto>`, `Created<OrderDto>`, `ValidationProblem`, `NotFound`), permitindo `Assert.IsType<Created<OrderDto>>(response.Result)`.
3. **Literais `decimal`:** Valores monetários em C# usam `decimal` com o sufixo `m` (`0m`, `99.50m`) para evitar erros de arredondamento de ponto flutuante.

## Alerta Sênior (Pegadinha de Produção)

> **Sinal Vermelho #1 em Code Review: Retornar `IResult` sem tipagem + `Results.*` em vez de `TypedResults.*`**
> Retornar `IResult` genérico esconde todos os códigos HTTP do Swagger/OpenAPI e deixa respostas não documentadas passarem pelo compilador. Além disso, `Results.Ok(...)` retorna um tipo interno que dificulta asserções diretas em testes unitários.
>
> ```csharp
> // ❌ Evite: retorno opaco — OpenAPI não infere 200/400/404 e testes perdem tipagem
> public static IResult GetById(string id, IReadOnlyDictionary<string, OrderDto> store) =>
>     store.TryGetValue(id, out var order) ? Results.Ok(order) : Results.NotFound();
>
> // ✅ Prefira: union Results<...> explícita + fábricas TypedResults
> public static Results<Ok<OrderDto>, NotFound, ValidationProblem> GetById(
>     string id, IReadOnlyDictionary<string, OrderDto> store) => ...
> ```

## Tour Guiado pelo Workspace Inicial

Veja os dois arquivos no painel ao lado:

- **`OrderHandlers.cs`** (editável): Declara `OrderDto(string Id, string Sku, decimal Amount)`, `CreateOrderRequest(string Id, string Sku, decimal Amount)` e `OrderHandlers` com os stubs de `GetById` e `Create` já usando as assinaturas exatas de `Results<...>`.
- **`OrderHandlersTests.cs`** (suíte xUnit somente leitura):
  - `GetById_ReturnsValidationProblemNotFoundAndOk` verifica que `"  "` retorna `ValidationProblem`, `"ord-999"` retorna `NotFound` e `"ord-1"` retorna `Ok<OrderDto>` com `Sku == "AZURE-101"`.
  - `Create_ValidatesPayloadAndStoresOrder` envia `new CreateOrderRequest("ord-2", "", 0m)` e exige `ValidationProblem` contendo **ambas** as chaves `"sku"` e `"amount"` em `ProblemDetails.Errors`. Depois envia `" DOTNET-10 "` e `99.50m`, validando `Created<OrderDto>` com `Location == "/orders/ord-2"` e `store["ord-2"].Sku == "DOTNET-10"` (sem espaços nas pontas!).

## Sua Missão Guiada

Implemente os dois handlers de Minimal API em `OrderHandlers.cs`:

1. Em `GetById`, verifique `string.IsNullOrWhiteSpace(id)` primeiro e retorne `TypedResults.ValidationProblem(...)` com um dicionário de erro (por exemplo, chave `"id"`).
2. Caso contrário, busque `id` com `store.TryGetValue(id, out var order)` e retorne `TypedResults.Ok(order)` se existir ou `TypedResults.NotFound()` se não existir.
3. Em `Create`, crie um `Dictionary<string, string[]>` para acumular **todos** os erros de uma vez: adicione a chave `"sku"` quando `string.IsNullOrWhiteSpace(request.Sku)` e a chave `"amount"` quando `request.Amount <= 0m`.
4. Se `errors.Count > 0`, retorne `TypedResults.ValidationProblem(errors)`.
5. Caso contrário, crie um `OrderDto` usando `request.Sku.Trim()`, salve em `store[order.Id]` e retorne `TypedResults.Created($"/orders/{order.Id}", order)`.
6. Execute os testes e valide tipos HTTP, chaves de erro, `Sku` aparado e `Location`.
