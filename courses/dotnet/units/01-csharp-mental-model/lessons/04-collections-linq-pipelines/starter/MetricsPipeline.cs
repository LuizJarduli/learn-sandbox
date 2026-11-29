namespace LearnSandbox.Dotnet.Unit01;

public sealed record MetricEvent(string Service, int StatusCode);

public sealed record ServiceErrorCount(string Service, int ErrorCount);

public sealed record MetricsSummary(int TotalErrors, IReadOnlyList<ServiceErrorCount> TopServices);

public static class MetricsPipeline
{
    public static MetricsSummary SummarizeErrors(IEnumerable<MetricEvent> events)
    {
        // Bug: unmaterialized query enumerates `events` twice and ignores grouping/sorting.
        var errors = events.Where(e => e.StatusCode >= 500);
        var total = errors.Count();
        var top = errors
            .Select(e => new ServiceErrorCount(e.Service, 1))
            .ToList();

        return new MetricsSummary(total, top);
    }
}
