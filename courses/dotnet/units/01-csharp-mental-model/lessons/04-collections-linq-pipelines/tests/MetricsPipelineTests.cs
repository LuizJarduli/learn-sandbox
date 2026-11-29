using LearnSandbox.Dotnet.Unit01;
using Xunit;

public class MetricsPipelineTests
{
    [Fact]
    public void SummarizeErrors_EnumeratesInputOnlyOnce()
    {
        int enumerations = 0;
        IEnumerable<MetricEvent> Stream()
        {
            enumerations += 1;
            yield return new MetricEvent("billing", 500);
            yield return new MetricEvent("auth", 200);
            yield return new MetricEvent("billing", 503);
        }

        var summary = MetricsPipeline.SummarizeErrors(Stream());

        Assert.Equal(1, enumerations);
        Assert.Equal(2, summary.TotalErrors);
    }

    [Fact]
    public void SummarizeErrors_GroupsAndOrdersDescendingWithAlphabeticalTieBreak()
    {
        var events = new[]
        {
            new MetricEvent("orders", 502),
            new MetricEvent("auth", 500),
            new MetricEvent("catalog", 500),
            new MetricEvent("orders", 503),
            new MetricEvent("auth", 200),
            new MetricEvent("catalog", 504),
        };

        var summary = MetricsPipeline.SummarizeErrors(events);

        Assert.Equal(5, summary.TotalErrors);
        Assert.Equal(
            [
                new ServiceErrorCount("catalog", 2),
                new ServiceErrorCount("orders", 2),
                new ServiceErrorCount("auth", 1),
            ],
            summary.TopServices);
    }
}
