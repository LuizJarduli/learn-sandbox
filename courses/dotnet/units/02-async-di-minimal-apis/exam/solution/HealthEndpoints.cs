using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

namespace LearnSandbox.Dotnet.Unit02.Exam;

public static class HealthEndpoints
{
    public static async Task<Results<Ok<string>, StatusCodeHttpResult>> CheckDependencyAsync(
        Func<CancellationToken, Task<bool>> probe,
        CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        var healthy = await probe(ct);
        return healthy
            ? TypedResults.Ok("ok")
            : TypedResults.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }
}
