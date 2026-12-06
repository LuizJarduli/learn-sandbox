# C# Building Blocks: .NET 10 Reference

Quick-reference digest for core C# 13 / .NET 10 syntax, numeric types, deterministic string formatting, and currency rounding.

---

## 1. File Structure & Naming Conventions

```csharp
using System.Globalization; // Namespace import (optional when ImplicitUsings is enabled)

namespace Billing.Invoicing; // File-scoped namespace (applies to the entire .cs file)

public static class FeeCalculator
{
    public static decimal ComputeFee(decimal amount, decimal rate)
    {
        decimal fee = amount * rate;
        return Math.Round(fee, 2, MidpointRounding.AwayFromZero);
    }

    // Expression-bodied member for single-expression methods
    public static bool IsFreeTier(decimal amount) => amount <= 0m;
}
```

| Element | Convention | Example |
|---|---|---|
| Namespace, class, method, property | `PascalCase` | `Billing.Invoicing`, `ComputeFee` |
| Local variable, parameter | `camelCase` | `unitAmount`, `taxRate` |
| String literal | Double quotes `"..."` | `"PRO-10"` |
| Single `char` literal | Single quotes `'...'` | `'A'` |

---

## 2. Built-In Value & Text Types (C# 13 / .NET 10)

| C# Keyword | .NET Type | Size / Precision | Literal Suffix | Default | Primary Use |
|---|---|---|---|---|---|
| `int` | `System.Int32` | 32-bit signed | none (`42`) | `0` | Counts, indices, quantities |
| `long` | `System.Int64` | 64-bit signed | `L` (`42L`) | `0L` | Timestamps, large IDs, byte sizes |
| `decimal` | `System.Decimal` | 128-bit base-10 (28–29 digits) | `m` (`19.95m`) | `0m` | **Money, tax rates, financial totals** |
| `double` | `System.Double` | 64-bit binary IEEE 754 | `d` (`0.75`) | `0d` | Scientific metrics, ratios, geometry |
| `bool` | `System.Boolean` | Logical (`true` / `false`) | none | `false` | Flags, predicates, conditions |
| `char` | `System.Char` | 16-bit UTF-16 code unit | none (`'x'`) | `'\0'` | Single characters |
| `string` | `System.String` | Immutable UTF-16 text | none (`"hi"`) | `null` | Identifiers, labels, payloads |

> `var` infers the compile-time type from the right-hand expression (`var total = 10m * 2;` is still strictly `decimal`).

---

## 3. String Normalization & Culture-Invariant Interpolation

```csharp
string rawCode = "  sku-42 ";
string cleanCode = rawCode.Trim().ToUpperInvariant(); // "SKU-42"

decimal total = 49.5m;
// Always produces '.' decimal separator regardless of machine locale
string receipt = FormattableString.Invariant($"{cleanCode}: ${total:0.00}");
```

| API / Syntax | Behavior | Notes |
|---|---|---|
| `s.Trim()` | Removes leading/trailing whitespace | Returns a new `string` (strings are immutable) |
| `s.ToUpperInvariant()` / `s.ToLowerInvariant()` | Culture-neutral case conversion | Safe across all OS locales (avoids Turkish-`i` bug) |
| `$"{val:0.00}"` | Interpolated string with fixed 2-decimal format | Uses `CultureInfo.CurrentCulture` unless wrapped |
| `FormattableString.Invariant($"...")` | Formats interpolation with `CultureInfo.InvariantCulture` | Required for deterministic APIs, CSVs, and logs |
| `string.Equals(a, b, StringComparison.OrdinalIgnoreCase)` | Case-insensitive byte-exact comparison | Preferred over `a.ToLower() == b.ToLower()` |

---

## 4. `Math.Round` & Control Flow Signatures

```csharp
public static decimal RoundCurrency(decimal value) =>
    Math.Round(value, decimals: 2, mode: MidpointRounding.AwayFromZero);

public static decimal ResolveShippingRate(int weightKg)
{
    if (weightKg >= 20) return 25.00m;
    if (weightKg >= 10) return 15.00m;
    return 8.00m;
}
```

| `MidpointRounding` Mode | `Math.Round(2.345m, 2, mode)` | `Math.Round(2.355m, 2, mode)` | Behavior |
|---|---|---|---|
| `MidpointRounding.ToEven` *(default!)* | `2.34m` | `2.36m` | Banker's rounding (nearest even digit) |
| `MidpointRounding.AwayFromZero` | `2.35m` | `2.36m` | Standard commercial half-up rounding |

---

## 5. Production Gotchas

- **Binary float drift (`double` vs `decimal`):** `0.1 + 0.2` in `double` equals `0.30000000000000004`. Always append `m` (`0.15m`) for money; mixing `decimal` and `double` in an expression is a compile error.
- **Locale-dependent formatting:** Plain `$"{amount:0.00}"` renders `12,50` on `pt-BR`/`de-DE` hosts and `12.50` on `en-US` hosts. Wrap machine-read or snapshot strings in `FormattableString.Invariant(...)`.
- **Silent `ToEven` rounding:** Calling `Math.Round(value, 2)` without `MidpointRounding.AwayFromZero` rounds `.xx5` to the nearest even cent, causing 1-cent reconciliation mismatches with payment gateways.
