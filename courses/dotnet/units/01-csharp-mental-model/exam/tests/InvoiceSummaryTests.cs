using LearnSandbox.Dotnet.Unit01.Exam;
using Xunit;

public class InvoiceSummaryTests
{
    [Fact]
    public void Build_EnumeratesOnceAndHandlesNullCustomerName()
    {
        int calls = 0;
        IEnumerable<InvoiceLine> Stream()
        {
            calls += 1;
            yield return new InvoiceLine(50m);
            yield return new InvoiceLine(50m);
        }

        var report = InvoiceSummary.Build(null, AccountKind.Team, Stream());

        Assert.Equal(1, calls);
        Assert.Equal("ANONYMOUS", report.DisplayCustomer);
        Assert.Equal(2, report.LineCount);
        Assert.Equal(90.00m, report.NetTotal);
    }

    [Fact]
    public void Build_NormalizesCustomerNameForFreeAccount()
    {
        var report = InvoiceSummary.Build("  luiz ", AccountKind.Free, [new InvoiceLine(40m)]);

        Assert.Equal("LUIZ", report.DisplayCustomer);
        Assert.Equal(40.00m, report.NetTotal);
    }
}
