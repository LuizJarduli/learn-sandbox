using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

namespace LearnSandbox.Dotnet.Unit02.Exam;

public static class HealthEndpoints
{
    public static Task<Results<Ok<string>, StatusCodeHttpResult>> CheckDependencyAsync(
        Func<CancellationToken, Task<bool>> probe,
        CancellationToken ct)
    {
        // Fix: await probe(ct) without .Result, respect cancellation, and return 503 when probe returns false.
        var healthy = probe(CancellationToken.None).Result;
        return Task.FromResult<Results<Ok<string>, StatusCodeHttpResult>>(TypedResults.Ok("ok"));
    }
}
