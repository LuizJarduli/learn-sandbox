# Multi-File Domain Pipelines: .NET 10 Reference

Quick-reference digest combining multi-file `namespace` layout, `record` computed properties, `decimal` aggregations, rate caps, and financial rounding.

---

## 1. Multi-File Sharing via File-Scoped `namespace`

In C#, types declared in different `.cs` files inside the same project and `namespace` are automatically visible to each other with zero relative `import` statements:

```csharp
// File 1: DomainModels.cs
namespace Billing.Quotes;

public enum AccountPlan { Basic, Plus, Premier }

public sealed record ChargeLine(string Code, decimal UnitFee, int Units)
{
    public decimal LineAmount => UnitFee * Units;
}

public sealed record ChargeSummary(
    decimal Gross,
    decimal Discount,
    decimal Tax,
    decimal NetTotal);
```

```csharp
// File 2: FeeEngine.cs
namespace Billing.Quotes; // Same namespace -> ChargeLine, AccountPlan, ChargeSummary are in scope

public static class FeeEngine
{
    private static decimal RoundMoney(decimal amount) =>
        Math.Round(amount, 2, MidpointRounding.AwayFromZero);

    public static decimal SumLines(IReadOnlyList<ChargeLine> lines) =>
        RoundMoney(lines.Sum(line => line.LineAmount));
}
```

---

## 2. Financial Pipeline API Digest

| Operation | Signature / Idiom | Notes |
|---|---|---|
| Decimal sum | `items.Sum(x => x.LineAmount)` | Uses `Enumerable.Sum<T>(Func<T, decimal>)` |
| Currency rounding | `Math.Round(val, 2, MidpointRounding.AwayFromZero)` | Half-up rounding; avoids `ToEven` banker's drift |
| Upper bound cap | `Math.Min(0.25m, rateA + rateB)` | Keeps `decimal` precision when both args are `decimal` |
| Clamped range | `Math.Clamp(val, min, max)` | Bounds value between inclusive `min` and `max` |
| Case-insensitive check | `string.Equals(code.Trim(), "PROMO", StringComparison.OrdinalIgnoreCase)` | Allocation-free and culture-neutral |
| Normalized `switch` | `region.Trim().ToUpperInvariant() switch { ... }` | Safe across OS locales (`en-US`, `pt-BR`, `tr-TR`) |

---

## 3. Tax & Discount Ordering Pattern

```csharp
decimal gross = RoundMoney(lines.Sum(l => l.LineAmount));
decimal cappedRate = Math.Min(0.30m, planRate + promoRate);
decimal discount = RoundMoney(gross * cappedRate);

// Always compute tax on the post-discount taxable base
decimal taxableBase = gross - discount;
decimal tax = RoundMoney(taxableBase * taxRate);
decimal netTotal = RoundMoney(taxableBase + tax);
```

| Guard Condition | Recommended Exception |
|---|---|
| Empty required collection (`lines.Count == 0`) or unknown coupon | `ArgumentException(..., nameof(request))` |
| Negative price, non-positive quantity (`<= 0`), unsupported enum/region | `ArgumentOutOfRangeException(nameof(...), ...)` |

---

## 4. Production Gotchas

- **Default `Math.Round` (`ToEven`) drift:** `Math.Round(10.125m, 2)` returns `10.12m` instead of `10.13m`. Always wrap rounding in a single `RoundMoney` helper using `MidpointRounding.AwayFromZero`.
- **Taxing pre-discount gross:** Calculating `tax = gross * taxRate` before subtracting `discount` overcharges customers and violates invoice math.
- **Culture-sensitive `.ToUpper()`:** Calling `region.ToUpper()` without `Invariant` turns `"it"` into `"İT"` under Turkish locale (`tr-TR`), breaking `"IT"` `switch` arms. Always use `.ToUpperInvariant()` or `StringComparison.OrdinalIgnoreCase`.
- **Exposing mutable `List<T>` on DTO records:** Declare collection parameters on `record` DTOs as `IReadOnlyList<T>` so callers can pass arrays or lists without exposing `.Add()`/`.Clear()`.
