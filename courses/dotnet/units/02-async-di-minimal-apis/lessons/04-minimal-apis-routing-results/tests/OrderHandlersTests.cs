using LearnSandbox.Dotnet.Unit02;
using Microsoft.AspNetCore.Http.HttpResults;
using Xunit;

public class OrderHandlersTests
{
    [Fact]
    public void GetById_ReturnsValidationProblemNotFoundAndOk()
    {
        var store = new Dictionary<string, OrderDto>
        {
            ["ord-1"] = new("ord-1", "AZURE-101", 49.00m),
        };

        var invalid = OrderHandlers.GetById("  ", store);
        Assert.IsType<ValidationProblem>(invalid.Result);

        var missing = OrderHandlers.GetById("ord-999", store);
        Assert.IsType<NotFound>(missing.Result);

        var ok = OrderHandlers.GetById("ord-1", store);
        var okResult = Assert.IsType<Ok<OrderDto>>(ok.Result);
        Assert.Equal("AZURE-101", okResult.Value?.Sku);
    }

    [Fact]
    public void Create_ValidatesPayloadAndStoresOrder()
    {
        var store = new Dictionary<string, OrderDto>();

        var bad = OrderHandlers.Create(new CreateOrderRequest("ord-2", "", 0m), store);
        var problem = Assert.IsType<ValidationProblem>(bad.Result);
        Assert.True(problem.ProblemDetails.Errors.ContainsKey("sku"));
        Assert.True(problem.ProblemDetails.Errors.ContainsKey("amount"));

        var created = OrderHandlers.Create(new CreateOrderRequest("ord-2", " DOTNET-10 ", 99.50m), store);
        var createdResult = Assert.IsType<Created<OrderDto>>(created.Result);
        Assert.Equal("/orders/ord-2", createdResult.Location);
        Assert.Equal("DOTNET-10", store["ord-2"].Sku);
    }
}
