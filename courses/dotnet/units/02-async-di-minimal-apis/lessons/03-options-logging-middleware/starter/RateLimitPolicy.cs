using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace LearnSandbox.Dotnet.Unit02;

public sealed class RateLimitSettings
{
    public int MaxRequestsPerMinute { get; set; } = 60;
    public int WindowSeconds { get; set; } = 60;
}

public sealed class RateLimitPolicy
{
    private readonly RateLimitSettings _settings;
    private readonly ILogger<RateLimitPolicy> _logger;

    public RateLimitPolicy(
        IOptions<RateLimitSettings> options,
        ILogger<RateLimitPolicy> logger)
    {
        _settings = options.Value;
        _logger = logger;
    }

    public static bool ValidateSettings(RateLimitSettings settings)
    {
        // Fix: require MaxRequestsPerMinute >= 1 and WindowSeconds >= 1.
        return true;
    }

    public bool Evaluate(string clientId, int currentRequests)
    {
        // Fix: reject when currentRequests >= _settings.MaxRequestsPerMinute and log a structured warning.
        return true;
    }
}
