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
        // Fix: materialize once, handle null/blank customerName -> "ANONYMOUS", and apply 10% discount on Team accounts.
        var count = lines.Count();
        var sum = lines.Sum(l => l.Amount);
        return new InvoiceSummaryReport(customerName!.Trim(), count, sum);
    }
}
