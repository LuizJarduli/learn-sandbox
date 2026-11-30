# C# Building Blocks: Variables, Types, Methods & String Interpolation

Before we talk about `.csproj`, memory internals, or fixing subtle bugs, let's sit down at the whiteboard and learn **how to actually read and write C#**. If you come from TypeScript or JavaScript, C# will feel surprisingly familiar — same curly braces, similar control flow — except types exist **at compile time AND at runtime**, and the compiler refuses to guess when precision matters.

---

## 1. Anatomy of a Modern C# File

Every `.cs` file in a modern `.NET 10` project follows a clean, flat structure:

```csharp
using System.Globalization;          // 1. Imports (like JS `import`, per namespace)

namespace Billing.Pricing;           // 2. File-scoped namespace (logical module boundary)

public static class TaxCalculator    // 3. Container for pure functions (no instance needed)
{
    // 4. Method signature:
    // [access] [static?] [returnType] [MethodName]([ParamType paramName], ...)
    public static decimal AddTax(decimal subtotal, decimal taxRate)
    {
        decimal tax = subtotal * taxRate;
        return subtotal + tax;
    }
}
```

Key naming & syntax rules seniors expect on day one:
- **`PascalCase`** for namespaces, classes, methods, and public properties (`AddTax`, `InvoiceFormatter`).
- **`camelCase`** for parameters and local variables (`subtotal`, `unitPrice`).
- **Semicolons `;`** are required at the end of statements.
- **Double quotes `"..."`** are ALWAYS for `string`; single quotes `'a'` are strictly for a single `char`.

---

## 2. Variables, Core Types & `var` (JS/TS → C#)

In C#, every variable has one fixed type chosen at compile time:

| Concept | TypeScript / JS | C# 13 / .NET 10 | Example |
|---|---|---|---|
| Whole number | `number` | `int` (32-bit) / `long` (64-bit) | `int quantity = 5;` |
| **Money / exact base-10** | `number` (float!) | **`decimal`** (suffix `m`) | `decimal price = 19.95m;` |
| Scientific float | `number` | `double` | `double ratio = 0.75;` |
| Boolean | `boolean` | `bool` | `bool isActive = true;` |
| Text | `string` | `string` | `string sku = "PRO-10";` |
| Type inference | `const x = 42` | `var x = 42;` (still statically typed!) | `var total = price * quantity;` |

> **Senior Watch-Out — Never use `double` for money!**
> In binary floating-point (`double` or JS `number`), `0.1 + 0.2 == 0.30000000000000004`. In C#, financial calculations **always** use `decimal` with the `m` suffix (`0.10m`, `19.99m`).
>
> ```csharp
> // ❌ Avoid: binary float precision drift on invoices
> double discounted = 100.0 * 0.90;
>
> // ✅ Prefer: exact base-10 decimal arithmetic
> decimal discounted = 100.00m * 0.90m;
> ```

---

## 3. String Interpolation & Formatting

Just like JS template literals (`` `Hello ${name}` ``), C# uses a leading `$` before double quotes (`$"..."`). You can also attach format specifiers after a colon (`:`):

```csharp
string code = "  api-pro ".Trim().ToUpperInvariant(); // "API-PRO"
decimal total = 49.5m;

// Format to always show 2 decimal places ("49.50")
string label = $"{code}: ${total:0.00}";
```

> **Senior Watch-Out — OS Locale Trap (`49.50` vs `49,50`)**
> Plain `$"${total:0.00}"` uses the machine's current culture (in Brazil/Europe it outputs `49,50` with a comma!). When formatting API outputs, logs, or deterministic receipts, wrap the interpolated string in `FormattableString.Invariant(...)`:
>
> ```csharp
> // ✅ Always produces "API-PRO: $49.50" on every machine and CI runner
> string deterministic = FormattableString.Invariant($"{code}: ${total:0.00}");
> ```

---

## 4. Methods & Control Flow (`if` / `else`, `foreach`, `=>`)

Control flow in C# looks almost identical to TypeScript, plus you can write single-expression methods with `=>`:

```csharp
public static decimal GetDiscountRate(int quantity)
{
    if (quantity >= 20)
    {
        return 0.15m; // 15% bulk tier
    }

    if (quantity >= 10)
    {
        return 0.10m; // 10% team tier
    }

    return 0.00m;
}

// Expression-bodied helper for concise 1-liners:
public static bool IsBulkOrder(int quantity) => quantity >= 10;
```

And to round currency cleanly in C#:

```csharp
decimal rounded = Math.Round(rawTotal, 2, MidpointRounding.AwayFromZero);
```

---

## 5. Guided Tour of the Starter Code

Look at the right-hand editor (`InvoiceFormatter.cs`):
- You have a `public static class InvoiceFormatter` inside `namespace LearnSandbox.CSharpBasics;`.
- It declares two incomplete methods throwing `NotImplementedException()` — a standard C# placeholder when scaffolding code.
- Behind the scenes, an xUnit test suite (`InvoiceFormatterTests.cs`) calls both methods with normal inputs, whitespace SKUs, and bulk discount thresholds.

## 6. Your Guided Mission (`InvoiceFormatter.cs`)

Implement both methods using the syntax we just walked through:

1. **`FormatInvoiceLine(string sku, decimal unitPrice, int quantity)`**:
   - Trim and uppercase `sku` using `.Trim().ToUpperInvariant()`.
   - Compute `decimal total = unitPrice * quantity;`.
   - Return `FormattableString.Invariant($"{normalizedSku} x{quantity} = ${total:0.00}")`.
   - Example: `("  pro-seat ", 19.5m, 2)` → `"PRO-SEAT x2 = $39.00"`.
2. **`ApplyVolumeDiscount(decimal subtotal, int quantity)`**:
   - If `quantity >= 20`, apply a **15%** discount (`0.15m`, i.e., multiply by `0.85m`).
   - Else if `quantity >= 10`, apply a **10%** discount (`0.10m`, i.e., multiply by `0.90m`).
   - Otherwise, apply **0%** discount (`subtotal`).
   - Round the returned `decimal` to 2 decimal places using `Math.Round(discounted, 2, MidpointRounding.AwayFromZero)`.

Click **Run Tests** to watch the real `.NET 10` compiler + xUnit runner verify your first C# methods!
