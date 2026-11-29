namespace LearnSandbox.Dotnet.Unit01;

public sealed record MetricEvent(string Service, int StatusCode);

public sealed record ServiceErrorCount(string Service, int ErrorCount);

public sealed record MetricsSummary(int TotalErrors, IReadOnlyList<ServiceErrorCount> TopServices);

public static class MetricsPipeline
{
    public static MetricsSummary SummarizeErrors(IEnumerable<MetricEvent> events)
    {
        var errors = events
            .Where(e => e.StatusCode >= 500)
            .ToList();

        var topServices = errors
            .GroupBy(e => e.Service)
            .Select(group => new ServiceErrorCount(group.Key, group.Count()))
            .OrderByDescending(entry => entry.ErrorCount)
            .ThenBy(entry => entry.Service, StringComparer.Ordinal)
            .ToList();

        return new MetricsSummary(errors.Count, topServices);
    }
}
