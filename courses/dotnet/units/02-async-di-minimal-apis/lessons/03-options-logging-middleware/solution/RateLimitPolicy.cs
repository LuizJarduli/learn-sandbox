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

    public static bool ValidateSettings(RateLimitSettings settings) =>
        settings.MaxRequestsPerMinute >= 1 && settings.WindowSeconds >= 1;

    public bool Evaluate(string clientId, int currentRequests)
    {
        if (currentRequests >= _settings.MaxRequestsPerMinute)
        {
            _logger.LogWarning(
                "Rate limit exceeded for {ClientId}: {CurrentRequests}/{Limit}",
                clientId,
                currentRequests,
                _settings.MaxRequestsPerMinute);
            return false;
        }

        return true;
    }
}
