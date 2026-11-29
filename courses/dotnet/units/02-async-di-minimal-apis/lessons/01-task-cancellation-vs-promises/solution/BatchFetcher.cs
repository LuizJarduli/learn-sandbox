namespace LearnSandbox.Dotnet.Unit02;

public static class BatchFetcher
{
    public static async Task<IReadOnlyList<string>> FetchAllAsync(
        IReadOnlyList<string> ids,
        Func<string, CancellationToken, Task<string>> loader,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var tasks = ids.Select(id => loader(id, cancellationToken));
        return await Task.WhenAll(tasks);
    }
}
