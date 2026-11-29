using LearnSandbox.Dotnet.Unit02;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;

public class RateLimitPolicyTests
{
    private sealed class RecordingLogger<T> : ILogger<T>
    {
        public List<(LogLevel Level, string Message, IReadOnlyList<KeyValuePair<string, object?>> State)> Entries { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            var pairs = (state as IEnumerable<KeyValuePair<string, object?>>)?.ToList() ?? [];
            Entries.Add((logLevel, formatter(state, exception), pairs));
        }
    }

    [Fact]
    public void ValidateSettings_RejectsZeroOrNegativeLimits()
    {
        Assert.False(RateLimitPolicy.ValidateSettings(new RateLimitSettings { MaxRequestsPerMinute = 0, WindowSeconds = 60 }));
        Assert.False(RateLimitPolicy.ValidateSettings(new RateLimitSettings { MaxRequestsPerMinute = 10, WindowSeconds = 0 }));
        Assert.True(RateLimitPolicy.ValidateSettings(new RateLimitSettings { MaxRequestsPerMinute = 10, WindowSeconds = 60 }));
    }

    [Fact]
    public void Evaluate_AllowsBelowLimitAndLogsStructuredWarningWhenExceeded()
    {
        var logger = new RecordingLogger<RateLimitPolicy>();
        var policy = new RateLimitPolicy(
            Options.Create(new RateLimitSettings { MaxRequestsPerMinute = 5, WindowSeconds = 60 }),
            logger);

        Assert.True(policy.Evaluate("client-a", 4));
        Assert.Empty(logger.Entries);

        Assert.False(policy.Evaluate("client-a", 5));
        var entry = Assert.Single(logger.Entries);
        Assert.Equal(LogLevel.Warning, entry.Level);
        Assert.Contains(entry.State, pair => pair.Key == "ClientId" && Equals(pair.Value, "client-a"));
    }
}
