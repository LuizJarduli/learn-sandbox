# Mini-Lab: Typed Order-Pricing Domain Pipeline

Combine everything from **Unit 01** into a multi-file domain engine (`Models.cs` + `PricingEngine.cs`) backed by 5 xUnit tests.

## Domain Rules
1. **`Models.cs`:** Complete `OrderLine.LineTotal => UnitPrice * Quantity` and validate positive quantity/non-negative price inside `OrderRequest` validation (or inside `PricingEngine.Quote`).
2. **Tier Discount Rate (`PricingEngine.cs`):**
   - `CustomerTier.Standard`: `0.00m`
   - `CustomerTier.Gold`: `0.10m`
   - `CustomerTier.Enterprise`: `0.18m`
3. **Coupon Validation:**
   - `null` or whitespace coupon -> `0m` extra discount.
   - `"DEV10"` (case-insensitive) -> extra `0.10m` discount applied after tier discount (or total discount capped at `0.30m`). Wait—check exact rule: apply **additive rate capped at `0.25m`** (`Math.Min(0.25m, tierRate + couponRate)`).
   - Any other non-empty coupon -> throw `ArgumentException("Invalid coupon code")`.
4. **Regional Tax Rate (applied after discount):**
   - `"US"` -> `0.08m` · `"EU"` -> `0.20m` · `"BR"` -> `0.12m` · anything else -> throw `ArgumentOutOfRangeException`.
5. **Precision:** Round `DiscountAmount`, `TaxAmount`, and `Total` to 2 decimal places (`MidpointRounding.AwayFromZero`).
