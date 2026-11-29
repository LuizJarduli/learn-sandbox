namespace LearnSandbox.Dotnet.Unit01.Exam;

public enum AccountKind
{
    Free,
    Team,
}

public sealed record InvoiceLine(decimal Amount);

public sealed record InvoiceSummaryReport(string DisplayCustomer, int LineCount, decimal NetTotal);

public static class InvoiceSummary
{
    public static InvoiceSummaryReport Build(
        string? customerName,
        AccountKind kind,
        IEnumerable<InvoiceLine> lines)
    {
        var materialized = lines.ToList();
        var displayName = string.IsNullOrWhiteSpace(customerName)
            ? "ANONYMOUS"
            : customerName.Trim().ToUpperInvariant();

        var discountRate = kind switch
        {
            AccountKind.Team => 0.10m,
            AccountKind.Free => 0.00m,
            _ => throw new ArgumentOutOfRangeException(nameof(kind)),
        };

        var gross = materialized.Sum(line => line.Amount);
        var net = Math.Round(gross * (1m - discountRate), 2, MidpointRounding.AwayFromZero);

        return new InvoiceSummaryReport(displayName, materialized.Count, net);
    }
}
