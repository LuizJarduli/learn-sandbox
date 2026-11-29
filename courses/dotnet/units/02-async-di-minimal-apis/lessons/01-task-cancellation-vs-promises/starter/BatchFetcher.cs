namespace LearnSandbox.Dotnet.Unit02;

public static class BatchFetcher
{
    public static Task<IReadOnlyList<string>> FetchAllAsync(
        IReadOnlyList<string> ids,
        Func<string, CancellationToken, Task<string>> loader,
        CancellationToken cancellationToken = default)
    {
        // Bug: blocks threads sequentially via .Result and ignores cancellationToken.
        var results = new List<string>(ids.Count);
        foreach (var id in ids)
        {
            results.Add(loader(id, CancellationToken.None).Result);
        }

        return Task.FromResult<IReadOnlyList<string>>(results);
    }
}
