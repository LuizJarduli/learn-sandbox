using LearnSandbox.Dotnet.Unit02.Exam;
using Microsoft.AspNetCore.Http.HttpResults;
using Xunit;

public class HealthEndpointsTests
{
    [Fact]
    public async Task CheckDependencyAsync_ReturnsOkOr503()
    {
        var ok = await HealthEndpoints.CheckDependencyAsync(_ => Task.FromResult(true), CancellationToken.None);
        Assert.IsType<Ok<string>>(ok.Result);

        var down = await HealthEndpoints.CheckDependencyAsync(_ => Task.FromResult(false), CancellationToken.None);
        var status = Assert.IsType<StatusCodeHttpResult>(down.Result);
        Assert.Equal(503, status.StatusCode);
    }

    [Fact]
    public async Task CheckDependencyAsync_PropagatesCancellation()
    {
        using var cts = new CancellationTokenSource();
        cts.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            HealthEndpoints.CheckDependencyAsync(
                async token =>
                {
                    await Task.Delay(500, token);
                    return true;
                },
                cts.Token));
    }
}
