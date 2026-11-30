# Mini-Lab: Typed Order-Pricing Domain Pipeline

## 1. Why This Matters on a Real Team

Every lesson in Unit 01 gave you one foundational building block — `decimal` arithmetic, guard clauses, nullable safety, immutable `record` models, `switch` expressions, and LINQ pipelines. On a real backend team, you rarely use them in isolation: a production checkout or billing service combines **all of them across multiple files** into a pure, deterministic domain engine that can be tested in milliseconds without touching a database or HTTP server. This mini-lab brings every concept together into a clean multi-file pricing pipeline.

---

## 2. Syntax & Concept Walkthrough

### Putting Multi-File C# Together (JS/TS → C# 13)

| Pattern | TypeScript / JS | C# 13 / `.NET 10` | Why It Matters Here |
|---|---|---|---|
| Sharing types across files | `import { X } from './models'` | Shared **`namespace`** | Same namespace = automatic visibility, zero relative imports! |
| Computed property on model | `get lineTotal() { ... }` | **`public decimal LineTotal => ...;`** | Lives directly inside a positional `record` body |
| Summing line items | `.reduce((a, b) => a + b.total, 0)` | **`.Sum(item => item.LineTotal)`** | Built-in LINQ `decimal` aggregation |
| Case-insensitive equality | `a.toLowerCase() === 'dev10'` | **`string.Equals(a, "DEV10", StringComparison.OrdinalIgnoreCase)`** | No extra allocations, immune to locale bugs |
| Capping a numeric rate | `Math.min(0.25, rate)` | **`Math.Min(0.25m, rate)`** | Exact `decimal` overload when both arguments are `decimal` |
| Financial rounding | `Number(val.toFixed(2))` | **`Math.Round(val, 2, MidpointRounding.AwayFromZero)`** | Exact base-10 rounding without float drift |

### Four Small Patterns You'll Combine in This Lab

```csharp
// 1. Computed expression-bodied property inside a positional record
public sealed record LineItem(string Sku, decimal UnitPrice, int Quantity)
{
    public decimal LineTotal => UnitPrice * Quantity;
}

// 2. Shared helper for deterministic currency rounding
private static decimal RoundMoney(decimal value) =>
    Math.Round(value, 2, MidpointRounding.AwayFromZero);

// 3. LINQ .Sum() over decimals + Math.Min() cap
decimal subtotal = RoundMoney(lines.Sum(line => line.LineTotal));
decimal cappedRate = Math.Min(0.25m, baseRate + promoRate);

// 4. Case-insensitive string check + string switch expression
bool isPromo = string.Equals(code.Trim(), "PROMO", StringComparison.OrdinalIgnoreCase);

decimal taxRate = region.Trim().ToUpperInvariant() switch
{
    "US" => 0.08m,
    "EU" => 0.20m,
    _ => throw new ArgumentOutOfRangeException(nameof(region), "Unsupported region"),
};
```

Notice that because `Models.cs` and `PricingEngine.cs` both start with `namespace LearnSandbox.Dotnet.Unit01.MiniLab;`, `PricingEngine` can immediately reference `OrderRequest`, `OrderLine`, `CustomerTier`, and `PriceQuote` with no `using` or `import` line required!

---

## 3. Senior Watch-Out (Production Gotcha)

> **C#'s Default `Math.Round` Uses Banker's Rounding (`ToEven`), Not Half-Up!**
> Calling `Math.Round(2.345m, 2)` without specifying `MidpointRounding.AwayFromZero` rounds to the nearest **even** digit (`2.34m`), which silently causes 1-cent invoice mismatches against payment gateways and storefront receipts. Also always calculate regional tax on the **rounded post-discount taxable amount** (`subtotal - discountAmount`), never on the pre-discount subtotal.
>
> ```csharp
> // ❌ Avoid: default ToEven rounding + taxing before discount
> var discount = Math.Round(subtotal * rate, 2); // 2.345m -> 2.34m!
> var tax = subtotal * taxRate;                  // Wrong base: forgot to subtract discount!
>
> // ✅ Prefer: consistent RoundMoney helper + tax applied to post-discount taxable base
> var discount = RoundMoney(subtotal * rate);
> var taxable = subtotal - discount;
> var tax = RoundMoney(taxable * taxRate);
> ```

---

## 4. Guided Tour of the Starter Workspace

Notice the **two file tabs** in the editor on the right (both in `namespace LearnSandbox.Dotnet.Unit01.MiniLab;`):
- **`Models.cs`:** Declares `CustomerTier` (`Standard`, `Gold`, `Enterprise`), `OrderLine` (whose `LineTotal` currently returns `0m`), `OrderRequest` (with optional `string? CouponCode = null`), and `PriceQuote(Subtotal, DiscountAmount, TaxAmount, Total)`.
- **`PricingEngine.cs`:** Declares `PricingEngine.Quote(OrderRequest request)`, currently returning an all-zero `PriceQuote`.
- **`PricingEngineTests.cs`:** Verifies **5 xUnit `[Fact]` scenarios**:
  1. Standard order in `"BR"` (no discount, 12% tax).
  2. `Enterprise` + `"dev10"` (case-insensitive) in `"US"` — combined discount capped at **25%**, then 8% tax on the discounted base.
  3. `Gold` + `"DEV10"` in `"EU"` — additive 20% discount (below cap), then 20% tax.
  4. Unknown coupon (`"FREE99"`) throwing `ArgumentException`, and unknown region (`"JP"`) throwing `ArgumentOutOfRangeException`.
  5. Empty `Lines` throwing `ArgumentException`, and invalid quantity (`0`) throwing `ArgumentOutOfRangeException`.

---

## 5. Your Guided Mission (`Models.cs` & `PricingEngine.cs`)

Implement the complete pricing pipeline across both files:

1. **In `Models.cs`**:
   - Fix `OrderLine.LineTotal` so it computes `UnitPrice * Quantity`.
2. **In `PricingEngine.cs` — Validate Inputs**:
   - If `request.Lines.Count == 0`, throw `ArgumentException`.
   - For each line in `request.Lines`, if `Quantity <= 0` or `UnitPrice < 0m`, throw `ArgumentOutOfRangeException`.
3. **Compute Subtotal & Discounts**:
   - Sum `LineTotal` across `request.Lines` with `.Sum(...)` and round via `RoundMoney`.
   - Map `request.Tier` with a `switch` expression: `Standard` → `0.00m`, `Gold` → `0.10m`, `Enterprise` → `0.18m`, `_` → throw `ArgumentOutOfRangeException`.
   - Handle `request.CouponCode`: if `string.IsNullOrWhiteSpace(...)` → `0.00m`; if equal to `"DEV10"` (trimmed, `StringComparison.OrdinalIgnoreCase`) → `0.10m`; otherwise throw `ArgumentException`.
   - Compute `combinedRate = Math.Min(0.25m, tierRate + couponRate)`, `discountAmount = RoundMoney(subtotal * combinedRate)`, and `taxable = subtotal - discountAmount`.
4. **Apply Regional Tax & Return `PriceQuote`**:
   - Normalize `request.Region.Trim().ToUpperInvariant()` in a `switch` expression: `"US"` → `0.08m`, `"EU"` → `0.20m`, `"BR"` → `0.12m`, `_` → throw `ArgumentOutOfRangeException`.
   - Compute `taxAmount = RoundMoney(taxable * taxRate)` and `total = RoundMoney(taxable + taxAmount)`.
   - Return `new PriceQuote(subtotal, discountAmount, taxAmount, total)`.
5. Click **Run Tests** — passing all 5 xUnit tests completes Unit 01!
