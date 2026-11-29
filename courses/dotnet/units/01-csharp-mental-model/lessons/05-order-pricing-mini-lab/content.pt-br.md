# Mini-Lab: Pipeline de Domínio de Preços Tipado

Combine tudo da **Unit 01** em um motor de domínio multi-arquivo (`Models.cs` + `PricingEngine.cs`) validado por 5 testes xUnit.

## Regras de Domínio
1. **`Models.cs`:** Complete `OrderLine.LineTotal => UnitPrice * Quantity`.
2. **Taxa de Desconto por Tier (`PricingEngine.cs`):**
   - `CustomerTier.Standard`: `0.00m` · `CustomerTier.Gold`: `0.10m` · `CustomerTier.Enterprise`: `0.18m`
3. **Validação de Cupom:**
   - Cupom `null` ou vazio -> `0m` extra.
   - `"DEV10"` (case-insensitive) -> `0.10m` extra, com taxa total limitada a `0.25m` (`Math.Min(0.25m, tierRate + couponRate)`).
   - Qualquer outro cupom não vazio -> lance `ArgumentException("Invalid coupon code")`.
4. **Imposto Regional (sobre o valor após desconto):**
   - `"US"` -> `0.08m` · `"EU"` -> `0.20m` · `"BR"` -> `0.12m` · outro valor -> lance `ArgumentOutOfRangeException`.
5. **Precisão:** Arredonde `DiscountAmount`, `TaxAmount` e `Total` para 2 casas decimais (`MidpointRounding.AwayFromZero`).
