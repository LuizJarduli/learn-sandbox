using LearnSandbox.Dotnet.Unit02;
using Xunit;

public class BatchFetcherTests
{
    [Fact]
    public async Task FetchAllAsync_RunsConcurrentlyAndPreservesOrder()
    {
        var active = 0;
        var maxConcurrent = 0;
        var gate = new object();

        var items = await BatchFetcher.FetchAllAsync(
            ["a", "b", "c"],
            async (id, ct) =>
            {
                lock (gate)
                {
                    active += 1;
                    maxConcurrent = Math.Max(maxConcurrent, active);
                }
                await Task.Delay(35, ct);
                lock (gate)
                {
                    active -= 1;
                }
                return $"val:{id}";
            });

        Assert.Equal(["val:a", "val:b", "val:c"], items);
        Assert.True(maxConcurrent >= 2, $"Expected parallel execution, saw maxConcurrent={maxConcurrent}");
    }

    [Fact]
    public async Task FetchAllAsync_RespectsCancellationToken()
    {
        using var cts = new CancellationTokenSource();
        cts.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            BatchFetcher.FetchAllAsync(
                ["x"],
                async (id, ct) =>
                {
                    await Task.Delay(500, ct);
                    return id;
                },
                cts.Token));
    }
}
