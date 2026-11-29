using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

namespace LearnSandbox.Dotnet.Unit02;

public sealed record OrderDto(string Id, string Sku, decimal Amount);

public sealed record CreateOrderRequest(string Id, string Sku, decimal Amount);

public static class OrderHandlers
{
    public static Results<Ok<OrderDto>, NotFound, ValidationProblem> GetById(
        string id,
        IReadOnlyDictionary<string, OrderDto> store)
    {
        // Fix: validate blank id and handle NotFound vs Ok<OrderDto>.
        return TypedResults.NotFound();
    }

    public static Results<Created<OrderDto>, ValidationProblem> Create(
        CreateOrderRequest request,
        IDictionary<string, OrderDto> store)
    {
        // Fix: validate Sku & Amount > 0, save to store, and return TypedResults.Created.
        return TypedResults.ValidationProblem(new Dictionary<string, string[]>());
    }
}
